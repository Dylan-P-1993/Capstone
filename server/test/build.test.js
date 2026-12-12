import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkBuild, classFromEntry, isKnownSkill } from '../../shared/pf1e/build.js';

// Classes shaped like rows from the rules library.
const FIGHTER = classFromEntry({
  id: 'fighter',
  name: 'Fighter',
  data: {
    hitDie: 'd10', classSkills: ['Climb', 'Swim'], skillRanksPerLevel: 2,
    progression: {
      babProgression: 'full', saves: { fortitude: 'good', reflex: 'poor', will: 'poor' },
      features: [{ level: 1, name: 'Bonus feat' }, { level: 2, name: 'Bonus feat' }, { level: 2, name: 'Bravery +1' }],
    },
  },
});
const WIZARD = classFromEntry({
  id: 'wizard',
  name: 'Wizard',
  data: { hitDie: 'd6', skillRanksPerLevel: 2, progression: { babProgression: '1/2', saves: { will: 'good' } } },
});
const CLASSES = { fighter: FIGHTER, wizard: WIZARD };

const build = (extra = {}) => ({
  name: 'Kestrel',
  raceId: 'pf1e:crb:races/dwarves',
  abilities: { str: 15, dex: 12, con: 14, int: 10, wis: 12, cha: 8 },
  classes: [{ id: 'fighter', levels: 2 }],
  skills: { Climb: 2 },
  feats: ['power-attack'],
  items: [],
  ...extra,
});

test('classFromEntry reads the class numbers and bonus feat levels', () => {
  assert.equal(FIGHTER.bab, 'full');
  assert.equal(FIGHTER.hitDie, 'd10');
  assert.deepEqual(FIGHTER.bonusFeatLevels, [1, 2]);
  assert.deepEqual(WIZARD.classSkills, []);
});

test('skill names', () => {
  assert.ok(isKnownSkill('Stealth'));
  assert.ok(isKnownSkill('Knowledge (arcana)'));
  assert.ok(isKnownSkill('Craft (alchemy)'));
  assert.ok(!isKnownSkill('Knowledge'));
  assert.ok(!isKnownSkill('Knowledge (cooking)'));
  assert.ok(!isKnownSkill('Stealth (sneaky)'));
  assert.ok(!isKnownSkill('Juggling'));
});

test('a good build has no problems and a sheet', () => {
  const { problems, sheet } = checkBuild(build(), CLASSES);
  assert.deepEqual(problems, []);
  assert.equal(sheet.level, 2);
  assert.equal(sheet.bab, 2);
});

test('missing basics are all reported at once, before any math', () => {
  const { problems, sheet } = checkBuild({}, CLASSES);
  assert.equal(sheet, null);
  assert.ok(problems.includes('Give your character a name.'));
  assert.ok(problems.includes('Choose a race.'));
  assert.ok(problems.includes('Choose at least one class.'));
});

test('races that choose their +2 need a choice', () => {
  const human = build({ raceId: 'pf1e:crb:races/humans' });
  assert.match(checkBuild(human, CLASSES).problems[0], /choose an ability/);
  assert.deepEqual(checkBuild({ ...human, racialBonus: 'str' }, CLASSES).problems, []);
});

test('budgets: skill ranks, ranks per skill, and feats', () => {
  // Fighter 2 with Int 10: 2 ranks a level, so 4 in all.
  assert.match(checkBuild(build({ skills: { Climb: 2, Swim: 2, Ride: 1 } }), CLASSES).problems[0], /5 skill ranks spent, but only 4/);
  assert.match(checkBuild(build({ skills: { Climb: 3 } }), CLASSES).problems[0], /more than your level/);
  // Level 2 fighter: 1 feat for level 1, plus 2 bonus feats.
  assert.match(checkBuild(build({ feats: ['a', 'b', 'c', 'd'] }), CLASSES).problems[0], /4 feats chosen, but only 3/);
  assert.match(checkBuild(build({ feats: ['a', 'a'] }), CLASSES).problems[0], /only be chosen once/);
});

test('classes: levels, duplicates and gestalt', () => {
  assert.ok(checkBuild(build({ classes: [{ id: 'fighter', levels: 0 }] }), CLASSES).problems.length);
  assert.match(checkBuild(build({ classes: [{ id: 'fighter', levels: 1 }, { id: 'fighter', levels: 1 }] }), CLASSES).problems.join(), /chosen twice/);
  assert.match(checkBuild(build({ classes: [{ id: 'fighter', levels: 15 }, { id: 'wizard', levels: 6 }] }), CLASSES).problems.join(), /level 20/);
  assert.match(checkBuild(build({ classes: [{ id: 'wizard', levels: 2, track: 2 }] }), CLASSES).problems.join(), /Only gestalt/);

  const gestalt = build({ gestalt: true, classes: [{ id: 'fighter', levels: 2 }, { id: 'wizard', levels: 2, track: 2 }] });
  const { problems, sheet } = checkBuild(gestalt, CLASSES);
  assert.deepEqual(problems, []);
  assert.equal(sheet.level, 2);
  assert.equal(sheet.saves.will, 3 + 2); // wizard's good Will (3) + Wis 14 after the dwarf's +2 (+2)
  assert.match(checkBuild({ ...gestalt, classes: [gestalt.classes[0]] }, CLASSES).problems.join(), /same total level/);
});

test('gear is checked', () => {
  const bad = (item) => checkBuild(build({ items: [item] }), CLASSES).problems;
  assert.match(bad({ name: '', category: 'gear' })[0], /needs a name/);
  assert.match(bad({ name: 'Thing', category: 'boat' })[0], /unknown kind/);
  assert.match(bad({ name: 'Sword', category: 'weapon', damageDice: 'lots' })[0], /look like 1d8/);
  assert.deepEqual(bad({ name: 'Sword', category: 'weapon', damageDice: '1d8', attackAbility: 'str' }), []);
});
