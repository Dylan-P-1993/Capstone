import { test } from 'node:test';
import assert from 'node:assert/strict';
import { featChoice } from '../../shared/pf1e/feats.js';
import { checkBuild } from '../../shared/pf1e/build.js';
import { computeCharacter } from '../../shared/pf1e/character.js';

const ADEPT = 'pf1e:oa:feats/psychic-adept';
const DISCIPLE = 'pf1e:oa:feats/psychic-disciple';
const FIGHTER = { id: 'fighter', name: 'Fighter', levels: 3, hitDie: 'd10', bab: 'full', saves: { fortitude: 'good' }, classSkills: [], skillRanksPerLevel: 2, bonusFeatLevels: [1, 2] };
const human = { name: 'Ida', raceId: 'pf1e:crb:races/humans', racialBonus: 'int', abilities: { str: 12, dex: 12, con: 12, int: 14, wis: 10, cha: 10 }, classes: [{ id: 'fighter', levels: 3 }], skills: {}, items: [] };

test('Psychic Adept and Psychic Disciple ask for a spell', () => {
  assert.equal(featChoice(ADEPT), 'spell');
  assert.equal(featChoice(DISCIPLE), 'spell');
});

test('each copy of Psychic Adept needs a different knack', () => {
  const problems = (feats) => checkBuild({ ...human, feats }, { fighter: FIGHTER }).problems;
  assert.deepEqual(problems([{ id: ADEPT, choice: 'Detect Psychic Significance' }, { id: ADEPT, choice: 'Telekinetic Projectile' }]), []);
  assert.match(problems([{ id: ADEPT, choice: 'Telekinetic Projectile' }, { id: ADEPT, choice: 'Telekinetic Projectile' }]).join(' '), /once per choice/);
  assert.match(problems([{ id: ADEPT, choice: '' }]).join(' '), /Psychic Adept: choose a spell/);
});

test('the spell picked gets boxes on the sheet: 3 a day for Adept, 2 for Disciple, DC from Intelligence', () => {
  const sheet = computeCharacter({ ...human, classes: [FIGHTER], feats: [{ id: ADEPT, choice: 'Telekinetic Projectile' }, { id: DISCIPLE, choice: 'Mindlink' }] });
  const adept = sheet.daily.find((d) => d.name === 'Telekinetic Projectile');
  const disciple = sheet.daily.find((d) => d.name === 'Mindlink');
  assert.equal(adept.max, 3);
  assert.equal(disciple.max, 2);
  // Int 16 (+3): 10 + 3 and 11 + 3, at caster level 3.
  assert.equal(adept.from, 'Psychic Adept, DC 13, caster level 3');
  assert.equal(disciple.from, 'Psychic Disciple, DC 14, caster level 3');
});
