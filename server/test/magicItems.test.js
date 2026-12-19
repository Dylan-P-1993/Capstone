import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeCharacter } from '../../shared/pf1e/character.js';
import { coreEquipment } from '../../shared/pf1e/homebrew.js';
import { MAGIC_ITEMS, magicItem } from '../../shared/pf1e/magicItems.js';

const sheet = (items) => computeCharacter({
  raceId: 'x', race: { name: 'Human', size: 'Medium', speed: 30 },
  abilities: { str: 14, dex: 12, con: 10, int: 10, wis: 10, cha: 10 }, classes: [], skills: {}, feats: [], items,
});
const plain = sheet([]);

test('a cloak of resistance adds to every save', () => {
  const s = sheet([magicItem('cloak-of-resistance-1')]);
  assert.deepEqual([s.saves.fortitude, s.saves.reflex, s.saves.will], [plain.saves.fortitude + 1, plain.saves.reflex + 1, plain.saves.will + 1]);
});

test('ring, amulet and bracers stack with each other but bracers don’t stack with armor', () => {
  const s = sheet([magicItem('ring-of-protection-2'), magicItem('amulet-of-natural-armor-1'), magicItem('bracers-of-armor-3')]);
  assert.equal(s.ac.total, plain.ac.total + 2 + 1 + 3);
  const withPlate = sheet([magicItem('bracers-of-armor-3'), { ...coreEquipment('chainmail'), equipped: true }]);
  assert.equal(withPlate.ac.total, sheet([{ ...coreEquipment('chainmail'), equipped: true }]).ac.total, 'the bigger armor bonus counts');
});

test('a belt of giant strength raises Strength, and two belts don’t stack', () => {
  assert.equal(sheet([magicItem('belt-of-giant-strength-4')]).abilities.str.score, 18);
  assert.equal(sheet([magicItem('belt-of-giant-strength-2'), magicItem('belt-of-physical-might-str-dex-4')]).abilities.str.score, 18);
});

test('an item taken off does nothing', () => {
  assert.equal(sheet([{ ...magicItem('ring-of-protection-1'), equipped: false }]).ac.total, plain.ac.total);
});

test('prices follow the Core Rulebook', () => {
  assert.equal(MAGIC_ITEMS['cloak-of-resistance-3'].price, 9000);
  assert.equal(MAGIC_ITEMS['headband-of-mental-superiority-2'].price, 16000);
  assert.equal(magicItem('bracers-of-armor-8').priceCp, 6400000);
});
