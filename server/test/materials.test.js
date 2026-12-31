import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeCharacter } from '../../shared/pf1e/character.js';
import { coreEquipment, describeItem } from '../../shared/pf1e/homebrew.js';
import { isMaterialFor, materialName, materialsFor } from '../../shared/pf1e/materials.js';

const fighter = (items) => computeCharacter({
  raceId: 'x', race: { name: 'Human', size: 'Medium', speed: 30 },
  abilities: { str: 16, dex: 16, con: 10, int: 10, wis: 10, cha: 10 }, classes: [], skills: {}, feats: [], items,
});
const katana = { ...coreEquipment('weapon/katana'), attackAbility: 'str', equipped: true };
const plate = { ...coreEquipment('full-plate'), equipped: true };

test('each kind of item has its own materials', () => {
  assert.ok(materialsFor('weapon').some(([k]) => k === 'cold-iron'));
  assert.ok(!materialsFor('armor').some(([k]) => k === 'cold-iron'));
  assert.ok(isMaterialFor('mithral', 'armor') && !isMaterialFor('silver', 'shield') && isMaterialFor(null, 'gear'));
});

test('an adamantine katana is masterwork, says what it gets past, and costs 3,000 gp more', () => {
  const plain = fighter([katana]).attacks[0];
  const ad = fighter([{ ...katana, material: 'adamantine' }]).attacks[0];
  assert.equal(ad.bonus, plain.bonus + 1);
  assert.equal(ad.label, 'Adamantine katana');
  assert.match(ad.note, /DR\/adamantine/);
  assert.equal(coreEquipment('weapon/katana', 'adamantine').priceCp, 305000);
  // A magic weapon doesn't get masterwork's +1 on top of its enhancement.
  assert.equal(fighter([{ ...katana, material: 'adamantine', enhancement: 1 }]).attacks[0].bonus, plain.bonus + 1);
});

test('alchemical silver takes 1 off damage', () => {
  assert.match(fighter([{ ...katana, material: 'silver' }]).attacks[0].damage, /1d8\+2$/);
});

test('mithral full plate: better max Dex and check penalty, and it counts as medium armor', () => {
  const plain = fighter([plate]);
  const mithral = fighter([{ ...plate, material: 'mithral' }]);
  assert.equal(mithral.ac.total, plain.ac.total + 2, 'max Dex 1 -> 3 with Dex 16');
  assert.equal(mithral.armorCheck, -3);
  assert.equal(mithral.speed, 20);
});

test('adamantine armor gives damage reduction by weight', () => {
  assert.equal(fighter([{ ...plate, material: 'adamantine' }]).defenses.dr, '3/—');
  assert.equal(fighter([plate]).defenses.dr, null);
});

test('a material the item can’t have is refused', () => {
  assert.match(coreEquipment('full-plate', 'cold-iron').problem, /can’t be made of cold iron/);
  assert.equal(materialName({ name: 'Longsword', material: 'cold-iron' }), 'Cold iron longsword');
});

test('a +1 adamantine katana: name, price and attack', () => {
  const item = coreEquipment('weapon/katana', 'adamantine', 1);
  assert.equal(materialName(item), '+1 adamantine katana');
  // 50 gp katana + 3,000 adamantine + 2,000 for +1 (adamantine is already masterwork).
  assert.equal(item.priceCp, 505000);
  const atk = fighter([{ ...item, attackAbility: 'str', equipped: true }]).attacks[0];
  assert.equal(atk.label, '+1 adamantine katana');
  assert.equal(coreEquipment('full-plate', null, 2).priceCp, (1500 + 4000 + 150) * 100);
  assert.match(coreEquipment('longsword', null, 6).problem, /\+0 to \+5/);
  assert.equal(materialName({ name: '+1 scimitar', enhancement: 1, entryId: 'x' }), '+1 scimitar', 'never twice');
});

test('magic armor and shields are masterwork, so their check penalty is 1 less', () => {
  const lamellar = { name: '+3 lamellar (leather)', category: 'armor', armorBonus: 4, enhancement: 3, maxDex: 3, armorCheck: -2, equipped: true };
  const s = computeCharacter({ raceId: 'pf1e:crb:races/humans', racialBonus: 'str', abilities: { str: 14, dex: 12, con: 10, int: 10, wis: 10, cha: 10 },
    classes: [], skills: {}, feats: [], items: [lamellar], choices: {} });
  assert.equal(s.armorCheck, -1);
  assert.match(describeItem(lamellar), /check −1/);
  assert.match(describeItem({ ...lamellar, enhancement: 0 }), /check −2/);
});
