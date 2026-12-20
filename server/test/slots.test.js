import { test } from 'node:test';
import assert from 'node:assert/strict';
import { displaced, freeSpot, normalizeSlot, placeWorn, spotsFor } from '../../shared/pf1e/slots.js';
import { magicItem } from '../../shared/pf1e/magicItems.js';
import { coreEquipment } from '../../shared/pf1e/homebrew.js';

test('slots as the rules write them', () => {
  assert.equal(normalizeSlot('wrist'), 'wrists');
  assert.equal(normalizeSlot('Neck'), 'neck');
  assert.equal(normalizeSlot('none (see below)'), 'slotless');
  assert.equal(normalizeSlot('&mdash;'), 'slotless');
  assert.equal(normalizeSlot('head (and none; see below)'), 'head');
  assert.equal(normalizeSlot('veemod goggles'), null);
});

test('where each kind of item goes', () => {
  assert.deepEqual(spotsFor(magicItem('ring-of-protection-1')), ['ring1', 'ring2']);
  assert.deepEqual(spotsFor(magicItem('cloak-of-resistance-1')), ['shoulders']);
  assert.deepEqual(spotsFor({ category: 'weapon' }), ['main-hand', 'off-hand']);
  assert.deepEqual(spotsFor({ category: 'shield' }), ['off-hand']);
  assert.deepEqual(spotsFor({ category: 'armor' }), ['armor']);
  assert.ok(spotsFor({ category: 'gear' }).includes('head') && !spotsFor({ category: 'gear' }).includes('main-hand'), 'gear with no slot fits any body slot');
});

test('two rings fit, a third replaces one', () => {
  const r1 = { id: 1, ...magicItem('ring-of-protection-1'), wornAt: 'ring1' };
  const r2 = { id: 2, ...magicItem('ring-of-protection-2') };
  assert.equal(freeSpot(r2, [r1]), 'ring2');
  const worn = [r1, { ...r2, wornAt: 'ring2' }];
  assert.deepEqual(displaced({ id: 3, slot: 'ring' }, 'ring1', worn).map((i) => i.id), [1]);
});

test('a two-handed weapon fills both hands', () => {
  const shield = { id: 1, category: 'shield', wornAt: 'off-hand' };
  const greatsword = { id: 2, ...coreEquipment('greatsword') };
  assert.deepEqual(displaced(greatsword, 'main-hand', [shield]).map((i) => i.id), [1]);
  const held = { ...greatsword, wornAt: 'main-hand' };
  assert.deepEqual(displaced({ id: 3, category: 'shield' }, 'off-hand', [held]).map((i) => i.id), [2]);
});

test('older sheets get their worn items placed', () => {
  const out = placeWorn([
    { id: 1, ...coreEquipment('longsword'), equipped: true },
    { id: 2, ...coreEquipment('dagger'), equipped: true },
    { id: 3, ...coreEquipment('shortbow'), equipped: true },
    { id: 4, ...coreEquipment('chainmail'), equipped: true },
    { id: 5, ...magicItem('cloak-of-resistance-1') },
    { id: 6, name: 'Rope', category: 'gear', equipped: true },
  ]);
  const at = Object.fromEntries(out.map((i) => [i.id, i.wornAt]));
  assert.deepEqual(at, { 1: 'main-hand', 2: 'off-hand', 3: 'ready', 4: 'armor', 5: 'shoulders', 6: null });
  assert.equal(out.find((i) => i.id === 3).equipped, true, 'a third weapon stays ready, out of hand');
});

test('worn gear with no slot starts slotless, not on the head', () => {
  const ring = { id: 9, name: 'Ring of the Wall', category: 'gear', bonuses: [{ stat: 'ac', type: 'deflection', value: 2 }] };
  assert.equal(freeSpot(ring, []), 'slotless');
  assert.equal(placeWorn([{ ...ring, equipped: true }])[0].wornAt, 'slotless');
});
