import { test } from 'node:test';
import assert from 'node:assert/strict';
import { concentrationDc, checkBonus, describeCheck, monsterCasting } from '../../shared/pf1e/concentration.js';

test('concentration DCs follow the Core Rulebook', () => {
  assert.equal(concentrationDc('defensive', 3), 21);
  assert.equal(concentrationDc('damaged', 2, 12), 24);
  assert.equal(concentrationDc('ongoing', 1, 7), 14);
  assert.equal(concentrationDc('grappled', 4, 9), 23);
  assert.equal(concentrationDc('entangled', 0), 15);
  assert.equal(concentrationDc('spell', 2, 16), 18);
  assert.equal(concentrationDc('extreme', 5), 25);
  assert.equal(concentrationDc('rain', 1), 6);
  assert.equal(concentrationDc('damaged', 2), null);
  assert.equal(concentrationDc('defensive', 10), null);
  assert.equal(concentrationDc('dancing', 1), null);
});

test('Combat Casting adds 4 only when casting defensively or grappled', () => {
  const caster = { bonus: 9, combatCasting: true };
  assert.equal(checkBonus(caster, 'defensive'), 13);
  assert.equal(checkBonus(caster, 'grappled'), 13);
  assert.equal(checkBonus(caster, 'damaged'), 9);
  assert.equal(checkBonus({ bonus: 9 }, 'defensive'), 9);
});

test('a check reads as one line', () => {
  assert.equal(describeCheck({ roll: 14, bonus: 9, dc: 19 }), 'd20 14 + 9 = 23 against DC 19: the spell goes off.');
  assert.equal(describeCheck({ roll: 2, bonus: -1, dc: 16 }), 'd20 2 − 1 = 1 against DC 16: the spell is lost.');
});

test('monster casting comes from the stat block, worked out when it isn’t printed', () => {
  const lich = '<p><strong>Spell-Like Abilities</strong> (CL 15th; concentration +19)</p><p><strong>Wizard Spells Prepared</strong> (CL 11th; concentration &minus;1)</p>';
  assert.deepEqual(monsterCasting(lich, { feats: 'Combat Casting, Toughness' }), [
    { label: 'Spell-Like Abilities', cl: 15, bonus: 19, combatCasting: true },
    { label: 'Wizard Spells Prepared', cl: 11, bonus: -1, combatCasting: true },
  ]);
  assert.deepEqual(monsterCasting('<b>Spell-Like Abilities</b> (CL 6th)', { charisma: '14' }), [
    { label: 'Spell-Like Abilities', cl: 6, bonus: 8, combatCasting: false },
  ]);
  assert.equal(monsterCasting('<b>Cleric Spells Prepared</b> (CL 5th)', { wisdom: '18' })[0].bonus, 9);
  assert.deepEqual(monsterCasting('<p>Melee claw +4</p>', {}), []);
});
