// Keeps fights and character sheets in step: HP, AC, and effects counting down each round.
import { loadCharacter } from './characterSheet.js';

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
