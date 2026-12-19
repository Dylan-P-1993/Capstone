import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeCharacter } from '../../shared/pf1e/character.js';
import { checkBuild } from '../../shared/pf1e/build.js';
import { alternatesFor, raceOptionProblems } from '../../shared/pf1e/racialTraits.js';

const TIEFLING = 'pf1e:arg:races/tieflings';
const sheet = (raceId, choices, extra = {}) => computeCharacter({
  raceId, abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
  classes: [], skills: {}, feats: [], items: [], choices, ...extra,
});

test('every race with alternate traits lists them from the Advanced Race Guide', () => {
  const traits = alternatesFor(TIEFLING);
  assert.equal(traits.length, 7);
  assert.equal(traits.find((t) => t.slug === 'scaled-skin').id, `${TIEFLING}/alternate-racial-traits/scaled-skin`);
  assert.match(alternatesFor('pf1e:crb:races/humans')[0].id, /^pf1e:arg:races\/humans\/alternate-racial-rules\//);
});

test('a tiefling heritage changes ability scores and skills', () => {
  const s = sheet(TIEFLING, { heritage: 'pitborn' });
  assert.equal(s.race, 'Tiefling (Pitborn)');
  assert.deepEqual([s.abilities.str.score, s.abilities.dex.score, s.abilities.int.score, s.abilities.cha.score], [12, 10, 8, 12]);
  assert.equal(s.skills.find((k) => k.name === 'Perception').total, 2);
  assert.equal(s.skills.find((k) => k.name === 'Bluff').total, 1);
  assert.equal(s.racialTraits[0].name, 'Pitborn heritage');
});

test('scaled skin swaps fiendish resistance for natural armor and one resistance', () => {
  const plain = sheet(TIEFLING, {});
  const scaled = sheet(TIEFLING, { altTraits: ['scaled-skin'] });
  assert.equal(scaled.ac.total, plain.ac.total + 1);
  assert.match(scaled.defenses.resist, /^cold, electricity or fire 5/);
});

test('two traits that replace the same trait clash', () => {
  assert.deepEqual(raceOptionProblems(TIEFLING, { altTraits: ['beguiling-liar', 'vestigial-wings'] }), ['Vestigial Wings and Beguiling Liar both replace skilled. Pick one.']);
  assert.deepEqual(raceOptionProblems(TIEFLING, { altTraits: ['scaled-skin', 'soul-seer'] }), []);
  assert.equal(raceOptionProblems(TIEFLING, { heritage: 'nope' }).length, 1);
});

test('dual talent gives two +2s but no bonus feat or extra skill ranks', () => {
  const s = sheet('pf1e:crb:races/humans', { altTraits: ['dual-talent'], racialBonus2: 'wis' }, { racialBonus: 'str' });
  assert.deepEqual([s.abilities.str.score, s.abilities.wis.score], [12, 12]);
  assert.equal(s.featSlots.available, 0);
});

test('fleet of foot gives a halfling 30 feet of speed', () => {
  assert.equal(sheet('pf1e:crb:races/halflings', {}).speed, 20);
  assert.equal(sheet('pf1e:crb:races/halflings', { altTraits: ['fleet-of-foot'] }).speed, 30);
});

test('a trait that replaces Obsessive takes away its skill pick', () => {
  const build = {
    name: 'Tinker', raceId: 'pf1e:crb:races/gnomes', abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
    classes: [{ id: 'x', levels: 1 }], choices: { raceSkills: ['Craft (traps)'], altTraits: ['academician'] },
  };
  const { problems } = checkBuild(build, { x: { name: 'X', progression: [] } });
  assert.ok(problems.includes('Gnome doesn’t get that many skill picks.'));
});
