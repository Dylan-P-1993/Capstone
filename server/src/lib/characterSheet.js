// Loads a character from the database and works out their sheet.
import { computeCharacter } from '../../../shared/pf1e/character.js';
import { classFromEntry } from '../../../shared/pf1e/build.js';
import { racesById, borrowedTables, withSpellTable } from './characterBuild.js';
import { effectOfSpell } from '../../../shared/pf1e/magic.js';

/** One item row as the sheet and the creator see it. */
export const itemFromRow = (i) => ({
  id: i.id, entryId: i.entry_id, name: i.name, category: i.category, armorBonus: i.armor_bonus, maxDex: i.max_dex,
  armorCheck: i.armor_check, enhancement: i.enhancement, damageDice: i.damage_dice, crit: i.crit,
  attackAbility: i.attack_ability, ranged: i.ranged, twoHanded: i.two_handed, equipped: i.equipped,
  quantity: i.quantity, charges: i.charges, useId: i.use_id,
  description: i.description, bonuses: i.bonuses, customUse: i.custom_use, unknownName: i.unknown_name,
});

/** Worn gear with bonuses (a ring of protection, a cloak of resistance) counts like a spell that never ends. */
const wornBonuses = (items) => items
  .filter((i) => i.equipped && i.bonuses?.length)
  .map((i) => ({ name: i.name, source: i.name, bonuses: i.bonuses, worn: true }));

export async function loadCharacter(db, id) {
  const { rows } = await db.query(
    `SELECT ch.*, r.name AS race_name, u.username AS owner
     FROM characters ch
     JOIN rule_entries r ON r.id = ch.race_id
     JOIN users u ON u.id = ch.user_id
     WHERE ch.id = $1`, [id]);
  if (!rows[0]) return null;
  const ch = rows[0];
  const [classes, skills, feats, items, conds, spells, effects] = await Promise.all([
    db.query(
      `SELECT cc.class_id, cc.levels, cc.track, r.name, r.data
       FROM character_classes cc JOIN rule_entries r ON r.id = cc.class_id
       WHERE cc.character_id = $1 ORDER BY cc.id`, [id]),
    db.query('SELECT skill_name, ranks FROM character_skills WHERE character_id = $1', [id]),
    db.query(
      `SELECT f.feat_id AS id, f.choice, r.name FROM character_feats f JOIN rule_entries r ON r.id = f.feat_id
       WHERE f.character_id = $1 ORDER BY r.name, f.choice`, [id]),
    db.query('SELECT * FROM character_items WHERE character_id = $1 ORDER BY id', [id]),
    // Conditions are stored on the character's place in the current fight, if there is one.
    db.query(
      `SELECT cc.name, cc.rounds_remaining FROM combatant_conditions cc
       JOIN combatants c ON c.id = cc.combatant_id
       JOIN encounters e ON e.id = c.encounter_id AND e.status = 'active'
       WHERE c.character_id = $1`, [id]),
    db.query(
      `SELECT s.id, s.class_id, s.spell_id, s.level, s.prepared, s.times_cast AS cast, r.name, r.summary
       FROM character_spells s JOIN rule_entries r ON r.id = s.spell_id WHERE s.character_id = $1`, [id]),
    db.query('SELECT id, name, source, bonuses, note, duration, rounds_left AS "roundsLeft" FROM character_effects WHERE character_id = $1 ORDER BY id', [id]),
  ]);
  const tables = await borrowedTables(db);

  const input = {
    raceId: ch.race_id,
    race: (await racesById(db))[ch.race_id],
    racialBonus: ch.racial_bonus,
    abilities: { str: ch.str, dex: ch.dex, con: ch.con, int: ch.int, wis: ch.wis, cha: ch.cha },
    gestalt: ch.gestalt,
    choices: ch.choices,
    classes: classes.rows.map((c) => ({
      ...withSpellTable(classFromEntry({ id: c.class_id, name: c.name, data: c.data }), tables),
      levels: c.levels,
      track: c.track,
    })),
    skills: Object.fromEntries(skills.rows.map((s) => [s.skill_name, s.ranks])),
    feats: feats.rows.map((f) => ({ id: f.id, choice: f.choice })),
    // Items work once they're identified. Until then they're only carried.
    items: items.rows.filter((i) => i.identified).map(itemFromRow),
    spellbook: spells.rows.map((sp) => ({
      id: sp.id, classId: sp.class_id, spellId: sp.spell_id, name: sp.name, summary: sp.summary,
      level: sp.level, prepared: sp.prepared, cast: sp.cast,
      // Whether casting it does something the sheet can apply, and whether it only works on yourself.
      effect: effectOfSpell(sp.spell_id) ? { self: Boolean(effectOfSpell(sp.spell_id).self) } : null,
    })),
    spellSlotsUsed: ch.spell_slots_used || {},
    effects: [...effects.rows, ...wornBonuses(items.rows.filter((i) => i.identified).map(itemFromRow))],
    conditions: conds.rows.map((c) => c.name),
    hpCurrent: ch.hp_current,
    hpTemp: ch.hp_temp,
    mythicPowerUsed: ch.mythic_power_used,
  };
  const sheet = computeCharacter(input);
  // Worn items aren't spells to end, so the list of active effects leaves them out.
  sheet.effects = sheet.effects.filter((e) => !e.worn);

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
    alignment: ch.alignment,
    raceId: ch.race_id,
    racialBonus: ch.racial_bonus,
    statsLocked: ch.stats_locked,
    xp: ch.xp,
    levelsReady: ch.levels_ready,
    gestalt: ch.gestalt,
    choices: ch.choices,
    classes: input.classes.map(({ id: classId, name, levels, track }) => ({ id: classId, name, levels, track })),
    feats: feats.rows,
    items: input.items,
    unidentified: items.rows.filter((i) => !i.identified).map(itemFromRow),
    // What each class has given so far, from its class table, like Bonus feat at 1st and Bravery +1 at 2nd.
    classFeatures: classes.rows.map((c) => ({
      classId: c.class_id, className: c.name,
      features: (c.data?.progression?.features || []).filter((f) => f.level <= c.levels),
    })),
    skills: input.skills,
    abilities: input.abilities,
    activeConditions: conds.rows,
    mythicNames,
    sheet,
  };
}
