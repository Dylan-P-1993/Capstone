// Keeps fights and character sheets in step: HP, AC, and effects counting down each round.
import { loadCharacter } from './characterSheet.js';
import { addingCondition } from '../../../shared/pf1e/conditions.js';
import { takeNonlethal } from '../../../shared/pf1e/nonlethal.js';
import { finishIdentityChanges } from './identity.js';

/** Marks the fight as changed, so players polling for it know to load it again. */
export const touchEncounter = (db, encounterId) =>
  db.query('UPDATE encounters SET updated_at = clock_timestamp() WHERE id = $1', [encounterId]);

/**
 * Shows a character's new HP, nonlethal damage and AC in any fight they're in, and a vigilante's name for the identity
 * they're in (other characters keep any name the GM gave them in the fight).
 */
export async function syncCombat(client, id) {
  const c = await loadCharacter(client, id);
  const { rows } = await client.query(
    `UPDATE combatants SET hp_current = $1, hp_max = $2, armor_class = $3, nonlethal = $5, name = coalesce($6, name)
     WHERE character_id = $4 RETURNING encounter_id`,
    [c.sheet.hp.current, c.sheet.hp.max, c.sheet.ac.total, id, c.sheet.hp.nonlethal, c.sheet.identity ? c.shownName.slice(0, 100) : null]);
  for (const { encounter_id: encounterId } of rows) await touchEncounter(client, encounterId);
}

/** Healing takes the same amount off a character's nonlethal damage (burn's stays until the burn goes). */
export async function healNonlethal(client, id, amount) {
  if (amount > 0) await client.query('UPDATE characters SET nonlethal = greatest(0, nonlethal - $2) WHERE id = $1', [id, amount]);
}

/**
 * n nonlethal damage to a character (loaded with their sheet): what would pass max HP is lethal, and comes off
 * temporary HP first. Returns { nonlethal, lethal }.
 */
export async function hurtNonlethal(client, c, n) {
  const { max, current, temp, nonlethal } = c.sheet.hp;
  const r = takeNonlethal(max, nonlethal, n);
  const fromTemp = Math.min(temp, r.lethal);
  await client.query('UPDATE characters SET nonlethal = nonlethal + $2, hp_temp = $3, hp_current = $4, updated_at = now() WHERE id = $1',
    [c.id, r.nonlethal, temp - fromTemp, current - (r.lethal - fromTemp)]);
  return r;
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

/**
 * Ends effects on a character (rows with id and ability), doing what an ability does when it stops: rage leaves you
 * fatigued, its temporary hit points go, and a song or aura ends on the allies sharing it. Run inside changingEffects.
 */
export async function finishEffects(client, id, rows) {
  if (!rows.length) return;
  await client.query('DELETE FROM character_effects WHERE id = ANY($1)', [rows.map((r) => r.id)]);
  for (const { ability: a } of rows) {
    if (!a) continue;
    // What only works during this one ends with it: a rage's stances and rage powers.
    if (a.key) {
      const { rows: tied } = await client.query(
        "SELECT id, ability FROM character_effects WHERE character_id = $1 AND ability->'needs' ? $2", [id, a.key]);
      await finishEffects(client, id, tied);
    }
    if (a.tempHp) await client.query('UPDATE characters SET hp_temp = greatest(0, hp_temp - $1) WHERE id = $2', [a.tempHp, id]);
    if (a.afterEnd) {
      const rounds = a.afterEnd.times ? a.afterEnd.times * Math.max(1, a.rounds || 1) : a.afterEnd.rounds;
      await addCondition(client, { characterId: id }, a.afterEnd.condition, rounds || null);
    }
    if (a.group && a.owner) {
      const { rows: shared } = await client.query(
        "SELECT id, character_id FROM character_effects WHERE ability->>'group' = $1 AND character_id <> $2", [a.group, id]);
      for (const other of shared) {
        await changingEffects(client, other.character_id, () => client.query('DELETE FROM character_effects WHERE id = $1', [other.id]));
        await syncCombat(client, other.character_id);
      }
    }
  }
}

/** At the end of a character's turn their timed effects lose a round, and any on their last round end. Returns what ended. */
export async function tickEffects(client, id) {
  const { rows: timed } = await client.query(
    'SELECT 1 FROM character_effects WHERE character_id = $1 AND rounds_left IS NOT NULL LIMIT 1', [id]);
  if (!timed[0]) return [];
  let ended = [];
  let done = [];
  await changingEffects(client, id, async () => {
    const { rows } = await client.query(
      'SELECT id, name, ability FROM character_effects WHERE character_id = $1 AND rounds_left = 1', [id]);
    ended = rows.map((r) => r.name);
    done = rows;
    await finishEffects(client, id, rows);
    await client.query(
      'UPDATE character_effects SET rounds_left = rounds_left - 1 WHERE character_id = $1 AND rounds_left > 1', [id]);
  });
  // A vigilante's minute-long change of identity is done.
  await finishIdentityChanges(client, id, done);
  if (ended.length) await syncCombat(client, id);
  return ended;
}

/**
 * At the start of a character's turn: what lasts until then ends (charge, total defense), and what's paid for each
 * round (rage, inspire courage) spends another round, ending when there are none left. Returns what ended.
 */
export async function startTurn(client, id) {
  const { rows: effects } = await client.query(
    'SELECT id, name, ability FROM character_effects WHERE character_id = $1 AND ability IS NOT NULL', [id]);
  if (!effects.length) return [];
  const ended = [];
  await changingEffects(client, id, async () => {
    const sheet = (await loadCharacter(client, id)).sheet;
    const used = {};
    for (const e of effects) {
      const a = e.ability;
      if (a.untilTurn) { ended.push(e); continue; }
      if (!a.perRound || !a.daily) continue;
      const d = sheet.daily.find((x) => x.key === a.daily);
      const spent = (d?.used || 0) + (used[a.daily] || 0);
      if (!d || spent >= d.max) { ended.push(e); continue; }
      used[a.daily] = (used[a.daily] || 0) + 1;
      await client.query('UPDATE character_effects SET ability = jsonb_set(ability, \'{rounds}\', to_jsonb($1::int)) WHERE id = $2', [(a.rounds || 1) + 1, e.id]);
    }
    for (const [key, n] of Object.entries(used)) {
      await client.query(
        "UPDATE characters SET daily_used = jsonb_set(daily_used, ARRAY[$1::text], to_jsonb(COALESCE((daily_used->>$1)::int, 0) + $2)) WHERE id = $3", [key, n, id]);
    }
    await finishEffects(client, id, ended);
  });
  if (ended.length) await syncCombat(client, id);
  return ended.map((e) => e.name);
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

const ORDER = 'ORDER BY c.initiative DESC NULLS LAST, c.id';

/**
 * Before combatants leave their fights (removed, deleted, or gone with their player), any of them whose turn it is hands
 * the turn to the next one down the order, or to the top of the order in a new round if they were last.
 */
export async function passTurnFrom(client, ids) {
  if (!ids.length) return;
  const { rows } = await client.query(
    `SELECT c.id, c.encounter_id, c.initiative FROM combatants c
     JOIN encounters e ON e.current_combatant_id = c.id WHERE c.id = ANY($1::int[])`, [ids]);
  for (const c of rows) {
    const { rows: after } = await client.query(
      `SELECT id FROM combatants c WHERE encounter_id = $1 AND NOT (id = ANY($2::int[]))
         AND (initiative < $3 OR (initiative = $3 AND id > $4)) ${ORDER} LIMIT 1`,
      [c.encounter_id, ids, c.initiative, c.id]);
    const { rows: first } = await client.query(
      `SELECT id FROM combatants c WHERE encounter_id = $1 AND NOT (id = ANY($2::int[])) ${ORDER} LIMIT 1`, [c.encounter_id, ids]);
    const next = after[0]?.id ?? first[0]?.id ?? null;
    const newRound = !after[0] && first[0] ? 1 : 0;
    await client.query('UPDATE encounters SET current_combatant_id = $1, round = round + $2 WHERE id = $3', [next, newRound, c.encounter_id]);
    await touchEncounter(client, c.encounter_id);
  }
}

/** The ids of the combatants playing these characters, in any fight. */
export async function combatantsOf(client, characterIds) {
  const { rows } = await client.query('SELECT id FROM combatants WHERE character_id = ANY($1::int[])', [characterIds]);
  return rows.map((r) => r.id);
}
