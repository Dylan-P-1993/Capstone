import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeCharacter, babFor, saveFor, mod, isClassSkill } from '../../shared/pf1e/character.js';
import { applyRace } from '../../shared/pf1e/races.js';

// A sheet line without the math behind its numbers, which tests check on their own.
const plain = (o) => Object.fromEntries(Object.entries(o).filter(([k]) => !/math$/i.test(k)));

// Sample classes, shaped like the ones in the database.
const MAGUS = {
  name: 'Magus', hitDie: 'd8', bab: '3/4', skillRanksPerLevel: 2, bonusFeatLevels: [5, 11, 17],
  saves: { fortitude: 'good', reflex: 'poor', will: 'good' },
  classSkills: ['Climb', 'Craft', 'Fly', 'Intimidate', 'Knowledge (arcana)', 'Knowledge (dungeoneering)',
    'Knowledge (planes)', 'Profession', 'Ride', 'Spellcraft', 'Swim', 'Use Magic Device'],
};
const FIGHTER = {
  name: 'Fighter', hitDie: 'd10', bab: 'full', skillRanksPerLevel: 2,
  saves: { fortitude: 'good', reflex: 'poor', will: 'poor' }, classSkills: ['Climb', 'Swim'],
};
const WIZARD = {
  name: 'Wizard', hitDie: 'd6', bab: '1/2', skillRanksPerLevel: 2,
  saves: { fortitude: 'poor', reflex: 'poor', will: 'good' }, classSkills: ['Knowledge (all)', 'Spellcraft'],
};
const ROGUE = {
  name: 'Rogue', hitDie: 'd8', bab: '3/4', skillRanksPerLevel: 8,
  saves: { fortitude: 'poor', reflex: 'good', will: 'poor' }, classSkills: ['Stealth', 'Perception'],
};

// Mira: half-elf magus 5 from the demo campaign.
const mira = (extra = {}) => ({
  raceId: 'pf1e:crb:races/half-elves',
  racialBonus: 'int',
  abilities: { str: 14, dex: 14, con: 12, int: 16, wis: 10, cha: 8 },
  classes: [{ ...MAGUS, levels: 5 }],
  skills: { 'Knowledge (arcana)': 5, Perception: 4, Climb: 2, Spellcraft: 5, 'Use Magic Device': 4 },
  feats: [],
  // Her 4th-level ability increase is already in her Intelligence.
  choices: { levelBoosts: ['base'] },
  items: [
    { name: 'Chain shirt', category: 'armor', armorBonus: 4, maxDex: 4, armorCheck: -2 },
    { name: '+1 scimitar', category: 'weapon', enhancement: 1, damageDice: '1d6', crit: '18–20/×2', attackAbility: 'str' },
  ],
  ...extra,
});

test('basic formulas', () => {
  assert.equal(mod(18), 4);
  assert.equal(mod(9), -1);
  assert.equal(mod(1), -5);
  assert.deepEqual([1, 5, 20].map((l) => babFor('full', l)), [1, 5, 20]);
  assert.deepEqual([1, 5, 20].map((l) => babFor('3/4', l)), [0, 3, 15]);
  assert.deepEqual([1, 5, 20].map((l) => babFor('1/2', l)), [0, 2, 10]);
  assert.deepEqual([1, 5, 20].map((l) => saveFor('good', l)), [2, 4, 12]);
  assert.deepEqual([1, 5, 20].map((l) => saveFor('poor', l)), [0, 1, 6]);
  assert.deepEqual([1, 5, 10].map((l) => saveFor('good', l, true)), [1, 3, 5]); // prestige class
});

test('racial ability adjustments', () => {
  const base = { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 };
  assert.deepEqual(applyRace('pf1e:crb:races/dwarves', base), { ...base, con: 12, wis: 12, cha: 8 });
  assert.deepEqual(applyRace('pf1e:crb:races/humans', base, 'str'), { ...base, str: 12 });
  assert.deepEqual(applyRace('pf1e:crb:races/humans', base), base); // nothing chosen yet
});

test('class skill matching', () => {
  assert.ok(isClassSkill('Craft (alchemy)', ['Craft']));
  assert.ok(isClassSkill('Knowledge (history)', ['Knowledge (all)']));
  assert.ok(!isClassSkill('Knowledge (history)', ['Knowledge (arcana)']));
});

test('Mira, half-elf magus 5', () => {
  const s = computeCharacter(mira());
  assert.equal(s.abilities.int.score, 18);
  assert.equal(s.level, 5);
  assert.equal(s.hp.max, 33);
  assert.deepEqual(s.ac, { total: 16, touch: 12, flatFooted: 14 });
  assert.equal(s.bab, 3);
  assert.deepEqual(s.saves, { fortitude: 5, reflex: 3, will: 4 });
  assert.equal(s.initiative, 2);
  assert.equal(s.cmb, 5);
  assert.equal(s.cmd, 17);
  assert.deepEqual(plain(s.attacks[0]), { name: '+1 scimitar', bonus: 6, attacks: '+6', damage: '1d6+3', crit: '18–20/×2' });
  const skill = (n) => s.skills.find((k) => k.name === n);
  assert.equal(skill('Knowledge (arcana)').total, 12);
  assert.equal(skill('Perception').total, 6); // 4 ranks + Keen Senses, not a magus class skill
  assert.equal(skill('Climb').total, 5); // 2 ranks + 2 Str + 3 class − 2 armor check
  assert.equal(skill('Disable Device').usable, false); // trained only, no ranks
  assert.deepEqual(s.skillRanks, { available: 30, spent: 20 });
  assert.deepEqual(s.warnings, []);
});

test('shaken: −2 to attacks, saves and skills', () => {
  const s = computeCharacter(mira({ conditions: ['shaken'] }));
  assert.equal(s.attacks[0].bonus, 4);
  assert.deepEqual(s.saves, { fortitude: 3, reflex: 1, will: 2 });
  assert.equal(s.skills.find((k) => k.name === 'Knowledge (arcana)').total, 10);
  assert.equal(s.ac.total, 16); // AC unchanged
});

test('shaken and sickened stack', () => {
  const s = computeCharacter(mira({ conditions: ['shaken', 'sickened'] }));
  assert.equal(s.attacks[0].bonus, 2);
  assert.equal(s.attacks[0].damage, '1d6+1');
});

test('flat-footed and fatigued', () => {
  const ff = computeCharacter(mira({ conditions: ['flat-footed'] }));
  assert.deepEqual(ff.ac, { total: 14, touch: 10, flatFooted: 14 });
  const tired = computeCharacter(mira({ conditions: ['fatigued'] }));
  assert.equal(tired.abilities.str.score, 12);
  assert.equal(tired.attacks[0].bonus, 5);
});

test('feats that change numbers', () => {
  const s = computeCharacter(mira({
    feats: ['pf1e:crb:feats/toughness', 'pf1e:crb:feats/improved-initiative', 'pf1e:crb:feats/iron-will'],
  }));
  assert.equal(s.hp.max, 38);
  assert.equal(s.initiative, 6);
  assert.equal(s.saves.will, 6);
});

test('Small races: gnome', () => {
  const s = computeCharacter({
    raceId: 'pf1e:crb:races/gnomes',
    abilities: { str: 10, dex: 14, con: 12, int: 10, wis: 10, cha: 14 },
    classes: [{ ...ROGUE, levels: 1 }],
    skills: { Stealth: 1 },
    items: [{ name: 'Dagger', category: 'weapon', damageDice: '1d4' }], // Medium dice; Small → 1d3
  });
  assert.equal(s.abilities.str.score, 8);
  assert.equal(s.ac.total, 13); // 10 + 2 Dex + 1 size
  assert.equal(s.cmb, -2); // 0 BAB − 1 Str − 1 size
  assert.equal(s.attacks[0].bonus, 0); // 0 BAB − 1 Str + 1 size
  assert.equal(s.attacks[0].damage, '1d3-1');
  assert.equal(s.skills.find((k) => k.name === 'Stealth').total, 10); // 1 + 2 + 3 + 4 size
  assert.equal(s.skills.find((k) => k.name === 'Perception').total, 2); // Keen Senses
});

test('multiclass fighter 2 / wizard 3 adds class values together', () => {
  const s = computeCharacter({
    raceId: 'pf1e:crb:races/humans', racialBonus: 'str',
    abilities: { str: 14, dex: 12, con: 14, int: 14, wis: 10, cha: 10 },
    classes: [{ ...FIGHTER, levels: 2 }, { ...WIZARD, levels: 3 }],
  });
  assert.equal(s.level, 5);
  assert.equal(s.bab, 3); // 2 + 1
  assert.deepEqual(s.saves, { fortitude: 6, reflex: 2, will: 3 }); // (3+1)+2, (0+1)+1, (0+3)+0
  assert.equal(s.hp.max, 10 + 6 + 4 + 4 + 4 + 2 * 5); // d10 max, d10 avg, 3 × d6 avg, Con
  assert.equal(s.skillRanks.available, 5 * (2 + 2) + 5); // + human Skilled
});

test('gestalt takes the better track', () => {
  const s = computeCharacter({
    gestalt: true,
    raceId: 'pf1e:crb:races/elves',
    abilities: { str: 10, dex: 14, con: 12, int: 14, wis: 10, cha: 10 },
    classes: [{ ...FIGHTER, levels: 3, track: 1 }, { ...ROGUE, levels: 3, track: 2 }],
  });
  assert.equal(s.level, 3);
  assert.equal(s.bab, 3);
  assert.deepEqual(s.saves, { fortitude: 3 + 0, reflex: 3 + 3, will: 1 + 0 });
  assert.equal(s.hp.max, 10 + 6 + 6 + 0); // d10 per level, Con 12 − 2 = 10
  assert.equal(s.skillRanks.available, 3 * (8 + 3)); // rogue's 8, Int 16
});

test('warnings for overspent ranks and a missing racial choice', () => {
  const s = computeCharacter(mira({ racialBonus: null, skills: { Climb: 9 } }));
  assert.equal(s.warnings.length, 2);
  assert.match(s.warnings[0], /choose an ability/);
  assert.match(s.warnings[1], /more than your level/);
});

test('feat slots: odd levels, human bonus feat, fighter bonus feats', () => {
  const s = computeCharacter({
    raceId: 'pf1e:crb:races/humans', racialBonus: 'str',
    abilities: { str: 14, dex: 12, con: 14, int: 10, wis: 10, cha: 10 },
    classes: [{ ...FIGHTER, levels: 4, bonusFeatLevels: [1, 2, 4, 6] }],
    feats: ['a', 'b', 'c', 'd', 'e', 'f'],
  });
  assert.deepEqual(s.featSlots, { available: 2 + 1 + 3, chosen: 6 });
  assert.equal(computeCharacter(mira()).featSlots.available, 3 + 1); // magus bonus feat at 5
});

test('two-handed weapons add 1½ × Strength', () => {
  const s = computeCharacter(mira({ items: [{ name: 'Greatsword', category: 'weapon', damageDice: '2d6', twoHanded: true }] }));
  assert.equal(s.attacks[0].damage, '2d6+3'); // Str +2 → +3
});

test('grappled: −2 to CMB once, not twice', () => {
  const normal = computeCharacter(mira());
  const grappled = computeCharacter(mira({ conditions: ['grappled'] }));
  assert.equal(normal.cmb, 5);
  assert.equal(grappled.cmb, 3);
  assert.equal(grappled.abilities.dex.score, 10);
});

test('helpless and paralyzed drop scores to 0', () => {
  const helpless = computeCharacter(mira({ conditions: ['helpless'] }));
  assert.equal(helpless.abilities.dex.score, 0);
  assert.equal(helpless.abilities.dex.mod, -5);
  assert.deepEqual(helpless.ac, { total: 9, touch: 5, flatFooted: 9 });
  assert.equal(helpless.abilities.str.score, 14);

  const paralyzed = computeCharacter(mira({ conditions: ['paralyzed'] }));
  assert.equal(paralyzed.abilities.str.score, 0);
  assert.equal(paralyzed.cmb, -2);
});

test('armor limits Dex to AC but not to CMD', () => {
  const plated = computeCharacter(mira({
    abilities: { str: 14, dex: 18, con: 12, int: 16, wis: 10, cha: 8 },
    items: [{ name: 'Full plate', category: 'armor', armorBonus: 9, maxDex: 1, armorCheck: -6 }],
  }));
  assert.equal(plated.ac.total, 20);
  assert.equal(plated.cmd, 19);

  const caught = computeCharacter(mira({
    abilities: { str: 14, dex: 18, con: 12, int: 16, wis: 10, cha: 8 },
    conditions: ['flat-footed'],
  }));
  assert.equal(caught.cmd, 15);
});

test('ability increases at 4th and 8th level are picks of their own, and missing ones are asked for', () => {
  const at = (levels, levelBoosts) => computeCharacter(mira({ classes: [{ ...MAGUS, levels }], choices: { levelBoosts } }));
  assert.equal(at(5, ['dex']).abilities.dex.score, 15);
  assert.deepEqual(Object.fromEntries(at(5, ['dex']).abilities.dex.math.parts)['Ability score increases (every 4 levels)'], 1);
  assert.equal(at(5, ['base']).abilities.dex.score, 14, 'already in the base score');
  assert.match(at(8, ['dex']).warnings.join(' '), /Pick 1 more ability score increase/);
  assert.equal(at(3, ['dex']).abilities.dex.score, 14, 'none before 4th level');
});
