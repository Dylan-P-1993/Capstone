// A shaman's spirit magic: the spells her spirits grant, found in the rules library by name.
import { pickedOptions } from '../../../shared/pf1e/classOptions.js';
import { spellRules } from '../../../shared/pf1e/archetypeSpells.js';
import { effectOfSpell } from '../../../shared/pf1e/magic.js';
import { writtenSpells } from './optionSpellData.js';

// "Mass Bull's Strength", "Bull's Strength, Mass" and "bull's strength (mass)" are all one spell, and so are
// "Repel Metal or Stone" and "repel metal and stone".
export const spellKey = (name) => String(name).toLowerCase().replace(/[’']/g, '').replace(/\b(?:and|or)\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').sort().join(' ');

let index = null;

/** Drops the saved names, so the next request reads the library again. */
export const forgetSpellNames = () => { index = null; };

/**
 * Every spell in the library, read once: { byKey, byId }, with its levels by class list, school and descriptors. By name,
 * the entry on the most class lists wins, which is the main version.
 */
export async function spellIndex(db) {
  if (!index) {
    const { rows } = await db.query(
      `SELECT id, name, summary, data->'levels' AS levels, data->>'school' AS school, data->>'subschool' AS subschool, data->'descriptors' AS descriptors, data->>'save' AS save
       FROM rule_entries WHERE kind = 'spell' ORDER BY jsonb_array_length(coalesce(data->'levels', '[]')), id DESC`);
    const spells = rows.map((r) => ({
      id: r.id, key: spellKey(r.name), name: r.name, summary: r.summary, save: r.save,
      levels: Object.fromEntries((r.levels || []).map((l) => [l.list, l.level])),
      school: String(r.school || '').toLowerCase(), subschool: String(r.subschool || '').toLowerCase(), descriptors: (r.descriptors || []).map((d) => String(d).toLowerCase()),
    }));
    index = { byKey: new Map(spells.map((s) => [s.key, s])), byId: new Map(spells.map((s) => [s.id, s])) };
  }
  return index;
}

/** The saving throw against a spell, when one matters: harmless ones and "none" are left out. */
export const saveAgainst = (save) => (save && !/^none|harmless/i.test(save) ? save.replace(/\s*;.*$/, '') : null);

/** The spells a character's spirits grant: [{ classId, level, spellId, name, summary, save, effect, note?, from }]. */
export async function spiritSpells(db, classes, choices) {
  const granted = classes.filter((cls) => cls.id.endsWith('/shaman')).flatMap((cls) => {
    const ofPick = (key) => pickedOptions(cls, choices).filter(({ group }) => !key || group.key === key)
      .flatMap(({ option }) => (option.magic || []).map((s) => ({ ...s, classId: cls.id, from: option.name })));
    // Some archetypes have their own spirit magic in place of the spirit's, or of the wandering spirit's.
    const own = spellRules(cls, choices).find(({ rule }) => rule.spirit !== undefined);
    if (!own) return ofPick();
    const { spirit, spiritFrom = 1, keeps = 'wanderingSpirit' } = own.rule;
    return [...(cls.levels >= spiritFrom ? writtenSpells(spirit).map((s) => ({ ...s, classId: cls.id, from: own.name })) : []), ...ofPick(keeps)];
  });
  if (!granted.length) return [];
  const { byKey } = await spellIndex(db);
  return granted.flatMap((s) => {
    const r = byKey.get(spellKey(s.name));
    const effect = r && effectOfSpell(r.id);
    return r ? [{ ...s, spellId: r.id, name: r.name, summary: r.summary, save: saveAgainst(r.save), effect: effect ? { self: Boolean(effect.self) } : null }] : [];
  });
}
