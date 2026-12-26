import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeCharacter } from '../../shared/pf1e/character.js';
import { kiActions, kiOptionActions, kiStrike } from '../../shared/pf1e/ki.js';
import { inspirationAction } from '../../shared/pf1e/inspiration.js';
import { gatherOptions } from '../../shared/pf1e/kineticist.js';

const MONK_ID = 'pf1e:crb:classes/monk';
const MONK = (levels) => ({ id: MONK_ID, name: 'Monk', hitDie: 'd8', bab: '3/4', skillRanksPerLevel: 4, saves: { fortitude: 'good', reflex: 'good', will: 'good' }, classSkills: [], levels });
const monk = (levels, extra = {}) => computeCharacter({
  raceId: 'pf1e:crb:races/humans', racialBonus: 'str', alignment: 'LN',
  abilities: { str: 16, dex: 14, con: 12, int: 10, wis: 14, cha: 10 }, classes: [MONK(levels)], skills: {}, feats: [], items: [], ...extra,
});

test('a monk spends ki on an extra flurry attack, speed, dodge and wholeness of body', () => {
  const s = monk(8);
  const keys = s.actions.filter((a) => a.daily?.unit === 'points').map((a) => a.key);
  assert.deepEqual(keys, ['ki-extra-attack', 'ki-speed', 'ki-dodge', 'ki-high-jump', 'ki-wholeness-of-body']);
  const whole = s.actions.find((a) => a.key === 'ki-wholeness-of-body');
  assert.equal(whole.cost, 2);
  assert.equal(whole.heal, 8);
  // Monk 8 with Wis 14: 4 + 2 ki points.
  assert.equal(whole.daily.left, 6);
  // The extra attack goes onto the flurry while it's on.
  const extra = s.actions.find((a) => a.key === 'ki-extra-attack');
  const on = monk(8, { effects: [{ id: 1, name: extra.name, bonuses: extra.bonuses, ability: { key: extra.key } }] });
  assert.equal(on.attacks.find((a) => a.name === 'Flurry of blows').attacks, '+10/+10/+10/+5/+5');
  assert.equal(on.attacks.find((a) => a.name === 'Unarmed strike').attacks, s.attacks.find((a) => a.name === 'Unarmed strike').attacks, 'only the flurry');
});

test('ki strike works while a ki point is left', () => {
  assert.deepEqual(kiStrike(10), ['magic', 'cold iron and silver', 'lawful']);
  assert.equal(kiStrike(3), null);
  assert.match(monk(7).attacks.find((a) => a.name === 'Unarmed strike').note, /counts as magic, cold iron and silver/);
  const pool = monk(7).daily.find((d) => d.name === 'Ki Pool');
  const spent = monk(7, { dailyUsed: { [pool.key]: pool.max } });
  assert.match(spent.attacks.find((a) => a.name === 'Unarmed strike').note, /needs at least 1 ki point/);
});

test('a ninja\'s ki gives an extra attack on any full attack, and haste does too', () => {
  const [extra, speed, stealth] = kiActions({ id: 'pf1e:uc:classes/ninja', name: 'Ninja', levels: 4 });
  assert.deepEqual(extra.bonuses, [{ stat: 'extra-attack', type: 'ki', value: 1 }]);
  assert.deepEqual(speed.bonuses, [{ stat: 'speed', type: 'untyped', value: 20 }]);
  assert.deepEqual(stealth.bonuses, [{ stat: 'skill:Stealth', type: 'insight', value: 4 }]);
  const sword = { name: 'Longsword', category: 'weapon', damageDice: '1d8', crit: '19–20/×2', equipped: true };
  const hasted = monk(1, { items: [sword], effects: [{ id: 1, name: 'Haste', bonuses: [{ stat: 'extra-attack', type: 'haste', value: 1 }] }] });
  // A monk isn't proficient with a longsword: +4 Str −4; haste adds one more attack at the best bonus.
  assert.equal(hasted.attacks.find((a) => a.name === 'Longsword').attacks, '+0/+0');
  assert.match(hasted.attacks.find((a) => a.name === 'Longsword').note, /1 more at the best bonus/);
});

test('ki powers and ninja tricks that spend ki are actions, with what they give for a while', () => {
  const unchained = { id: 'pf1e:pu:classes/monk-unchained', name: 'Monk (Unchained)', levels: 12 };
  const got = kiOptionActions(unchained, [
    { name: 'Wholeness of Body', text: 'A monk with this ki power can heal his own wounds as a standard action. By spending 2 points from his ki pool, he can heal an amount of damage equal to 1d8 + his monk level.' },
    { name: 'Furious Defense', text: 'By spending 1 point from his ki pool as an immediate action, a monk with this ki power can grant himself a +4 dodge bonus to AC until the end of his next turn.' },
    { name: 'Sudden Speed', text: 'A monk with this ki power can spend 1 point from his ki pool as a swift action to grant himself a sudden burst of speed. This increases the monk\'s base land speed by 30 feet for 1 minute.' },
    { name: 'Abundant Step', text: 'Using this ability is a move action that consumes 2 points from his ki pool.' },
    { name: 'Ki Range', text: 'The monk\'s ki attacks reach farther.' },
  ]);
  assert.deepEqual(got.map((a) => a.key), ['ki-wholeness-of-body', 'ki-furious-defense', 'ki-sudden-speed', 'ki-abundant-step']);
  assert.equal(got[0].heal, '1d8+12');
  assert.equal(got[1].untilTurn, true);
  assert.deepEqual(got[1].bonuses, [{ stat: 'ac', type: 'dodge', value: 4 }]);
  assert.equal(got[2].rounds, 10);
  assert.deepEqual(got[2].bonuses, [{ stat: 'speed', type: 'untyped', value: 30 }]);
  assert.equal(got[3].cost, 2);
  assert.equal(got[3].instant, true);
  // The unchained monk's own ki pool only gives the extra flurry attack.
  assert.deepEqual(kiActions(unchained).map((a) => a.key), ['ki-extra-attack']);
});

test('inspiration costs nothing on trained Knowledge, one use on other checks and two on attacks and saves', () => {
  const inv = { id: 'pf1e:acg:classes/investigator', name: 'Investigator', levels: 9 };
  const a = inspirationAction(inv, []);
  assert.deepEqual(a.options.map((o) => [o.value, o.cost, o.roll]), [['free', 0, '1d6'], ['check', 1, '1d6'], ['attack', 2, '1d6'], ['save', 2, '1d6']]);
  const better = inspirationAction(inv, [{ name: 'Amazing Inspiration', text: '' }, { name: 'Combat Inspiration', text: 'he expends one use of inspiration instead of two.' },
    { name: 'Tenacious Inspiration', text: '' }, { name: 'Effortless Aid', text: 'Benefit : The investigator can use an aid another action as a move action. An investigator can expend one use of inspiration to instead perform an aid another action as a swift action.' }]);
  assert.equal(better.options.find((o) => o.value === 'attack').cost, 1);
  assert.equal(better.options[0].roll, '1d8');
  assert.equal(better.options[0].best, 2);
  const aid = better.options.find((o) => o.value === 'effortless-aid');
  assert.equal(aid.roll, null);
  assert.match(aid.note, /^An investigator can expend one use of inspiration/);
  // True inspiration: every check is free, with 2 dice.
  assert.deepEqual(inspirationAction({ ...inv, levels: 20 }, []).options.map((o) => [o.value, o.cost, o.roll]), [['check', 0, '2d6'], ['attack', 2, '2d6'], ['save', 2, '2d6']]);
});

test('gathering power takes burn off a blast, more with supercharge', () => {
  assert.deepEqual(gatherOptions(5).map((g) => g.less), [0, 1, 2, 3]);
  assert.deepEqual(gatherOptions(11).map((g) => g.less), [0, 2, 3, 4]);
});
