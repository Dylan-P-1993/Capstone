import { test } from 'node:test';
import assert from 'node:assert/strict';
import { archetypeProblems, covers, featureKey, featuresWithArchetypes } from '../../shared/pf1e/archetypes.js';
import { replacesOf } from '../src/lib/archetypes.js';
import { computeCharacter } from '../../shared/pf1e/character.js';
import { classFeatures } from '../../shared/pf1e/classFeatures.js';

const TWO_HANDED = {
  id: 'th', name: 'Two-Handed Fighter',
  features: [
    { name: 'Shattering Strike', level: 2, replaces: ['bravery'] },
    { name: 'Overhand Chop', level: 3, replaces: ['armor training 1'] },
    { name: 'Backswing', level: 7, replaces: ['armor training 2'] },
  ],
};
const ARCHER = { id: 'ar', name: 'Archer', features: [{ name: 'Hawkeye', level: 2, replaces: ['bravery'] }] };
const fighter = { id: 'pf1e:crb:classes/fighter', name: 'Fighter', archetypes: [TWO_HANDED, ARCHER] };

test('feature names and ranks', () => {
  assert.deepEqual(featureKey('Armor training 2'), { base: 'armor training', rank: 2 });
  assert.deepEqual(featureKey('Bravery +1'), { base: 'bravery', rank: 1 });
  assert.ok(covers('bravery', 'Bravery +3'));
  assert.ok(covers('armor training 1', 'Armor training 1') && !covers('armor training 1', 'Armor training 2'));
  assert.ok(!covers('uncanny dodge', 'Improved uncanny dodge'));
});

test('reading what a feature replaces', () => {
  assert.deepEqual(replacesOf('This ability replaces armor training 1, 2, 3, and 4.'), ['armor training 1', 'armor training 2', 'armor training 3', 'armor training 4']);
  assert.deepEqual(replacesOf('This ability replaces the trapfinding and trap sense class features.'), ['trapfinding', 'trap sense']);
  assert.deepEqual(replacesOf('This replaces bravery.'), ['bravery']);
});

test('two archetypes that replace the same feature can’t be combined', () => {
  assert.match(archetypeProblems([fighter], { archetypes: { [fighter.id]: ['th', 'ar'] } }).join(' '), /both replace bravery/);
  assert.deepEqual(archetypeProblems([fighter], { archetypes: { [fighter.id]: ['th'] } }), []);
  assert.match(archetypeProblems([fighter], { archetypes: { [fighter.id]: ['nope'] } }).join(' '), /isn’t one this class can take/);
});

test('the class features list swaps in the archetype’s features', () => {
  const table = [{ level: 1, name: 'Bonus feat' }, { level: 2, name: 'Bravery +1' }, { level: 3, name: 'Armor training 1' }, { level: 5, name: 'Weapon training 1' }, { level: 7, name: 'Armor training 2' }];
  const list = featuresWithArchetypes(table, 5, [TWO_HANDED]).map((f) => f.name);
  assert.deepEqual(list, ['Bonus feat', 'Shattering Strike', 'Overhand Chop', 'Weapon training 1']);
});

test('replaced features stop changing the sheet, but only the ranks replaced', () => {
  const full = classFeatures(fighter.id, 11, []);
  const th = classFeatures(fighter.id, 11, [featureKey('bravery'), featureKey('armor training 1'), featureKey('armor training 2')]);
  assert.equal(full.armorTraining, 3);
  assert.equal(th.armorTraining, 1, 'armor training 3 is still there at 11th');
  assert.ok(!th.notes.some(([, t]) => /Bravery/.test(t)));
  const rogue = classFeatures('pf1e:crb:classes/rogue', 4, [featureKey('trapfinding'), featureKey('uncanny dodge')]);
  assert.ok(!rogue.uncannyDodge && !rogue.skills);
});

test('the sheet uses the archetypes the character took', () => {
  const sheet = (choices) => computeCharacter({
    raceId: 'x', race: { name: 'Human', size: 'Medium', speed: 30 }, abilities: { str: 14, dex: 18, con: 10, int: 10, wis: 10, cha: 10 },
    classes: [{ ...fighter, levels: 7, hitDie: 10, bab: 'full', fort: 'good', ref: 'poor', will: 'poor', skillRanks: 2, classSkills: [] }],
    skills: {}, feats: [], items: [{ name: 'Chainmail', category: 'armor', armorBonus: 6, maxDex: 2, armorCheck: -5, equipped: true }], choices,
  });
  const plain = sheet({});
  const th = sheet({ archetypes: { [fighter.id]: ['th'] } });
  assert.equal(th.ac.total, plain.ac.total - 2, 'armor training 1 and 2 gone: max Dex back to 2');
});
