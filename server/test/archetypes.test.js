import { test } from 'node:test';
import assert from 'node:assert/strict';
import { archetypeProblems, covers, featureKey, featuresWithArchetypes } from '../../shared/pf1e/archetypes.js';
import { archetypesByClass, classSlug, forgetArchetypes, levelOf, replacesOf } from '../src/lib/archetypes.js';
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
  assert.deepEqual(replacesOf('This ability replaces a samurai’s mount.'), ['mount']);
  assert.deepEqual(replacesOf('This ability alters weapon expertise and replaces mounted archer.'), ['mounted archer']);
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

test('archetypes are found for the right class, once each', async () => {
  forgetArchetypes();
  const row = (id, name, body, kind = 'archetype') => ({ id, kind, name, source_book: 'Book', body_html: body });
  const rows = [
    // Ultimate Combat files fighter archetypes under "class-archetypes/fighter/fighter-archetypes".
    row('pf1e:uc:rules/class-archetypes/fighter/fighter-archetypes/armor-master', 'Armor Master', '<p>Intro</p><h4>Deflective Shield (Ex)</h4><p>At 3rd level... This replaces armor training 1.</p>'),
    row('pf1e:extra:archetypes/samurai/sword-saint', 'Sword Saint', '<p>Intro</p><h4>Iaijutsu Strike (Ex)</h4><p>This ability replaces a samurai’s mount.</p>'),
    // The same archetype twice: the copy with features wins.
    row('pf1e:ui:archetypes/rogue/consigliere', 'Consigliere', '<p>Intro only</p>'),
    row('pf1e:extra:archetypes/rogue/consigliere', 'Consigliere', '<p>Intro</p><h4>Liaison (Ex)</h4><p>This replaces trapfinding.</p>'),
  ];
  const db = { query: async () => ({ rows }) };
  const classes = ['pf1e:crb:classes/fighter', 'pf1e:uc:classes/samurai', 'pf1e:crb:classes/rogue', 'pf1e:pu:classes/rogue-unchained'].map((id) => ({ id }));
  const by = await archetypesByClass(db, classes);
  assert.equal(classSlug('pf1e:uc:rules/class-archetypes/fighter/fighter-archetypes/armor-master'), 'fighter');
  assert.deepEqual(by['pf1e:crb:classes/fighter'].map((a) => a.name), ['Armor Master']);
  assert.deepEqual(by['pf1e:uc:classes/samurai'][0].features.map(({ fx, ...f }) => f), [{ name: 'Iaijutsu Strike', level: null, replaces: ['mount'] }]);
  assert.equal(by['pf1e:crb:classes/rogue'].length, 1);
  assert.equal(by['pf1e:crb:classes/rogue'][0].id, 'pf1e:extra:archetypes/rogue/consigliere');
  // Unchained rogues use the rogue's archetypes.
  assert.equal(by['pf1e:pu:classes/rogue-unchained'].length, 1);
  forgetArchetypes();
});

test('the level a feature starts at comes from its first sentence', () => {
  assert.equal(levelOf('At 3rd level, when a two-handed fighter makes a single attack...'), 3);
  assert.equal(levelOf('A sword saint can strike. His attack deals +1d6 damage. This increases by +1d6 at 3rd level and every two levels thereafter.'), null);
  assert.equal(levelOf('Starting at 5th level, she gains a bonus.'), 5);
});
