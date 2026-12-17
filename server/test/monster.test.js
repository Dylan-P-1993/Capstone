import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseMonster, healthWord, crValue } from '../../shared/pf1e/monster.js';

test('reads HP, AC, initiative and XP from a stat block', () => {
  const m = parseMonster({
    hp: '47 (5d10+20)', ac: '15, touch 10, flat-footed 14 (+1 Dex, +5 natural, -1 size)', cr: '4',
    stats: { init: '+5', xp: '1,200', fortitude: '+10', reflex: '+5', will: '+2' },
  });
  assert.equal(m.hp, 47);
  assert.equal(m.ac, 15);
  assert.equal(m.init, 5);
  assert.equal(m.xp, 1200);
  assert.equal(m.saves, 'Fort +10, Ref +5, Will +2');
});

test('negative initiative, and safe numbers when fields are missing', () => {
  assert.equal(parseMonster({ stats: { init: '-1' } }).init, -1);
  const blank = parseMonster({});
  assert.deepEqual([blank.hp, blank.ac, blank.init], [1, 10, 0]);
});

test('the health words players see', () => {
  assert.equal(healthWord(10, 10), 'Unhurt');
  assert.equal(healthWord(6, 10), 'Wounded');
  assert.equal(healthWord(5, 10), 'Bloodied');
  assert.equal(healthWord(3, 10), 'Bloodied');
  assert.equal(healthWord(2, 10), 'Near death');
  assert.equal(healthWord(0, 10), 'Down');
  assert.equal(healthWord(-4, 10), 'Down');
});

test('turns CRs into numbers for sorting, fractions included', () => {
  assert.equal(crValue('1/2'), 0.5);
  assert.equal(crValue('1/8'), 0.125);
  assert.equal(crValue('12'), 12);
  assert.equal(crValue('17/'), 17);
  assert.equal(crValue('&mdash'), null);
  assert.equal(crValue(undefined), null);
});
