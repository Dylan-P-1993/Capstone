import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkBuild, classFromEntry } from '../../shared/pf1e/build.js';
import { EXTRA_MYTHIC_POWER, mythicSheet, pathAbilityTier, surgeDie } from '../../shared/pf1e/mythic.js';

const FIGHTER = classFromEntry({
  id: 'fighter',
  name: 'Fighter',
  data: { hitDie: 'd10', skillRanksPerLevel: 2, progression: { babProgression: 'full', saves: { fortitude: 'good' } } },
});

const CH = 'pf1e:ma:rules/mythic-heroes/champion/champion-features';
const FLEET_CHARGE = `${CH}/champions-strike/fleet-charge`;
const ALWAYS_ARMED = `${CH}/1st-tier-champion-path-abilities/always-armed`;
const DESTROYER = `${CH}/3rd-tier-champion-path-abilities/destroyer`;

// A level 5 dwarf fighter with tiers gained at levels 2, 3 and 5.
const build = (mythic) => ({
  name: 'Kestrel',
  raceId: 'pf1e:crb:races/dwarves',
  abilities: { str: 15, dex: 12, con: 14, int: 10, wis: 12, cha: 8 },
  classes: [{ id: 'fighter', levels: 5 }],
  skills: {},
  feats: [],
  items: [],
  choices: {
    mythic: mythic === null ? null : {
      path: 'champion', tierLevels: [2, 3, 5], feature: FLEET_CHARGE,
      abilities: [ALWAYS_ARMED, EXTRA_MYTHIC_POWER, DESTROYER], boosts: ['str'], ...mythic,
    },
  },
});
const check = (mythic) => checkBuild(build(mythic), { fighter: FIGHTER });

test('a finished mythic build has no problems', () => {
  assert.deepEqual(check({}).problems, []);
});

test('mythic tiers add path HP, initiative, feat slots and the ability boost', () => {
  const plain = check(null).sheet;
  const mythic = check({}).sheet;
  assert.equal(mythic.hp.max - plain.hp.max, 15, 'Champions get 5 HP per tier');
  assert.equal(mythic.initiative - plain.initiative, 3, 'Amazing Initiative adds the tier from 2nd tier');
  assert.equal(mythic.featSlots.available - plain.featSlots.available, 2, 'mythic feats at tiers 1 and 3');
  assert.equal(mythic.abilities.str.score - plain.abilities.str.score, 2, '+2 Strength from the 2nd-tier boost');
});

test('mythic power is 3 plus double the tier, plus 2 for each Extra Mythic Power', () => {
  const m = check({}).sheet.mythic;
  assert.equal(m.tier, 3);
  assert.equal(m.powerMax, 3 + 6 + 2);
  assert.equal(m.powerUsed, 0);
});

test('Hard to Kill: death comes at negative double the Con score', () => {
  // Dwarves get +2 Con, so 14 becomes 16.
  assert.equal(check({}).sheet.mythic.deadAt, -32);
});

test('the surge die grows at 4th, 7th and 10th tier', () => {
  assert.deepEqual([1, 3, 4, 6, 7, 9, 10].map(surgeDie), ['1d6', '1d6', '1d8', '1d8', '1d10', '1d10', '1d12']);
});

test('base abilities and the capstone arrive at their tiers', () => {
  const at = (tier) => mythicSheet({ path: 'champion', tierLevels: Array.from({ length: tier }, (_, i) => i + 1) }, { conScore: 10 });
  assert.deepEqual(at(1).base.map((b) => b.name), ['Hard to Kill', 'Mythic Power', 'Surge']);
  assert.ok(at(2).base.some((b) => b.name === 'Amazing Initiative'));
  assert.equal(at(9).capstone, null);
  assert.equal(at(10).capstone.name, 'Legendary Champion');
});

test('path abilities need the right tier and the right path', () => {
  assert.equal(pathAbilityTier(DESTROYER, 'champion'), 3);
  assert.equal(pathAbilityTier(EXTRA_MYTHIC_POWER, 'archmage'), 1, 'universal abilities work for every path');
  assert.equal(pathAbilityTier(ALWAYS_ARMED, 'archmage'), null, 'another path’s ability');
  assert.match(check({ abilities: [DESTROYER, ALWAYS_ARMED, EXTRA_MYTHIC_POWER] }).problems.join(' '), /tier 1 needs tier 3/);
});

test('only Extra Mythic Power can be picked more than once', () => {
  assert.deepEqual(check({ abilities: [EXTRA_MYTHIC_POWER, EXTRA_MYTHIC_POWER, EXTRA_MYTHIC_POWER] }).problems, []);
  assert.match(check({ abilities: [ALWAYS_ARMED, ALWAYS_ARMED, DESTROYER] }).problems.join(' '), /only be picked once/);
});

test('tiers must be at levels the character has, and several can come at one level', () => {
  assert.match(check({ tierLevels: [2, 3, 9] }).problems.join(' '), /hasn’t reached/);
  assert.ok(!check({ tierLevels: [5, 5, 5] }).problems.some((p) => /level/.test(p)), 'three tiers all gained at 5th');
  assert.match(check({ tierLevels: [] }).problems.join(' '), /first mythic tier/);
});

test('unfinished picks are listed but the sheet still shows', () => {
  const r = check({ feature: '', abilities: [ALWAYS_ARMED], boosts: [] });
  const text = r.problems.join(' ');
  assert.match(text, /Champion’s Strike/);
  assert.match(text, /2 more path abilities/);
  assert.match(text, /ability score to raise/);
  assert.ok(r.sheet, 'the preview still has numbers');
});

test('Extra Mythic Feat adds a mythic feat, up to half the tier', () => {
  const EXTRA_FEAT = EXTRA_MYTHIC_POWER.replace('extra-mythic-power', 'extra-mythic-feat');
  const at = (tier, n) => mythicSheet({ path: 'hierophant', tierLevels: Array.from({ length: tier }, (_, i) => i + 1), abilities: Array(n).fill(EXTRA_FEAT) }, { conScore: 10 });
  assert.equal(at(1, 0).featSlots, 1);
  assert.equal(at(1, 1).featSlots, 2);
  assert.deepEqual(at(1, 1).featMath.parts.at(-1), ['Extra Mythic Feat', 1]);
  assert.equal(at(1, 3).featSlots, 2, 'once at 1st tier');
  assert.equal(at(4, 2).featSlots, 2 + 2);
});
