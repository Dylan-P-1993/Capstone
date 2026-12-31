import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeCharacter } from '../../shared/pf1e/character.js';
import { checkBuild } from '../../shared/pf1e/build.js';
import { cleanCustomTraits, describeTrait } from '../../shared/pf1e/customTraits.js';

const SHAMAN = { id: 'pf1e:acg:classes/shaman', name: 'Shaman', levels: 6, hitDie: 'd8', bab: '3/4', saves: { will: 'good' }, classSkills: ['Heal'], skillRanksPerLevel: 4 };
const ember = (extra = {}) => ({
  raceId: 'pf1e:crb:races/humans', racialBonus: 'wis', abilities: { str: 10, dex: 14, con: 14, int: 12, wis: 15, cha: 10 },
  classes: [SHAMAN], skills: { Perception: 6, Intimidate: 4 }, feats: [], items: [], choices: { levelBoosts: ['base'] }, ...extra,
});
const brock = { name: 'Brock’s boon', note: 'From the session 3 ritual', bonuses: [{ stat: 'will', type: 'untyped', value: 2 }], classSkills: ['Perception', 'Intimidate'], bonusFeats: 3 };

test('custom traits are checked before they’re saved', () => {
  assert.deepEqual(cleanCustomTraits([brock]).traits, [brock]);
  assert.match(cleanCustomTraits([{ ...brock, name: ' ' }]).problem, /name/);
  assert.match(cleanCustomTraits([{ ...brock, classSkills: ['Juggling'] }]).problem, /skills/);
  assert.match(cleanCustomTraits([{ ...brock, bonusFeats: 9 }]).problem, /0 to 5/);
  assert.match(cleanCustomTraits([{ ...brock, bonuses: [{ stat: 'will', type: 'untyped', value: 0 }] }]).problem, /not 0/);
  assert.equal(describeTrait(brock), '+2 Will, Perception and Intimidate as class skills, 3 bonus feats');
});

test('a custom trait’s bonuses, class skills and bonus feats count on the sheet, with its name in the math', () => {
  const without = computeCharacter(ember());
  const s = computeCharacter(ember({ customTraits: [brock] }));
  assert.equal(s.saves.will - without.saves.will, 2);
  assert.ok(s.math.saves.will.parts.some(([label, v]) => /Brock/.test(label) && v === 2), JSON.stringify(s.math.saves.will.parts));
  const skill = (sheet, name) => sheet.skills.find((k) => k.name === name).total;
  assert.equal(skill(s, 'Perception') - skill(without, 'Perception'), 3, 'class skill with ranks');
  assert.equal(skill(s, 'Intimidate') - skill(without, 'Intimidate'), 3);
  assert.equal(s.featSlots.available - without.featSlots.available, 3);
  assert.deepEqual(s.math.featSlots.parts.at(-1), ['Brock’s boon (custom trait)', 3]);
  assert.deepEqual(s.customTraits, [brock]);
});

test('a build with bonus feats from custom traits isn’t refused for having too many feats', () => {
  const feats = ['pf1e:crb:feats/toughness', 'pf1e:crb:feats/iron-will', 'pf1e:crb:feats/alertness', 'pf1e:crb:feats/dodge', 'pf1e:crb:feats/endurance', 'pf1e:crb:feats/improved-initiative'];
  const build = { name: 'Ember', ...ember(), classes: [{ id: SHAMAN.id, levels: 6 }], feats };
  const byId = { [SHAMAN.id]: SHAMAN };
  assert.match(checkBuild(build, byId).problems.join(' '), /6 feats chosen, but only 4/);
  assert.deepEqual(checkBuild({ ...build, customTraits: [brock] }, byId).problems.filter((p) => /feats chosen/.test(p)), []);
});

test('maximum hit points gives the full die every level', () => {
  const avg = computeCharacter(ember());
  const max = computeCharacter(ember({ choices: { levelBoosts: ['base'], hpMethod: 'max' } }));
  assert.equal(avg.hp.max, 8 + 5 * 5 + 2 * 6);
  assert.equal(max.hp.max, 8 * 6 + 2 * 6);
  assert.match(max.math.hp.parts[0][0], /in full every level/);
});

test('natural attacks next to a weapon show a second line for attacking without weapons', () => {
  const changeling = (items) => computeCharacter(ember({ raceId: 'pf1e:arg:races/changelings', racialBonus: null, abilities: { str: 12, dex: 14, con: 14, int: 12, wis: 15, cha: 10 }, items }));
  const spear = { name: 'Longspear', category: 'weapon', damageDice: '1d8', crit: '×3', twoHanded: true, equipped: true };
  const armed = changeling([spear]).attacks.filter((a) => /Claw/.test(a.name));
  assert.deepEqual(armed.map((a) => `${a.name} ${a.attacks} ${a.damage}`), ['2 × Claw (secondary) +0 1d4', '2 × Claw (without weapons) +5 1d4+1']);
  assert.match(armed[1].note, /only with natural attacks/);
  const bare = changeling([]).attacks.filter((a) => /Claw/.test(a.name));
  assert.deepEqual(bare.map((a) => `${a.name} ${a.attacks}`), ['2 × Claw +5'], 'one line when no weapon is held');
});
