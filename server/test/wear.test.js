import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carryingLoad, computeCharacter } from '../../shared/pf1e/character.js';

const fighter = { id: 'pf1e:crb:classes/fighter', name: 'Fighter', levels: 4, hitDie: 10 };
const sheet = (more = {}, abilities = {}) => computeCharacter({
  raceId: 'pf1e:crb:races/humans', racialBonus: 'cha', abilities: { str: 10, dex: 16, con: 10, int: 10, wis: 10, cha: 10, ...abilities },
  classes: [fighter], skills: {}, feats: [], items: [], choices: {}, ...more,
});

test('carrying capacity follows the Core Rulebook table, by Strength and size', () => {
  assert.deepEqual([carryingLoad(0, 10).light, carryingLoad(0, 10).medium, carryingLoad(0, 10).heavy], [33, 66, 100]);
  assert.equal(carryingLoad(0, 18).heavy, 300);
  assert.equal(carryingLoad(0, 30).heavy, 1600); // four times Strength 20's 400
  assert.equal(carryingLoad(0, 10, 'Small').heavy, 75);
  assert.equal(carryingLoad(50, 10).load, 'medium');
  assert.equal(carryingLoad(101, 10).load, 'overloaded');
});

test('a medium load caps Dex to AC at +3, adds −3 to checks and slows the character', () => {
  const light = sheet({ items: [{ name: 'Rope', category: 'gear', pounds: 10 }] });
  const medium = sheet({ items: [{ name: 'Sack of stones', category: 'gear', pounds: 60 }] });
  assert.equal(medium.load.load, 'medium');
  assert.equal(light.ac.total - medium.ac.total, 0); // Dex 16 is +3, the cap
  assert.equal(medium.speed, 20);
  assert.equal(medium.armorCheck, -3);
  const heavy = sheet({ items: [{ name: 'Anvil', category: 'gear', pounds: 90 }] });
  assert.equal(light.ac.total - heavy.ac.total, 2);
});

test('ability damage, drain and negative levels', () => {
  const plain = sheet({}, { str: 14 });
  const damaged = sheet({ abilityDamage: { str: 4 } }, { str: 14 });
  assert.deepEqual([damaged.abilities.str.score, damaged.abilities.str.mod], [14, 0]);
  const drained = sheet({ abilityDrain: { str: 4 } }, { str: 14 });
  assert.deepEqual([drained.abilities.str.score, drained.abilities.str.mod], [10, 0]);
  const negative = sheet({ negativeLevels: 2 }, { str: 14 });
  assert.equal(negative.saves.fortitude, plain.saves.fortitude - 2);
  assert.equal(negative.cmd, plain.cmd - 2);
  assert.equal(negative.hp.max, plain.hp.max - 10);
  assert.ok(sheet({ negativeLevels: 4 }).warnings.some((w) => /the character dies/.test(w)));
  assert.ok(sheet({ abilityDamage: { con: 10 } }).warnings.some((w) => /CON damage equals the score: the character dies/.test(w)));
});

test('class alignment rules', () => {
  const paladin = (alignment) => computeCharacter({ raceId: 'pf1e:crb:races/humans', racialBonus: 'str', alignment, abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
    classes: [{ id: 'pf1e:crb:classes/paladin', name: 'Paladin', levels: 1, hitDie: 10 }], skills: {}, feats: [], items: [], choices: {} });
  assert.ok(paladin('CG').warnings.some((w) => /Paladin needs to be LG/.test(w)));
  assert.ok(!paladin('LG').warnings.some((w) => /needs to be/.test(w)));
});
