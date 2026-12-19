// Keeps fights and character sheets in step: HP, AC, and effects counting down each round.
import { loadCharacter } from './characterSheet.js';
import { addingCondition } from '../../../shared/pf1e/conditions.js';

/** Marks the fight as changed, so players polling for it know to load it again. */
export const touchEncounter = (db, encounterId) =>
  db.query('UPDATE encounters SET updated_at = clock_timestamp() WHERE id = $1', [encounterId]);

/** Shows a character's new HP and AC in any fight they're in. */
export async function syncCombat(client, id) {
  const c = await loadCharacter(client, id);
  const { rows } = await client.query(
    'UPDATE combatants SET hp_current = $1, hp_max = $2, armor_class = $3 WHERE character_id = $4 RETURNING encounter_id',
    [c.sheet.hp.current, c.sheet.hp.max, c.sheet.ac.total, id]);
  for (const { encounter_id: encounterId } of rows) await touchEncounter(client, encounterId);
}

/**
 * Runs a change to a character's effects. If their max HP moves (Bear's Endurance raises Con),
 * their current HP moves by the same amount, as the rules say.
 */
export async function changingEffects(client, id, change) {
  const before = (await loadCharacter(client, id)).sheet.hp.max;
  await change();
  const after = (await loadCharacter(client, id)).sheet.hp.max;
  if (after !== before) await client.query('UPDATE characters SET hp_current = hp_current + $1 WHERE id = $2', [after - before, id]);
}

/** At the end of a character's turn their timed effects lose a round, and any on their last round end. Returns what ended. */
export async function tickEffects(client, id) {
  const { rows: timed } = await client.query(
    'SELECT 1 FROM character_effects WHERE character_id = $1 AND rounds_left IS NOT NULL LIMIT 1', [id]);
  if (!timed[0]) return [];
  let ended = [];
  await changingEffects(client, id, async () => {
    const { rows } = await client.query(
      'DELETE FROM character_effects WHERE character_id = $1 AND rounds_left = 1 RETURNING name', [id]);
    ended = rows.map((r) => r.name);
    await client.query(
      'UPDATE character_effects SET rounds_left = rounds_left - 1 WHERE character_id = $1 AND rounds_left > 1', [id]);
  });
  if (ended.length) await syncCombat(client, id);
  return ended;
}

/**
 * Adds a condition to a character or to a monster's place in a fight, making fear and fatigue worse as the rules say
 * (shaken twice is frightened). The same condition again just restarts it. Returns a note when it got worse, or null.
 */
export async function addCondition(client, { characterId = null, combatantId = null }, name, rounds) {
  const [table, column, owner] = characterId
    ? ['character_conditions', 'character_id', characterId] : ['combatant_conditions', 'combatant_id', combatantId];
  const { rows } = await client.query(`SELECT name FROM ${table} WHERE ${column} = $1`, [owner]);
  const { add, remove, note } = addingCondition(rows.map((r) => r.name), name);
  if (remove.length) await client.query(`DELETE FROM ${table} WHERE ${column} = $1 AND name = ANY($2)`, [owner, remove]);
  if (add) {
    await client.query(`DELETE FROM ${table} WHERE ${column} = $1 AND name = $2`, [owner, add]);
    await client.query(`INSERT INTO ${table} (${column}, name, rounds_remaining) VALUES ($1, $2, $3)`, [owner, add, rounds]);
  }
  if (characterId) await syncCombat(client, characterId);
  return note;
}

/** At the end of a character's turn their timed conditions lose a round, and any on their last round end. */
export async function tickConditions(client, characterId) {
  const { rowCount } = await client.query(
    'DELETE FROM character_conditions WHERE character_id = $1 AND rounds_remaining = 1', [characterId]);
  await client.query(
    'UPDATE character_conditions SET rounds_remaining = rounds_remaining - 1 WHERE character_id = $1 AND rounds_remaining > 1', [characterId]);
  if (rowCount) await syncCombat(client, characterId);
}
