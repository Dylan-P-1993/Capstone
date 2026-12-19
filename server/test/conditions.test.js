import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addingCondition, describeConditions, monsterAc, sumConditions } from '../../shared/pf1e/conditions.js';
import { computeCharacter } from '../../shared/pf1e/character.js';

test('fear gets worse when piled on', () => {
  assert.deepEqual(addingCondition([], 'shaken'), { add: 'shaken', remove: [], note: null });
  assert.deepEqual(addingCondition(['shaken'], 'shaken'), { add: 'frightened', remove: ['shaken'], note: 'Shaken on top of shaken makes it frightened.' });
  assert.deepEqual(addingCondition(['shaken'], 'frightened').add, 'panicked');
  assert.deepEqual(addingCondition(['frightened'], 'shaken'), { add: 'panicked', remove: ['frightened'], note: 'Shaken on top of frightened makes it panicked.' });
  assert.equal(addingCondition(['panicked'], 'shaken').add, null);
  assert.equal(addingCondition(['sickened'], 'shaken').add, 'shaken');
});

test('fatigue gets worse too, and the same condition again just restarts it', () => {
  assert.deepEqual(addingCondition(['fatigued'], 'fatigued'), { add: 'exhausted', remove: ['fatigued'], note: 'Fatigued on top of fatigued makes it exhausted.' });
  assert.equal(addingCondition(['exhausted'], 'fatigued').add, null);
  assert.deepEqual(addingCondition(['fatigued'], 'exhausted'), { add: 'exhausted', remove: ['fatigued'], note: null });
  assert.deepEqual(addingCondition(['prone'], 'prone'), { add: 'prone', remove: [], note: null });
});

test('conditions in a few words', () => {
  assert.equal(describeConditions(['shaken', 'sickened']), '−4 attack, −2 damage, −4 saves, −4 skills');
  assert.equal(describeConditions(['blinded']), 'AC −2, loses Dex to AC, half speed');
  assert.equal(describeConditions(['paralyzed']), 'Dex and Str 0');
  assert.equal(describeConditions(['dazed', 'whatever the GM typed']), '');
});

test('a monster’s AC with conditions', () => {
  assert.equal(monsterAc(16, [], 2), 16);
  assert.equal(monsterAc(16, ['blinded'], 2), 12);
  assert.equal(monsterAc(16, ['flat-footed'], -1), 16);
  assert.equal(monsterAc(16, ['helpless'], 2), 9);
  assert.equal(monsterAc(16, ['entangled'], 2), 14);
});

test('ability checks, initiative and speed follow conditions on the sheet', () => {
  const base = {
    raceId: 'humans', race: { name: 'Human', size: 'Medium', speed: 30 }, abilities: { str: 10, dex: 14, con: 10, int: 10, wis: 10, cha: 10 },
    classes: [], skills: {}, feats: [], items: [],
  };
  const calm = computeCharacter(base);
  const scared = computeCharacter({ ...base, conditions: ['shaken'] });
  assert.equal(scared.abilityCheck, -2);
  assert.equal(scared.initiative, calm.initiative - 2);
  assert.equal(computeCharacter({ ...base, conditions: ['exhausted'] }).speed, 15);
  assert.equal(sumConditions(['entangled', 'blinded']).halfSpeed, true);
});
