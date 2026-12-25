import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aspect, focusLevel } from '../../shared/pf1e/animalFocus.js';
import { computeCharacter } from '../../shared/pf1e/character.js';
import { companionSheet } from '../../shared/pf1e/companions.js';

const HUNTER = (levels) => ({ id: 'pf1e:acg:classes/hunter', name: 'Hunter', hitDie: 'd8', bab: '3/4', skillRanksPerLevel: 6,
  saves: { fortitude: 'good', reflex: 'good', will: 'poor' }, classSkills: [], levels });
const hunter = (levels, effects = []) => computeCharacter({
  raceId: 'pf1e:crb:races/humans', racialBonus: 'wis', alignment: 'N', abilities: { str: 12, dex: 14, con: 12, int: 10, wis: 16, cha: 10 },
  classes: [HUNTER(levels)], skills: {}, feats: [], items: [], effects,
});

test('each aspect grows at 8th and 15th level', () => {
  assert.deepEqual(aspect('bear', 3).bonuses, [{ stat: 'con', type: 'enhancement', value: 2 }]);
  assert.deepEqual(aspect('falcon', 8).bonuses, [{ stat: 'skill:Perception', type: 'competence', value: 6 }]);
  assert.deepEqual(aspect('stag', 15).bonuses, [{ stat: 'speed', type: 'enhancement', value: 20 }]);
  assert.deepEqual(aspect('bat', 15).senses, ['darkvision 90 ft.', 'blindsense 10 ft.']);
  assert.match(aspect('mouse', 12).situational[0][1], /^Improved evasion/);
});

test('a hunter starts an aspect from the actions; from 8th level two at once', () => {
  const low = hunter(5).actions.find((a) => a.key === 'animal-focus');
  assert.equal(low.options.length, 12);
  assert.equal(low.most, undefined);
  const high = hunter(8).actions.find((a) => a.key === 'animal-focus');
  assert.equal(high.most, 2);
  const bull = high.options.find((o) => o.value === 'bull');
  const strong = hunter(8, [{ id: 1, name: 'Animal focus: Bull', bonuses: bull.bonuses, ability: { key: 'animal-focus', grants: bull.grants } }]);
  assert.equal(strong.abilities.str.score, hunter(8).abilities.str.score + 4);
  const wolf = high.options.find((o) => o.value === 'wolf');
  const nose = hunter(8, [{ id: 2, name: 'Animal focus: Wolf', bonuses: [], ability: { key: 'animal-focus', grants: wolf.grants } }]);
  assert.deepEqual(nose.senses, ['scent 20 ft.']);
});

test('the companion keeps its aspect, two from the hunter\'s 8th level', () => {
  const master = { name: 'Ash', classes: [HUNTER(8)], bab: 6, hpMax: 50, baseSaves: { fortitude: 6, reflex: 6, will: 2 } };
  assert.equal(focusLevel(master.classes), 8);
  const plain = companionSheet({ kind: 'animal', name: 'Fang', base: 'wolf' }, master);
  assert.deepEqual(plain.focus, { picked: [], most: 2 });
  assert.ok(plain.warnings.some((w) => /animal focus/.test(w)));
  const fang = companionSheet({ kind: 'animal', name: 'Fang', base: 'wolf', focus: ['bear', 'falcon'] }, master);
  assert.equal(fang.abilities.con, plain.abilities.con + 4);
  const perception = (sheet) => sheet.skills.find((s) => s.name === 'Perception').total;
  assert.equal(perception(fang) - perception(plain), 6);
  const noHunter = companionSheet({ kind: 'animal', name: 'Rex', base: 'wolf', focus: ['bear'] }, { ...master, classes: [{ ...HUNTER(8), id: 'pf1e:crb:classes/druid' }] });
  assert.equal(noHunter.focus.most, 0);
  assert.equal(noHunter.abilities.con, plain.abilities.con);
});
