import { test } from 'node:test';
import assert from 'node:assert/strict';
import { levelUpProblems, levelUpStatus, xpForLevel } from '../../shared/pf1e/advancement.js';

test('the XP table matches the Core Rulebook', () => {
  assert.equal(xpForLevel(2, 'medium'), 2000);
  assert.equal(xpForLevel(5, 'fast'), 10000);
  assert.equal(xpForLevel(20, 'slow'), 5350000);
  assert.equal(xpForLevel(21, 'medium'), null);
});

const campaign = (changes) => ({ advancement: 'milestone', xpSpeed: 'medium', playersLevelUp: true, ...changes });

test('outside a campaign, players level up whenever they like', () => {
  assert.equal(levelUpStatus({ level: 3 }).canLevelUp, true);
});

test('milestone games: players level themselves unless the GM has locked it', () => {
  assert.equal(levelUpStatus({ level: 3, campaign: campaign() }).canLevelUp, true);
  const locked = levelUpStatus({ level: 3, campaign: campaign({ playersLevelUp: false }) });
  assert.equal(locked.canLevelUp, false);
  assert.match(locked.reason, /GM levels up the party/);
  assert.equal(levelUpStatus({ level: 3, levelsReady: 1, campaign: campaign({ playersLevelUp: false }) }).canLevelUp, true);
  assert.equal(levelUpStatus({ level: 3, isGM: true, campaign: campaign({ playersLevelUp: false }) }).canLevelUp, true);
});

test('XP games: the button appears once there is enough XP', () => {
  const xp = campaign({ advancement: 'xp' });
  const short = levelUpStatus({ level: 4, xp: 14000, campaign: xp });
  assert.equal(short.canLevelUp, false);
  assert.match(short.reason, /1,000 more XP to reach level 5/);
  assert.equal(levelUpStatus({ level: 4, xp: 15000, campaign: xp }).canLevelUp, true);
  assert.equal(short.nextXp, 15000);
  assert.equal(short.levelXp, 9000);
});

test('nobody goes past 20th level', () => {
  assert.equal(levelUpStatus({ level: 20, isGM: true }).canLevelUp, false);
});

const before = {
  raceId: 'r', gestalt: false,
  classes: [{ id: 'fighter', levels: 3, track: 1 }],
  abilities: { str: 16, dex: 12, con: 14, int: 10, wis: 12, cha: 8 },
  feats: [{ id: 'power-attack', choice: '' }],
  skills: { Climb: 3 },
  choices: {},
};
const after = (changes) => ({ ...before, classes: [{ id: 'fighter', levels: 4, track: 1 }], abilities: { ...before.abilities, str: 17 }, ...changes });

test('a normal level-up passes', () => {
  assert.deepEqual(levelUpProblems(before, after()), []);
});

test('multiclassing adds a 1st level in a new class', () => {
  const multi = after({ classes: [{ id: 'fighter', levels: 3, track: 1 }, { id: 'wizard', levels: 1, track: 1 }] });
  assert.deepEqual(levelUpProblems(before, multi), []);
});

test('exactly one level, and +1 to an ability only at every 4th level', () => {
  assert.match(levelUpProblems(before, after({ classes: [{ id: 'fighter', levels: 5, track: 1 }] })).join(' '), /exactly one level/);
  assert.match(levelUpProblems(before, after({ abilities: before.abilities })).join(' '), /raises one ability/);
  const toFive = { ...before, classes: [{ id: 'fighter', levels: 4, track: 1 }] };
  assert.match(levelUpProblems(toFive, { ...toFive, classes: [{ id: 'fighter', levels: 5, track: 1 }], abilities: { ...before.abilities, con: 15 } }).join(' '),
    /only go up at every 4th level/);
});

test('nothing earlier can be taken away', () => {
  assert.match(levelUpProblems(before, after({ feats: [] })).join(' '), /remove feats/);
  assert.match(levelUpProblems(before, after({ skills: { Climb: 1 } })).join(' '), /skill ranks/);
});

test('a mythic tier gained now must be at the new level', () => {
  const m = { path: 'champion', feature: 'f', tierLevels: [1], abilities: ['a'], boosts: [] };
  const was = { ...before, choices: { mythic: m } };
  const ok = after({ choices: { mythic: { ...m, tierLevels: [1, 4], abilities: ['a', 'b'] } } });
  assert.deepEqual(levelUpProblems(was, ok), []);
  const wrong = after({ choices: { mythic: { ...m, tierLevels: [1, 2] } } });
  assert.match(levelUpProblems(was, wrong).join(' '), /level 4/);
  // Two tiers already gained at 3rd, and a third with the new level.
  const two = { ...before, choices: { mythic: { ...m, tierLevels: [3, 3], abilities: ['a', 'b'] } } };
  assert.deepEqual(levelUpProblems(two, after({ choices: { mythic: { ...m, tierLevels: [3, 3, 4], abilities: ['a', 'b', 'c'] } } })), []);
  assert.match(levelUpProblems(two, after({ choices: { mythic: { ...m, tierLevels: [3, 4], abilities: ['a', 'b'] } } })).join(' '), /level 4/);
});

test('a character can become mythic at a level-up, with the first tier at the new level', () => {
  const first = { path: 'champion', feature: 'f', tierLevels: [4], abilities: ['a'], boosts: [] };
  assert.deepEqual(levelUpProblems(before, after({ choices: { mythic: first } })), []);
  assert.match(levelUpProblems(before, after({ choices: { mythic: { ...first, tierLevels: [2] } } })).join(' '), /first tier at level 4/);
  assert.match(levelUpProblems(before, after({ choices: { mythic: { ...first, tierLevels: [1, 4] } } })).join(' '), /first tier at level 4/);
});

test('gestalt: both sets of classes gain one level each', () => {
  const g = { ...before, gestalt: true, classes: [{ id: 'fighter', levels: 3, track: 1 }, { id: 'wizard', levels: 3, track: 2 }] };
  const both = { ...g, abilities: { ...g.abilities, str: 17 }, classes: [{ id: 'fighter', levels: 4, track: 1 }, { id: 'wizard', levels: 4, track: 2 }] };
  assert.deepEqual(levelUpProblems(g, both), []);
  // A new class can start on either set.
  const multi = { ...both, classes: [{ id: 'fighter', levels: 4, track: 1 }, { id: 'wizard', levels: 3, track: 2 }, { id: 'rogue', levels: 1, track: 2 }] };
  assert.deepEqual(levelUpProblems(g, multi), []);
  const oneSet = { ...both, classes: [{ id: 'fighter', levels: 4, track: 1 }, { id: 'wizard', levels: 3, track: 2 }] };
  assert.match(levelUpProblems(g, oneSet).join(' '), /Gestalt set 2 must gain exactly one level/);
  assert.match(levelUpProblems(g, { ...both, gestalt: false }).join(' '), /gestalt on or off/);
});

test('the 4th-level increase can be saved as a pick instead of raising a base score', () => {
  const base = { str: 10, dex: 14, con: 12, int: 12, wis: 15, cha: 10 };
  const before = { gestalt: false, raceId: 'r', classes: [{ id: 'c', levels: 3 }], abilities: base, feats: [], skills: {}, choices: {} };
  const after = (abilities, levelBoosts) => ({ ...before, classes: [{ id: 'c', levels: 4 }], abilities, choices: { levelBoosts } });
  assert.deepEqual(levelUpProblems(before, after(base, ['dex'])), []);
  assert.deepEqual(levelUpProblems(before, after({ ...base, dex: 15 }, [])), [], 'the old way still works');
  assert.match(levelUpProblems(before, after(base, []))[0], /raises one ability score/);
  assert.match(levelUpProblems(before, after({ ...base, dex: 15 }, ['dex']))[0], /raises one ability score/, 'not both');
});
