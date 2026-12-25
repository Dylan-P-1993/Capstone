import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeCharacter } from '../../shared/pf1e/character.js';
import { readFeature } from '../../shared/pf1e/featureEffects.js';
import { ragePowerEffects } from '../../shared/pf1e/ragePowers.js';

// Rage powers the way the server sends them: each one's text read into formulas.
const POWERS = {
  'Animal Fury': 'While raging, the barbarian gains a bite attack. If used as part of a full attack action, the bite attack is made at the barbarian\'s full base attack bonus –5. If the bite hits, it deals 1d4 points of damage (assuming the barbarian is Medium; 1d3 points of damage if Small) plus half the barbarian\'s Strength modifier.',
  Superstition: 'The barbarian gains a +2 morale bonus on saving throws made to resist spells, supernatural abilities, and spell-like abilities. This bonus increases by +1 for every 4 levels the barbarian has attained.',
  'Low-Light Vision': 'The barbarian\'s senses sharpen and she gains low-light vision while raging.',
  'Powerful Blow': 'The barbarian gains a +1 bonus on a single damage roll. This bonus increases by +1 for every 4 levels the barbarian has attained. This power is used as a swift action before the roll to hit is made. This power can only be used once per rage.',
  'Guarded Stance': 'The barbarian gains a +1 dodge bonus to her Armor Class against melee attacks for a number of rounds equal to the barbarian\'s current Constitution modifier (minimum 1). This bonus increases by +1 for every 6 levels the barbarian has attained. Activating this ability is a move action that does not provoke an attack of opportunity.',
  'Raging Climber': 'When raging, the barbarian adds her level as an enhancement bonus on all Climb skill checks.',
};
const option = (name) => ({ id: `rp/${name}`, name, features: [{ name, level: 1, fx: readFeature(POWERS[name], name) }] });
const BARBARIAN = (lv, picks) => ({
  id: 'pf1e:crb:classes/barbarian', name: 'Barbarian', hitDie: 'd12', bab: 'full', skillRanksPerLevel: 4,
  saves: { fortitude: 'good', reflex: 'poor', will: 'poor' }, classSkills: [], levels: lv,
  optionGroups: [{ key: 'ragePower', label: 'Rage powers', path: false, slots: [2, 4, 6, 8].map((level) => ({ level })), options: Object.keys(POWERS).map(option) }],
  picks,
});
const sheet = (lv, picks, effects = []) => computeCharacter({
  raceId: 'pf1e:crb:races/humans', racialBonus: 'str', alignment: 'CN', abilities: { str: 16, dex: 12, con: 14, int: 10, wis: 12, cha: 10 },
  classes: [BARBARIAN(lv, picks)], skills: {}, feats: [], items: [], effects,
  choices: { classOptions: { 'pf1e:crb:classes/barbarian': { ragePower: picks.map((n) => `rp/${n}`) } } },
});
// The rage effect the way the server stores it after the Start button.
const raging = (rage, more = {}) => ({ id: 9, name: 'Rage', bonuses: rage.bonuses, ability: { key: 'rage', grants: rage.grants, ...more } });

test('rage powers that are always on go into the rage: a bite, a sense and a save bonus worked into rolls', () => {
  const calm = sheet(8, ['Animal Fury', 'Superstition', 'Low-Light Vision']);
  const rage = calm.actions.find((a) => a.key === 'rage');
  assert.deepEqual(rage.powers, ['Animal Fury', 'Superstition', 'Low-Light Vision']);
  assert.ok(!calm.attacks.some((a) => a.name === 'bite'), 'no bite until raging');
  const mad = sheet(8, ['Animal Fury', 'Superstition', 'Low-Light Vision'], [raging(rage)]);
  const bite = mad.attacks.find((a) => a.name === 'bite');
  // BAB 8, Str 22 (+6) raging: a lone bite adds 1½ × Str.
  assert.equal(bite.bonus, 8 + 6);
  assert.equal(bite.damage, '1d4+9');
  assert.deepEqual(mad.senses, ['low-light vision']);
  const note = mad.situational.find((n) => n.source === 'Superstition');
  assert.match(note.text, /\+4 on saves against spells/);
  assert.equal(note.rolls.find((r) => r.label.startsWith('Will')).total, mad.saves.will + 4);
});

test('once-per-rage powers and timed ones only start while raging, and once per rage means once', () => {
  const calm = sheet(8, ['Powerful Blow', 'Guarded Stance']);
  const blow = calm.actions.find((a) => a.key === 'rp-powerful-blow');
  assert.equal(blow.waiting, true);
  assert.equal(blow.instant, true);
  const rage = calm.actions.find((a) => a.key === 'rage');
  const mad = sheet(8, ['Powerful Blow', 'Guarded Stance'], [raging(rage)]);
  assert.equal(mad.actions.find((a) => a.key === 'rp-powerful-blow').waiting, false);
  const spent = sheet(8, ['Powerful Blow', 'Guarded Stance'], [raging(rage, { spent: ['rp-powerful-blow'] })]);
  assert.equal(spent.actions.find((a) => a.key === 'rp-powerful-blow').spent, true);
  // Guarded stance: +2 dodge against melee for rounds equal to the current Con modifier (Con 18 while raging: +4).
  const guard = mad.actions.find((a) => a.key === 'rp-guarded-stance');
  assert.equal(guard.rounds, 4);
  assert.match(guard.note, /\+2 dodge to AC against melee attacks/);
});

test('raging climber adds the barbarian level to Climb while raging', () => {
  const e = ragePowerEffects([{ name: 'Raging Climber', text: 'When raging, the barbarian adds her level as an enhancement bonus on all Climb skill checks.' }], { lv: 7, m: { con: 2 }, land: 40, needs: 'rage' });
  assert.deepEqual(e.bonuses, [{ stat: 'skill:Climb', type: 'enhancement', value: 7 }]);
});

test('unchained stances are one-at-a-time actions with their own bonuses', () => {
  const e = ragePowerEffects([
    { name: 'Powerful Stance', text: 'The barbarian can focus her ferocity. She gains a +3 bonus on melee damage rolls and thrown weapon damage rolls. This is a stance rage power.' },
    { name: 'Moment of Clarity', text: 'The barbarian does not gain any benefits or take any of the penalties from rage for 1 round. This power can only be used once per rage.' },
  ], { lv: 8, m: { con: 2 }, land: 30, needs: 'rage' });
  const stance = e.actions.find((a) => a.key === 'rp-powerful-stance');
  assert.equal(stance.stance, true);
  assert.deepEqual(stance.bonuses, [{ stat: 'damage:melee', type: 'competence', value: 3 }]);
  const clarity = e.actions.find((a) => a.key === 'rp-moment-of-clarity');
  assert.equal(clarity.undoRage, true);
  assert.equal(clarity.rounds, 1);
});
