// A shaman's spirit magic: the spells her spirits grant, found in the rules library by name.
import { pickedOptions } from '../../../shared/pf1e/classOptions.js';
import { effectOfSpell } from '../../../shared/pf1e/magic.js';

// "Mass Bull's Strength", "Bull's Strength, Mass" and "bull's strength (mass)" are all one spell, and so are
// "Repel Metal or Stone" and "repel metal and stone".
export const spellKey = (name) => String(name).toLowerCase().replace(/[’']/g, '').replace(/\b(?:and|or)\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').sort().join(' ');

let ids = null;

/** Drops the saved names, so the next request reads the library again. */
export const forgetSpellNames = () => { ids = null; };

/** Every spell's id by its key. The entry on the most class lists wins, which is the main version. */
async function spellIds(db) {
  if (!ids) {
    const { rows } = await db.query(
      `SELECT id, name FROM rule_entries WHERE kind = 'spell'
       ORDER BY jsonb_array_length(coalesce(data->'levels', '[]')), id DESC`);
    ids = new Map(rows.map((r) => [spellKey(r.name), r.id]));
  }
  return ids;
}

/** The saving throw against a spell, when one matters: harmless ones and "none" are left out. */
export const saveAgainst = (save) => (save && !/^none|harmless/i.test(save) ? save.replace(/\s*;.*$/, '') : null);

/** The spells a character's spirits grant: [{ classId, level, spellId, name, summary, save, effect, note?, from }]. */
export async function spiritSpells(db, classes, choices) {
  const granted = classes.flatMap((cls) => pickedOptions(cls, choices).flatMap(({ option }) => (option.magic || []).map((s) => ({ ...s, classId: cls.id, from: option.name }))));
  if (!granted.length) return [];
  const byKey = await spellIds(db);
  const found = granted.map((s) => ({ ...s, spellId: byKey.get(spellKey(s.name)) })).filter((s) => s.spellId);
  const { rows } = await db.query("SELECT id, name, summary, data->>'save' AS save FROM rule_entries WHERE id = ANY($1)", [found.map((s) => s.spellId)]);
  const info = new Map(rows.map((r) => [r.id, r]));
  return found.filter((s) => info.has(s.spellId)).map((s) => {
    const r = info.get(s.spellId);
    const effect = effectOfSpell(s.spellId);
    return { ...s, name: r.name, summary: r.summary, save: saveAgainst(r.save), effect: effect ? { self: Boolean(effect.self) } : null };
  });
}
