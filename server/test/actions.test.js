import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeCharacter } from '../../shared/pf1e/character.js';

const cls = (id, name, bab, levels, saves = { fortitude: 'good', reflex: 'poor', will: 'poor' }) => ({
  id, name, hitDie: 'd10', bab, skillRanksPerLevel: 4, saves, classSkills: [], levels,
});
const BARBARIAN = (lv) => cls('pf1e:crb:classes/barbarian', 'Barbarian', 'full', lv);
const MONK = (lv) => cls('pf1e:crb:classes/monk', 'Monk', '3/4', lv, { fortitude: 'good', reflex: 'good', will: 'good' });
const sword = { name: 'Greatsword', category: 'weapon', damageDice: '2d6', crit: '19–20/×2', twoHanded: true, equipped: true };
const hero = (classes, extra = {}) => computeCharacter({
  raceId: 'pf1e:crb:races/humans', racialBonus: 'str', alignment: 'CN',
  abilities: { str: 16, dex: 12, con: 14, int: 10, wis: 12, cha: 10 }, classes, skills: {}, feats: [], items: [sword], ...extra,
});
// An effect the way the database hands it back after an action starts.
const effectOf = (action, more = {}) => ({ id: 1, name: action.name, source: action.from, bonuses: action.bonuses || [], ability: { key: action.key, dice: action.dice || null }, ...more });

test('a barbarian can rage, spending rounds, and raging changes the numbers', () => {
  const before = hero([BARBARIAN(5)]);
  const rage = before.actions.find((a) => a.key === 'rage');
  assert.ok(rage, 'rage is on the list');
  assert.equal(rage.daily.left, 4 + 2 + 2 * 4); // 4 + Con 2 + 2 per level after 1st
  assert.ok(rage.perRound);
  assert.deepEqual(rage.afterEnd, { condition: 'fatigued', times: 2 });
  const after = hero([BARBARIAN(5)], { effects: [effectOf(rage)] });
  assert.equal(after.abilities.str.score - before.abilities.str.score, 4);
  assert.equal(after.ac.total, before.ac.total - 2);
  assert.equal(after.saves.will, before.saves.will + 2);
  assert.deepEqual(after.actions.find((a) => a.key === 'rage').active, [1]);
  // Tireless rage at 17th: no fatigue afterward.
  assert.equal(hero([BARBARIAN(17)]).actions.find((a) => a.key === 'rage').afterEnd, undefined);
});

test('Power Attack trades attack for damage, half again with a two-handed weapon', () => {
  const feats = [{ id: 'pf1e:crb:feats/power-attack' }];
  const plain = hero([BARBARIAN(4)], { feats });
  const pa = plain.actions.find((a) => a.key === 'power-attack');
  assert.ok(pa);
  const on = hero([BARBARIAN(4)], { feats, effects: [effectOf(pa)] });
  const [a0, a1] = [plain.attacks[0], on.attacks[0]];
  assert.equal(a1.bonus, a0.bonus - 2); // BAB 4: −2 / +4, +6 two-handed
  assert.match(a1.damage, /\+12$/);
  assert.match(a0.damage, /\+6$/);
  assert.equal(on.cmb, plain.cmb - 2);
});

test('sneak attack adds its dice while it’s switched on, and charge lasts until the next turn', () => {
  const ROGUE = cls('pf1e:crb:classes/rogue', 'Rogue', '3/4', 5);
  const s = hero([ROGUE]);
  const sneak = s.actions.find((a) => a.key === 'sneak-attack');
  assert.equal(sneak.dice, '3d6');
  assert.match(hero([ROGUE], { effects: [effectOf(sneak)] }).attacks[0].damage, / \+ 3d6$/);
  const charge = s.actions.find((a) => a.key === 'charge');
  assert.ok(charge.untilTurn);
});

test('a monk’s flurry of blows is its own attack line', () => {
  const m = hero([MONK(8)], { items: [] });
  const flurry = m.attacks.find((a) => a.name === 'Flurry of blows');
  // Monk 8: flurry BAB 8, Str +4, −2: +10/+10/+5/+5.
  assert.equal(flurry.attacks, '+10/+10/+5/+5');
});

test('an inquisitor’s judgment is picked from its kinds, and resistance shows on the sheet', () => {
  const INQ = cls('pf1e:apg:classes/inquisitor', 'Inquisitor', '3/4', 6);
  const s = hero([INQ]);
  const j = s.actions.find((a) => a.key === 'judgment');
  const resist = j.options.find((o) => o.value === 'resistance-fire');
  assert.deepEqual(resist.bonuses, [{ stat: 'resist:fire', type: 'sacred', value: 6 }]);
  const on = hero([INQ], { effects: [{ id: 2, name: 'Judgment', bonuses: resist.bonuses, ability: { key: 'judgment' } }] });
  assert.match(on.defenses.resist, /fire 6/);
});
