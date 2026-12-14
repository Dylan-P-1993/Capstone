import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DICE, rollDie, parseDice, roll, rollD20, threatRange, diceText } from '../../shared/pf1e/dice.js';

test('every standard die rolls in range and can roll both its lowest and highest number', () => {
  for (const sides of DICE) {
    const seen = new Set();
    for (let i = 0; i < sides * 200; i++) {
      const n = rollDie(sides);
      assert.ok(Number.isInteger(n) && n >= 1 && n <= sides, `d${sides} rolled ${n}`);
      seen.add(n);
    }
    assert.ok(seen.has(1) && seen.has(sides), `d${sides} never rolled 1 or ${sides}`);
  }
});

test('a test random function gives the lowest and highest faces', () => {
  assert.equal(rollDie(20, () => 0), 1);
  assert.equal(rollDie(20, () => 0.9999), 20);
  assert.equal(rollDie(100, () => 0.5), 51);
});

test('reads dice text', () => {
  assert.deepEqual(parseDice('2d6+3'), { count: 2, sides: 6, modifier: 3 });
  assert.deepEqual(parseDice('d20'), { count: 1, sides: 20, modifier: 0 });
  assert.deepEqual(parseDice('1d8-1'), { count: 1, sides: 8, modifier: -1 });
  assert.deepEqual(parseDice(' 1d4 − 2 '), { count: 1, sides: 4, modifier: -2 });
  assert.deepEqual(parseDice('1D10'), { count: 1, sides: 10, modifier: 0 });
});

test('rejects text that is not dice, or silly amounts', () => {
  for (const bad of ['', 'sword', '2d', '0d6', '1d1', '101d6', '1d6+', '1d6+2+3', null, undefined]) {
    assert.equal(parseDice(bad), null, String(bad));
  }
});

test('a roll adds up the dice and the modifier', () => {
  const r = roll({ count: 3, sides: 6, modifier: 2 }, () => 0.5);
  assert.deepEqual(r.rolls, [4, 4, 4]);
  assert.equal(r.total, 14);
});

test('a Will save shows the d20, the Will bonus and the total', () => {
  const r = rollD20(5, () => 0.6);
  assert.deepEqual(r.rolls, [13]);
  assert.equal(r.modifier, 5);
  assert.equal(r.total, 18);
  assert.equal(rollD20(-2, () => 0).total, -1);
});

test('reads the critical threat range', () => {
  assert.equal(threatRange('19–20/×2'), 19);
  assert.equal(threatRange('15-20/×2'), 15);
  assert.equal(threatRange('×3'), 20);
  assert.equal(threatRange(null), 20);
});

test('writes dice the usual way', () => {
  assert.equal(diceText({ sides: 20, modifier: 4 }), 'd20+4');
  assert.equal(diceText({ count: 2, sides: 6, modifier: -1 }), '2d6−1');
  assert.equal(diceText({ count: 1, sides: 8 }), '1d8');
});
