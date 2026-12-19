import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ARMOR, EQUIPMENT, SHIELDS, WEAPONS, findEquipment, weaponGroups } from '../../shared/pf1e/equipment.js';
import { coreEquipment } from '../../shared/pf1e/homebrew.js';

test('every weapon, armor and shield has its own key and rules entry', () => {
  assert.equal(new Set(EQUIPMENT.map((e) => e.key)).size, EQUIPMENT.length);
  assert.ok(EQUIPMENT.every((e) => e.entryId));
  assert.ok(WEAPONS.length > 150 && ARMOR.length > 30 && SHIELDS.length > 8);
});

test('the katana is a heavy blade, an exotic one-handed weapon', () => {
  const k = WEAPONS.find((w) => w.name === 'Katana');
  assert.deepEqual([k.damageDice, k.crit, k.proficiency, k.twoHanded], ['1d8', '18–20/×2', 'exotic', false]);
  assert.deepEqual(weaponGroups(k), ['heavy-blades']);
});

test('the first gear keeps its old keys and entries', () => {
  assert.equal(findEquipment('longsword').name, 'Longsword');
  assert.equal(findEquipment('shield/tower').maxDex, 2);
  assert.equal(findEquipment('full-plate').weight, 'heavy');
  assert.match(findEquipment('mace').entryId, /^pf1e:crb:/);
});

test('two-handed finesse weapons stay two-handed', () => {
  const blade = WEAPONS.find((w) => w.name === 'Elven curve blade');
  assert.ok(blade.twoHanded && blade.finessable);
});

test('core gear comes with its price', () => {
  assert.equal(coreEquipment('full-plate').priceCp, 150000);
  assert.equal(coreEquipment('weapon/katana').priceCp, 5000);
});
