import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nonlethalCondition, takeNonlethal } from '../../shared/pf1e/nonlethal.js';
import { computeCharacter } from '../../shared/pf1e/character.js';

const FIGHTER = { id: 'pf1e:crb:classes/fighter', name: 'Fighter', hitDie: 'd10', bab: 'full', skillRanksPerLevel: 2,
  saves: { fortitude: 'good', reflex: 'poor', will: 'poor' }, classSkills: [], levels: 2 };
const fighter = (more = {}) => computeCharacter({
  raceId: 'pf1e:crb:races/humans', racialBonus: 'str', alignment: 'N', abilities: { str: 14, dex: 14, con: 12, int: 10, wis: 10, cha: 10 },
  classes: [FIGHTER], skills: {}, feats: [], items: [], ...more,
});

test('nonlethal damage staggers at current HP and knocks out past it, only while HP is above 0', () => {
  assert.equal(nonlethalCondition(10, 9), null);
  assert.equal(nonlethalCondition(10, 10), 'staggered');
  assert.equal(nonlethalCondition(10, 11), 'unconscious');
  assert.equal(nonlethalCondition(0, 5), null);
  assert.equal(nonlethalCondition(10, 0), null);
});

test('nonlethal damage past max HP is lethal', () => {
  assert.deepEqual(takeNonlethal(20, 15, 3), { nonlethal: 3, lethal: 0 });
  assert.deepEqual(takeNonlethal(20, 15, 8), { nonlethal: 5, lethal: 3 });
  assert.deepEqual(takeNonlethal(20, 20, 4), { nonlethal: 0, lethal: 4 });
});

test('the sheet puts on staggered or unconscious from nonlethal damage, and counts unconscious in the numbers', () => {
  const fine = fighter({ hpCurrent: 10, nonlethal: 4 });
  assert.deepEqual(fine.autoConditions, []);
  const staggered = fighter({ hpCurrent: 10, nonlethal: 10 });
  assert.deepEqual(staggered.autoConditions, [{ name: 'staggered', why: 'nonlethal damage' }]);
  assert.ok(staggered.conditions.includes('staggered'));
  const out = fighter({ hpCurrent: 10, nonlethal: 12 });
  assert.equal(out.autoConditions[0].name, 'unconscious');
  // Unconscious means Dex 0: the Dex bonus to AC goes (and −5 for Dex 0).
  assert.ok(out.ac.total < fine.ac.total, JSON.stringify([out.ac, fine.ac]));
  // Already on by hand: not put on twice.
  assert.deepEqual(fighter({ hpCurrent: 10, nonlethal: 10, conditions: ['staggered'] }).autoConditions, []);
});
