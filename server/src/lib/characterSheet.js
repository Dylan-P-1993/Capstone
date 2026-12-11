// Loads a character from the database and works out their sheet.
import { computeCharacter } from '../../../shared/pf1e/character.js';

/** The levels where a class gets a bonus feat. */
export const bonusFeatLevels = (data) => (data.progression?.features || [])
  .filter((f) => /bonus feat/i.test(f.name)).map((f) => Number(f.level)).filter(Boolean);

export async function loadCharacter(db, id) {
  const { rows } = await db.query(
    `SELECT ch.*, r.name AS race_name, u.username AS owner
     FROM characters ch
     JOIN rule_entries r ON r.id = ch.race_id
     JOIN users u ON u.id = ch.user_id
     WHERE ch.id = $1`, [id]);
  if (!rows[0]) return null;
  const ch = rows[0];
  const [classes, skills, feats, items, conds] = await Promise.all([
    db.query(
      `SELECT cc.class_id, cc.levels, cc.track, r.name, r.data
       FROM character_classes cc JOIN rule_entries r ON r.id = cc.class_id
       WHERE cc.character_id = $1 ORDER BY cc.id`, [id]),
    db.query('SELECT skill_name, ranks FROM character_skills WHERE character_id = $1', [id]),
    db.query(
      `SELECT f.feat_id AS id, r.name FROM character_feats f JOIN rule_entries r ON r.id = f.feat_id
       WHERE f.character_id = $1 ORDER BY r.name`, [id]),
    db.query('SELECT * FROM character_items WHERE character_id = $1 ORDER BY id', [id]),
    // Conditions are stored on the character's place in the current fight, if there is one.
    db.query(
      `SELECT cc.name, cc.rounds_remaining FROM combatant_conditions cc
       JOIN combatants c ON c.id = cc.combatant_id
       JOIN encounters e ON e.id = c.encounter_id AND e.status = 'active'
       WHERE c.character_id = $1`, [id]),
  ]);

  const input = {
    raceId: ch.race_id,
    racialBonus: ch.racial_bonus,
    abilities: { str: ch.str, dex: ch.dex, con: ch.con, int: ch.int, wis: ch.wis, cha: ch.cha },
    gestalt: ch.gestalt,
    classes: classes.rows.map((c) => ({
      id: c.class_id,
      name: c.name,
      levels: c.levels,
      track: c.track,
      hitDie: c.data.hitDie,
      bab: c.data.progression?.babProgression,
      saves: c.data.progression?.saves,
      classSkills: c.data.classSkills,
      skillRanksPerLevel: c.data.skillRanksPerLevel,
      prestige: c.data.category === 'prestige',
      bonusFeatLevels: bonusFeatLevels(c.data),
    })),
    skills: Object.fromEntries(skills.rows.map((s) => [s.skill_name, s.ranks])),
    feats: feats.rows.map((f) => f.id),
    items: items.rows.map((i) => ({
      id: i.id, name: i.name, category: i.category, armorBonus: i.armor_bonus, maxDex: i.max_dex,
      armorCheck: i.armor_check, enhancement: i.enhancement, damageDice: i.damage_dice, crit: i.crit,
      attackAbility: i.attack_ability, ranged: i.ranged, twoHanded: i.two_handed, equipped: i.equipped,
    })),
    conditions: conds.rows.map((c) => c.name),
    hpCurrent: ch.hp_current,
    hpTemp: ch.hp_temp,
  };

  return {
    id: ch.id,
    campaignId: ch.campaign_id,
    userId: ch.user_id,
    owner: ch.owner,
    name: ch.name,
    alignment: ch.alignment,
    raceId: ch.race_id,
    racialBonus: ch.racial_bonus,
    statsLocked: ch.stats_locked,
    gestalt: ch.gestalt,
    classes: input.classes.map(({ id: classId, name, levels, track }) => ({ id: classId, name, levels, track })),
    feats: feats.rows,
    items: input.items,
    skills: input.skills,
    abilities: input.abilities,
    activeConditions: conds.rows,
    sheet: computeCharacter(input),
  };
}
