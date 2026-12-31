import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeCharacter } from '../../shared/pf1e/character.js';
import { companionSheet } from '../../shared/pf1e/companions.js';
import { applyFixes, fixableMath, setFix } from '../../shared/pf1e/handFixes.js';

const FIGHTER = { id: 'pf1e:crb:classes/fighter', name: 'Fighter', levels: 5, hitDie: 'd10', bab: 'full', saves: { fortitude: 'good' }, classSkills: ['Climb'], skillRanksPerLevel: 2, bonusFeatLevels: [1, 2, 4] };
const human = { raceId: 'pf1e:crb:races/humans', racialBonus: 'str', abilities: { str: 16, dex: 14, con: 14, int: 10, wis: 10, cha: 10 } };
const sword = { name: 'Longsword', category: 'weapon', damageDice: '1d8', crit: '19–20/×2', equipped: true };
const sheet = (fixes = {}) => applyFixes(computeCharacter({ ...human, classes: [FIGHTER], items: [sword], skills: { Climb: 5 }, fixes }), fixes);

test('a fixed number shows the fix as its own line, and only that number changes', () => {
  const plain = sheet();
  const fixed = sheet({ 'ac.total': { by: -1, why: 'no ring' }, 'saves.will': { by: 2 } });
  assert.equal(fixed.ac.total, plain.ac.total - 1);
  assert.equal(fixed.ac.touch, plain.ac.touch);
  assert.deepEqual(fixed.math.ac.total.parts.at(-1), ['Fixed by hand: no ring', -1]);
  assert.equal(fixed.math.ac.total.total, fixed.ac.total);
  assert.deepEqual(fixed.math.ac.total.fix, { by: -1, why: 'no ring' });
  assert.equal(fixed.saves.will, plain.saves.will + 2);
  assert.deepEqual(fixed.math.saves.will.parts.at(-1), ['Fixed by hand', 2]);
  // Every number that can be fixed says how to find it.
  assert.equal(fixed.math.cmd.key, 'cmd');
  assert.equal(fixed.skills.find((k) => k.name === 'Climb').math.key, 'skill:Climb');
});

test('a fixed attack moves its iterative attacks, and a fixed damage bonus its damage', () => {
  const plain = sheet();
  const fixed = sheet({ 'attack:Longsword:attack': { by: 1 }, 'attack:Longsword:damage': { by: 2 } });
  const [a] = fixed.attacks;
  assert.equal(a.bonus, plain.attacks[0].bonus + 1);
  assert.equal(a.attacks, plain.attacks[0].attacks.replace(/[+-]\d+/g, (n) => `+${Number(n) + 1}`));
  assert.equal(a.damage, `1d8+${plain.attacks[0].math.damage.total + 2}`);
});

test('a fixed ability score changes everything worked out from it', () => {
  const plain = sheet();
  const fixed = sheet({ 'ability:str': { by: 2, why: 'belt' } });
  assert.equal(fixed.abilities.str.score, plain.abilities.str.score + 2);
  assert.equal(fixed.abilities.str.mod, plain.abilities.str.mod + 1);
  assert.equal(fixed.attacks[0].bonus, plain.attacks[0].bonus + 1);
  assert.equal(fixed.cmb, plain.cmb + 1);
  assert.deepEqual(Object.fromEntries(fixed.abilities.str.math.parts)['Fixed by hand: belt'], 2);
  assert.deepEqual(fixed.abilities.str.math.fix, { by: 2, why: 'belt' });
});

test('setFix saves the difference from the app’s own number, and the app’s own number takes it away', () => {
  const s = sheet({ 'ac.total': { by: -1 } });
  const math = fixableMath(s, 'ac.total');
  assert.equal(math.total, s.ac.total);
  const worked = s.ac.total + 1;
  assert.deepEqual(setFix({ 'ac.total': { by: -1 } }, math, worked + 3, '  shield spell  ').fixes, { 'ac.total': { by: 3, why: 'shield spell' } });
  assert.deepEqual(setFix({ 'ac.total': { by: -1 }, cmd: { by: 1 } }, math, worked).fixes, { cmd: { by: 1 } });
  assert.match(setFix({}, math, 'lots').problem, /whole number/);
  assert.equal(fixableMath(s, 'nothing'), null);
});

test('daily uses and companion numbers can be fixed too', () => {
  const BARBARIAN = { id: 'pf1e:crb:classes/barbarian', name: 'Barbarian', levels: 3, hitDie: 'd12', bab: 'full', saves: { fortitude: 'good' }, classSkills: [], skillRanksPerLevel: 4 };
  const base = computeCharacter({ ...human, classes: [BARBARIAN] });
  const rage = base.daily.find((d) => d.name === 'Rage');
  const fixed = applyFixes(computeCharacter({ ...human, classes: [BARBARIAN] }), { [`daily:${rage.key}`]: { by: 2 } });
  assert.equal(fixed.daily.find((d) => d.key === rage.key).max, rage.max + 2);

  const druid = [{ id: 'pf1e:crb:classes/druid', name: 'Druid', levels: 4 }];
  const wolf = companionSheet({ kind: 'animal', base: 'wolf', name: 'Fang' }, { classes: druid });
  const fixedWolf = companionSheet({ kind: 'animal', base: 'wolf', name: 'Fang', fixes: { 'ac.total': { by: 1 }, 'ability:str': { by: 2 } } }, { classes: druid });
  assert.equal(fixedWolf.ac.total, wolf.ac.total + 1);
  assert.equal(fixedWolf.abilities.str, wolf.abilities.str + 2);
  assert.equal(fixedWolf.attacks[0].bonus, wolf.attacks[0].bonus + 1);
  assert.equal(fixedWolf.math.ac.total.key, 'ac.total');
  assert.match(fixedWolf.attacks[0].text, new RegExp(`\\+${fixedWolf.attacks[0].bonus}`));
});

test('swim speeds, damage reduction and resistances can be fixed, and their text changes with them', () => {
  const undine = { raceId: 'pf1e:arg:races/undines', abilities: { str: 14, dex: 14, con: 14, int: 10, wis: 10, cha: 10 }, classes: [FIGHTER],
    effects: [{ name: 'Stoneskin', bonuses: [{ stat: 'dr', type: 'adamantine', value: 10 }] }] };
  const fixes = { 'speed:swim': { by: 10 }, 'dr:adamantine': { by: -5, why: 'ran out' }, 'resist:cold': { by: 5 } };
  const s = applyFixes(computeCharacter({ ...undine, fixes }), fixes);
  assert.ok(s.otherSpeeds.includes('swim 40 ft.'), s.otherSpeeds.join());
  assert.equal(s.defenses.dr, '5/adamantine');
  assert.equal(s.defenses.resist, 'cold 10');
  assert.deepEqual(s.math.dr.adamantine.parts.at(-1), ['Fixed by hand: ran out', -5]);
});
