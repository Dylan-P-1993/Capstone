// Switching a vigilante between identities: the identity they're in, and the gear each one wears.
import { loadCharacter } from './characterSheet.js';
import { syncCombat, changingEffects } from './combat.js';

/**
 * Puts a character in another identity. The gear worn now is kept as this identity's outfit, and the other
 * identity's outfit goes back on (the first time, what's worn now stays on). Returns the names of what came off and on.
 */
export async function switchIdentity(client, id, to) {
  const c = await loadCharacter(client, id);
  const stored = c.identity || {};
  const from = c.sheet.identity?.now || 'social';
  const outfits = { ...(stored.outfits || {}) };
  const wearing = c.items.filter((i) => i.wornAt);
  outfits[from] = Object.fromEntries(wearing.map((i) => [i.id, i.wornAt]));
  const changed = { off: [], on: [] };
  await changingEffects(client, id, async () => {
    const next = outfits[to];
    if (next && to !== from) {
      for (const i of wearing.filter((w) => !(w.id in next))) {
        await client.query('UPDATE character_items SET equipped = false, worn_at = NULL WHERE id = $1', [i.id]);
        changed.off.push(i.name);
      }
      for (const i of c.items.filter((x) => x.id in next)) {
        if (i.wornAt === next[i.id]) continue;
        await client.query('UPDATE character_items SET equipped = true, worn_at = $1 WHERE id = $2', [next[i.id], i.id]);
        if (!i.wornAt) changed.on.push(i.name);
      }
    }
    await client.query('UPDATE characters SET identity = $1, updated_at = now() WHERE id = $2',
      [JSON.stringify({ ...stored, now: to, outfits }), id]);
  });
  await syncCombat(client, id);
  return changed;
}

/** Finishes an identity change that ran its full time (a minute in a fight, or an hour or a night passing). */
export async function finishIdentityChanges(client, id, rows) {
  for (const r of rows) if (r.ability?.identityTo) await switchIdentity(client, id, r.ability.identityTo);
}
