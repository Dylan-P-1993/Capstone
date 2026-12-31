import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readRuleBatches, RULES_FILE, EXTRA_FILES } from '../src/db/seedRules.js';

// The spells as the library ends up after every file is loaded, later files winning.
async function spells() {
  const byId = new Map();
  for (const file of [RULES_FILE, ...EXTRA_FILES()]) {
    for await (const batch of readRuleBatches(file)) for (const e of batch) if (e.kind === 'spell') byId.set(e.id, e);
  }
  return [...byId.values()];
}

const on = (e, list) => (e.data?.levels || []).find((l) => l.list === list)?.level;

test('core spells are on the psychic, mesmerist, occultist, spiritualist and medium lists', async () => {
  const all = await spells();
  const named = (name) => all.find((e) => e.name === name);
  assert.equal(on(named('Daze'), 'psychic'), 0);
  assert.equal(on(named('Mage Hand'), 'mesmerist'), 0);
  assert.equal(on(named('Detect Magic'), 'occultist'), 0);
  assert.equal(on(named('Summon Monster I'), 'spiritualist'), 1);
  assert.equal(on(named('Guidance'), 'medium'), 0);
  assert.equal(on(named('Charm Person'), 'psychic'), 1);
  assert.ok(named('Daze').tags.includes('list:psychic'), 'the tags match the levels');
  // As many knacks as Archives of Nethys lists for each class.
  const knacks = (list) => all.filter((e) => on(e, list) === 0).length;
  assert.deepEqual(['psychic', 'mesmerist', 'occultist', 'spiritualist'].map(knacks), [26, 18, 25, 16]);
  assert.ok(all.filter((e) => on(e, 'psychic') === 1).length > 140);
});
