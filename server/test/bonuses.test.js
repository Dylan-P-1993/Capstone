import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeCharacter, improvedCrit, iteratives } from '../../shared/pf1e/character.js';

// A sheet line without the math behind its numbers, which tests check on their own.
const plain = (o) => Object.fromEntries(Object.entries(o).filter(([k]) => !/math$/i.test(k)));

// Core classes, shaped like they come out of the rules library.
const cls = (slug, extra) => ({ id: `pf1e:crb:classes/${slug}`, name: slug, skillRanksPerLevel: 2, ...extra });
const FIGHTER = cls('fighter', { hitDie: 'd10', bab: 'full', saves: { fortitude: 'good' }, bonusFeatLevels: [1, 2, 4, 6, 8] });
const MONK = cls('monk', { hitDie: 'd8', bab: '3/4', saves: { fortitude: 'good', reflex: 'good', will: 'good' } });
const PALADIN = cls('paladin', { hitDie: 'd10', bab: 'full', saves: { fortitude: 'good', will: 'good' } });
const BARD = cls('bard', { hitDie: 'd8', bab: '3/4', saves: { reflex: 'good', will: 'good' } });
const ROGUE = cls('rogue', {
  hitDie: 'd8', bab: '3/4', saves: { reflex: 'good' }, skillRanksPerLevel: 8,
  classSkills: ['Disable Device', 'Perception', 'Sense Motive', 'Stealth'],
});
const BARBARIAN = cls('barbarian', { hitDie: 'd12', bab: 'full', saves: { fortitude: 'good' } });
const WIZARD = cls('wizard', {
  hitDie: 'd6', bab: '1/2', saves: { will: 'good' }, spellStat: 'int',
  spellsPerDay: { 1: ['3', '1', '—', '—'], 5: ['4', '3', '2', '1'] },
});
const CLERIC = cls('cleric', { hitDie: 'd8', bab: '3/4', spellStat: 'wis', spellsPerDay: { 1: ['3', '1+1', '—'] } });
const SORCERER = cls('sorcerer', { hitDie: 'd6', bab: '1/2', spellStat: 'cha', spellsPerDay: { 1: ['3', '—'], 4: ['6', '3'] } });

const HUMAN = 'pf1e:crb:races/humans';
const scores = (extra) => ({ str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10, ...extra });
const feat = (slug, choice) => ({ id: `pf1e:crb:feats/${slug}`, choice });
const make = (extra) => computeCharacter({ raceId: HUMAN, racialBonus: 'con', abilities: scores(), ...extra });
const skill = (s, name) => s.skills.find((k) => k.name === name);
const FULL_PLATE = { name: 'Full plate', category: 'armor', armorBonus: 9, maxDex: 1, armorCheck: -6 };
const CHAINMAIL = { name: 'Chainmail', category: 'armor', armorBonus: 6, maxDex: 2, armorCheck: -5 };
const LONGSWORD = { name: 'Longsword', category: 'weapon', damageDice: '1d8', crit: '19–20/×2' };

test('fighter 7: armor training, weapon training, weapon feats and iterative attacks', () => {
  const s = make({
    abilities: scores({ str: 16, dex: 14 }),
    classes: [{ ...FIGHTER, levels: 7 }],
    feats: [feat('weapon-focus', 'Longsword'), feat('weapon-specialization', 'Longsword'), feat('improved-critical', 'Longsword')],
    choices: { weaponTraining: ['heavy-blades'] },
    items: [FULL_PLATE, LONGSWORD],
  });
  // Armor training 2: full plate's max Dex goes from 1 to 3, its check penalty from −6 to −4, and it no longer slows.
  assert.equal(s.ac.total, 10 + 9 + 2);
  assert.equal(s.armorCheck, -4);
  assert.equal(s.speed, 30);
  // BAB 7, Str +3, Weapon Focus +1, weapon training +1. Damage: Str +3, Specialization +2, training +1.
  assert.deepEqual(plain(s.attacks[0]), { name: 'Longsword', bonus: 12, attacks: '+12/+7', damage: '1d8+6', crit: '17–20/×2' });
  assert.equal(s.featSlots.available, 4 + 4 + 1); // odd levels, fighter bonus feats, human
  assert.ok(s.situational.some((n) => n.text === 'Bravery: +2 on Will saves against fear'));
});

test('medium and heavy armor slow you down, except dwarves', () => {
  assert.equal(make({ classes: [{ ...ROGUE, levels: 1 }], items: [CHAINMAIL] }).speed, 20);
  const dwarf = computeCharacter({ raceId: 'pf1e:crb:races/dwarves', abilities: scores(), classes: [{ ...ROGUE, levels: 1 }], items: [CHAINMAIL] });
  assert.equal(dwarf.speed, 20);
  // A fighter with armor training 1 isn't slowed by medium armor, but still is by heavy.
  assert.equal(make({ classes: [{ ...FIGHTER, levels: 3 }], items: [CHAINMAIL] }).speed, 30);
  assert.equal(make({ classes: [{ ...FIGHTER, levels: 3 }], items: [FULL_PLATE] }).speed, 20);
  // Barbarian fast movement still works in medium armor.
  assert.equal(make({ classes: [{ ...BARBARIAN, levels: 1 }], items: [CHAINMAIL] }).speed, 30);
});

test('monk 4: Wisdom and level to AC and CMD, faster, monk level for CMB, unarmed strike', () => {
  const s = make({ abilities: scores({ dex: 14, wis: 16 }), classes: [{ ...MONK, levels: 4 }] });
  assert.deepEqual(s.ac, { total: 10 + 2 + 4, touch: 16, flatFooted: 10 + 4 });
  assert.equal(s.cmd, 10 + 3 + 0 + 2 + 4);
  assert.equal(s.cmb, 4); // maneuver training: monk level instead of BAB 3
  assert.equal(s.speed, 40);
  assert.equal(s.attacks.find((a) => a.name === 'Unarmed strike').damage, '1d8');
  // Armor takes the AC bonus and speed away.
  const armored = make({ abilities: scores({ dex: 14, wis: 16 }), classes: [{ ...MONK, levels: 4 }], items: [CHAINMAIL] });
  assert.equal(armored.ac.total, 10 + 6 + 2);
  assert.equal(armored.speed, 20);
});

test('paladin divine grace adds Charisma to every save', () => {
  const s = make({ abilities: scores({ cha: 16 }), classes: [{ ...PALADIN, levels: 2 }] });
  assert.deepEqual(s.saves, { fortitude: 3 + 1 + 3, reflex: 0 + 3, will: 3 + 3 }); // good save, Con 12 (human +2), Cha
});

test('bardic knowledge, trapfinding and uncanny dodge', () => {
  const bard = make({ classes: [{ ...BARD, levels: 4 }] });
  assert.equal(skill(bard, 'Knowledge (arcana)').total, 2);
  assert.equal(skill(bard, 'Knowledge (arcana)').usable, true); // bards use Knowledge untrained
  const rogue = make({ abilities: scores({ dex: 14 }), classes: [{ ...ROGUE, levels: 4 }], skills: { 'Disable Device': 4 } });
  assert.equal(skill(rogue, 'Disable Device').total, 4 + 2 + 3 + 2); // ranks, Dex, class skill, trapfinding
  // Uncanny dodge keeps Dex to AC when flat-footed.
  const caught = make({ abilities: scores({ dex: 14 }), classes: [{ ...ROGUE, levels: 4 }], conditions: ['flat-footed'] });
  assert.equal(caught.ac.total, 12);
});

test('favored class: +1 HP or +1 skill rank for each level', () => {
  const plain = make({ classes: [{ ...FIGHTER, levels: 3 }] });
  const hp = make({ classes: [{ ...FIGHTER, levels: 3 }], choices: { favored: [{ classId: FIGHTER.id, bonus: 'hp' }] } });
  const ranks = make({ classes: [{ ...FIGHTER, levels: 3 }], choices: { favored: [{ classId: FIGHTER.id, bonus: 'skill' }] } });
  assert.equal(hp.hp.max, plain.hp.max + 3);
  assert.equal(ranks.skillRanks.available, plain.skillRanks.available + 3);
});

test('skill feats: +2 rising to +4 at 10 ranks, Skill Focus +3 rising to +6', () => {
  const low = make({ classes: [{ ...ROGUE, levels: 5 }], feats: [feat('alertness'), feat('skill-focus', 'Stealth')] });
  assert.equal(skill(low, 'Perception').total, 2);
  assert.equal(skill(low, 'Sense Motive').total, 2);
  assert.equal(skill(low, 'Stealth').total, 3);
  const high = make({
    classes: [{ ...ROGUE, levels: 10 }], skills: { Perception: 10, Stealth: 10 },
    feats: [feat('alertness'), feat('skill-focus', 'Stealth')],
  });
  assert.equal(skill(high, 'Perception').total, 10 + 3 + 4);
  assert.equal(skill(high, 'Stealth').total, 10 + 3 + 6);
});

test('Dodge, Intimidating Prowess, Agile Maneuvers and Weapon Finesse', () => {
  const s = make({
    abilities: scores({ str: 14, dex: 16 }), classes: [{ ...ROGUE, levels: 1 }],
    feats: [feat('dodge'), feat('intimidating-prowess'), feat('agile-maneuvers')],
  });
  assert.equal(s.ac.total, 10 + 3 + 1);
  assert.equal(s.ac.touch, 14);
  assert.equal(skill(s, 'Intimidate').total, 0 + 2);
  assert.equal(s.cmb, 0 + 3); // Dex instead of Str
  const rapier = { name: 'Rapier', category: 'weapon', damageDice: '1d6', crit: '18–20/×2', attackAbility: 'dex' };
  assert.match(make({ classes: [{ ...ROGUE, levels: 1 }], items: [rapier] }).warnings.join(), /needs the Weapon Finesse feat/);
  assert.deepEqual(make({ classes: [{ ...ROGUE, levels: 1 }], items: [rapier], feats: [feat('weapon-finesse')] }).warnings, []);
});

test('fight options show their numbers', () => {
  const s = make({ classes: [{ ...FIGHTER, levels: 8 }], feats: [feat('power-attack')] });
  // Power Attack is an action now, so its note isn't listed twice.
  assert.equal(s.actions.find((a) => a.key === 'power-attack').note, '−3 melee attack and CMB, +6 melee damage (+9 two-handed)');
  assert.ok(!s.situational.some((n) => n.text.startsWith('Power Attack:')));
});

test('spells: slots, bonus spells, save DCs and concentration', () => {
  const [wiz] = make({ abilities: scores({ int: 18 }), classes: [{ ...WIZARD, levels: 5 }] }).spells;
  assert.equal(wiz.casterLevel, 5);
  assert.equal(wiz.concentration, 5 + 4);
  assert.deepEqual(wiz.levels.map((l) => [l.level, l.perDay, l.dc]), [[0, 4, 14], [1, 4, 15], [2, 3, 16], [3, 2, 17]]);
  // A cleric's "1+1" is one spell plus one domain spell.
  const [cleric] = make({ abilities: scores({ wis: 12 }), classes: [{ ...CLERIC, levels: 1 }] }).spells;
  assert.deepEqual(plain(cleric.levels[1]), {
    level: 1, perDay: 2, bonus: 1, domain: 1, slots: 3, prepared: 0, filled: 0, used: 0, left: 0, dc: 12, castable: true, spells: [],
  });
  // Sorcerer tables start at 1st level, with cantrips added before. A low score can't cast higher spells.
  const [sorc] = make({ abilities: scores({ cha: 11 }), classes: [{ ...SORCERER, levels: 4 }] }).spells;
  assert.deepEqual(sorc.levels.map((l) => [l.level, l.castable]), [[0, true], [1, true], [2, false]]);
});

test('helpers: improved critical ranges and iterative attacks', () => {
  assert.equal(improvedCrit('×3'), '19–20/×3');
  assert.equal(improvedCrit('19–20/×2'), '17–20/×2');
  assert.equal(improvedCrit('18–20/×2'), '15–20/×2');
  assert.equal(iteratives(14, 11), '+14/+9/+4');
  assert.equal(iteratives(5, 5), '+5');
  assert.equal(iteratives(20, 20), '+20/+15/+10/+5');
});
