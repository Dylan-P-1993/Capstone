// Loads a character from the database and works out their sheet.
import { computeCharacter } from '../../../shared/pf1e/character.js';
import { classFromEntry } from '../../../shared/pf1e/build.js';
import { racesById, archetypeTables, borrowedTables, withSpellTable, classesWithOptions } from './characterBuild.js';
import { pickedOptions, withFeatPicks } from '../../../shared/pf1e/classOptions.js';
import { featuresWithArchetypes, pickedArchetypes } from '../../../shared/pf1e/archetypes.js';
import { effectOfSpell } from '../../../shared/pf1e/magic.js';
import { placeWorn } from '../../../shared/pf1e/slots.js';
import { itemDailyUses } from '../../../shared/pf1e/dailyUses.js';
import { familiarGift } from '../../../shared/pf1e/companions.js';
import { applyFixes } from '../../../shared/pf1e/handFixes.js';
import { saveAgainst, spiritSpells } from './spiritMagic.js';
import { spellGrants } from './spellGrants.js';

/** One item row as the sheet and the creator see it. */
export const itemFromRow = (i) => ({
  id: i.id, entryId: i.entry_id, name: i.name, category: i.category, armorBonus: i.armor_bonus, maxDex: i.max_dex,
  armorCheck: i.armor_check, enhancement: i.enhancement, damageDice: i.damage_dice, crit: i.crit,
  attackAbility: i.attack_ability, ranged: i.ranged, twoHanded: i.two_handed, equipped: i.equipped,
  quantity: i.quantity, charges: i.charges, useId: i.use_id,
  description: i.description, bonuses: i.bonuses, customUse: i.custom_use, unknownName: i.unknown_name, material: i.material,
  slot: i.slot, wornAt: i.worn_at, pounds: i.weight_lbs ?? (i.weight == null ? null : Number(i.weight)), special: i.special || [],
});

/** Pounds from a rules entry's weight: "3 lbs." -> 3, "1/2 lb." -> 0.5, "—" -> 0. */
// Gear sold in bundles (arrows at 1 gp/20) weighs that much for the bundle, so one counts a share of it.
export function poundsOf(text, price) {
  const per = Number(/\/\s*(\d+)\s*$/.exec(String(price || '').trim())?.[1]) || 1;
  const m = /(\d+(?:\.\d+)?)(?:\s*\/\s*(\d+))?\s*lbs?/i.exec(String(text || '').replace(/,/g, ''));
  return m ? (m[2] ? Number(m[1]) / Number(m[2]) : Number(m[1]) / per) : 0;
}

export async function loadCharacter(db, id) {
  const { rows } = await db.query(
    `SELECT ch.*, r.name AS race_name, u.username AS owner, cp.hp_method AS campaign_hp_method
     FROM characters ch
     JOIN rule_entries r ON r.id = ch.race_id
     JOIN users u ON u.id = ch.user_id
     LEFT JOIN campaigns cp ON cp.id = ch.campaign_id
     WHERE ch.id = $1`, [id]);
  if (!rows[0]) return null;
  const ch = rows[0];
  // The campaign's hit points rule, when its GM set one, wins over the character's own pick.
  const hpRule = ['average', 'max'].includes(ch.campaign_hp_method) ? ch.campaign_hp_method : null;
  const [classes, skills, feats, items, conds, spells, effects, companions] = await Promise.all([
    db.query(
      `SELECT cc.class_id, cc.levels, cc.track, r.name, r.data
       FROM character_classes cc JOIN rule_entries r ON r.id = cc.class_id
       WHERE cc.character_id = $1 ORDER BY cc.id`, [id]),
    db.query('SELECT skill_name, ranks FROM character_skills WHERE character_id = $1', [id]),
    db.query(
      `SELECT f.feat_id AS id, f.choice, r.name FROM character_feats f JOIN rule_entries r ON r.id = f.feat_id
       WHERE f.character_id = $1 ORDER BY r.name, f.choice`, [id]),
    db.query('SELECT * FROM character_items WHERE character_id = $1 ORDER BY id', [id]),
    // Conditions are on the character, so they last between fights.
    db.query(
      'SELECT id, name, rounds_remaining AS "roundsRemaining" FROM character_conditions WHERE character_id = $1 ORDER BY id', [id]),
    db.query(
      `SELECT s.id, s.class_id, s.spell_id, s.level, s.source, s.prepared, s.times_cast AS cast, r.name, r.summary, r.data->>'save' AS save
       FROM character_spells s JOIN rule_entries r ON r.id = s.spell_id WHERE s.character_id = $1`, [id]),
    db.query('SELECT id, name, source, bonuses, note, duration, rounds_left AS "roundsLeft", ability FROM character_effects WHERE character_id = $1 ORDER BY id', [id]),
    db.query('SELECT id, kind, name, base FROM companions WHERE character_id = $1 ORDER BY id', [id]),
  ]);
  // Each item's weight from its rules entry ("3 lbs.", "1/2 lb."), or its own for homebrew gear.
  const entryIds = items.rows.map((i) => i.entry_id).filter(Boolean);
  const weights = entryIds.length
    ? Object.fromEntries((await db.query("SELECT id, data->>'weight' AS weight, data->>'price' AS price FROM rule_entries WHERE id = ANY($1)", [entryIds])).rows.map((r) => [r.id, poundsOf(r.weight, r.price)]))
    : {};
  for (const i of items.rows) i.weight_lbs = weights[i.entry_id] ?? (i.weight == null ? 0 : Number(i.weight));
  const tables = await borrowedTables(db);
  const castingTables = await archetypeTables(db);
  const loaded = await classesWithOptions(db, classes.rows.map((c) => c.class_id));

  const input = {
    raceId: ch.race_id,
    race: (await racesById(db))[ch.race_id],
    racialBonus: ch.racial_bonus,
    abilities: { str: ch.str, dex: ch.dex, con: ch.con, int: ch.int, wis: ch.wis, cha: ch.cha },
    gestalt: ch.gestalt,
    choices: hpRule ? { ...ch.choices, hpMethod: hpRule } : ch.choices,
    classes: classes.rows.map((c) => ({
      ...withSpellTable(classFromEntry({ id: c.class_id, name: c.name, data: c.data }), tables),
      archetypes: loaded[c.class_id]?.archetypes || [],
      // The class's own features' rules, for classes outside the Core Rulebook (see classFeatureText.js).
      features: loaded[c.class_id]?.features,
      // Its choices, like a bloodline or rage powers (see classOptions.js).
      optionGroups: loaded[c.class_id]?.optionGroups,
      levels: c.levels,
      track: c.track,
      // Other classes' spells-per-day tables, for archetypes that cast from them.
      castingTables,
    })),
    skills: Object.fromEntries(skills.rows.map((s) => [s.skill_name, s.ranks])),
    feats: feats.rows.map((f) => ({ id: f.id, choice: f.choice })),
    // Items work once they're identified. Until then they're only carried.
    // Worn items saved before body spots existed are given one, the same way the equip route does.
    items: placeWorn(items.rows.filter((i) => i.identified).map(itemFromRow)),
    spellbook: spells.rows.map((sp) => ({
      id: sp.id, classId: sp.class_id, spellId: sp.spell_id, name: sp.name, summary: sp.summary,
      level: sp.level, prepared: sp.prepared, cast: sp.cast, ...(sp.source && { source: sp.source }),
      // The saving throw against it, when one matters: harmless ones and "none" are left out.
      save: saveAgainst(sp.save),
      // Whether casting it does something the sheet can apply, and whether it only works on yourself.
      effect: effectOfSpell(sp.spell_id) ? { self: Boolean(effectOfSpell(sp.spell_id).self) } : null,
    })),
    spellSlotsUsed: ch.spell_slots_used || {},
    // Worn gear's bonuses are added by computeCharacter from the items.
    effects: effects.rows,
    conditions: conds.rows.map((c) => c.name),
    hpCurrent: ch.hp_current,
    hpTemp: ch.hp_temp,
    mythicPowerUsed: ch.mythic_power_used,
    alignment: ch.alignment,
    // A vigilante's other identity, and which one they're in (see identity.js).
    name: ch.name,
    identity: ch.identity || {},
    abilityDamage: ch.ability_damage || {}, abilityDrain: ch.ability_drain || {}, negativeLevels: ch.negative_levels || 0, nonlethal: ch.nonlethal || 0,
    dailyUsed: ch.daily_used || {},
    // Numbers fixed by hand from their Show math popup (see handFixes.js).
    fixes: ch.fixes || {},
    // Traits added by hand, like a GM's campaign trait (see customTraits.js).
    customTraits: ch.custom_traits || [],
    // A familiar's gift to its master, like a cat's +3 on Stealth.
    companionGifts: companions.rows.map(familiarGift),
  };
  const withPicks = withFeatPicks(input.classes, input.feats);
  input.spiritSpells = await spiritSpells(db, withPicks, input.choices);
  // Bonus spells, domain and school slots, and picks from other lists (see spellGrants.js).
  input.spellGrants = await spellGrants(db, withPicks, input.choices, { feats: input.feats, spellbook: input.spellbook, scores: input.abilities });
  const sheet = computeCharacter(input);
  // Magic items that work so many times a day get boxes too, read from their rules text (or a homebrew item's own).
  const known = items.rows.filter((i) => i.identified);
  const itemText = known.some((i) => i.entry_id)
    ? Object.fromEntries((await db.query('SELECT id, body_html FROM rule_entries WHERE id = ANY($1)', [known.map((i) => i.entry_id).filter(Boolean)])).rows.map((r) => [r.id, r.body_html]))
    : {};
  sheet.daily.push(...itemDailyUses(known.map((i) => ({ id: i.id, name: i.name, text: itemText[i.entry_id] || i.description || '' })), ch.daily_used || {}));
  // Then the numbers fixed by hand, once everything they'd change is on the sheet.
  applyFixes(sheet, ch.fixes || {});

  // Names for the mythic picks, which are stored as rules library ids.
  const m = sheet.mythic;
  const mythicIds = m ? [m.feature, ...m.abilities, ...m.base.map((b) => b.id), m.capstone?.id].filter(Boolean) : [];
  const mythicNames = mythicIds.length
    ? Object.fromEntries((await db.query('SELECT id, name FROM rule_entries WHERE id = ANY($1)', [mythicIds])).rows.map((r) => [r.id, r.name]))
    : {};

  return {
    id: ch.id,
    campaignId: ch.campaign_id,
    npcOf: ch.npc_of,
    purseCp: ch.purse_cp,
    userId: ch.user_id,
    owner: ch.owner,
    name: ch.name,
    // The name others see now: a vigilante's vigilante name while in that identity.
    shownName: sheet.identity?.name || ch.name,
    identity: ch.identity || {},
    alignment: ch.alignment,
    raceId: ch.race_id,
    racialBonus: ch.racial_bonus,
    statsLocked: ch.stats_locked,
    xp: ch.xp,
    levelsReady: ch.levels_ready,
    gestalt: ch.gestalt,
    choices: ch.choices,
    customTraits: ch.custom_traits || [],
    hpRule,
    classes: input.classes.map(({ id: classId, name, levels, track }) => ({ id: classId, name, levels, track })),
    feats: feats.rows,
    items: input.items,
    unidentified: items.rows.filter((i) => !i.identified).map(itemFromRow),
    // What each class has given so far, from its class table, like Bonus feat at 1st and Bravery +1 at 2nd,
    // with any archetype's features in place of the ones they replace.
    classFeatures: withFeatPicks(input.classes, input.feats).map((c) => {
      const picked = pickedArchetypes(c, ch.choices || {});
      const table = classes.rows.find((r) => r.class_id === c.id)?.data?.progression?.features || [];
      // The options picked for each choice, like "Bloodline: Draconic".
      const picks = pickedOptions(c, ch.choices || {});
      const choices = [...new Set(picks.map((p) => p.group.label))].map((label) => ({
        label, options: picks.filter((p) => p.group.label === label).map((p) => ({ id: p.option.id, name: p.option.name })),
      }));
      return { classId: c.id, className: c.name, archetypes: picked.map((a) => ({ id: a.id, name: a.name })), choices, features: featuresWithArchetypes(table, c.levels, picked) };
    }),
    skills: input.skills,
    abilities: input.abilities,
    activeConditions: conds.rows,
    // Animal companions, familiars and eidolons, which have their own sheets.
    companions: companions.rows,
    mythicNames,
    sheet,
    // What each pick from another spell list allows, for the server only: a function never goes out as JSON.
    spellRules: () => input.spellGrants,
  };
}
