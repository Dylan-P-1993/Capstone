import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RACES, CORE_RACES, applyRace } from '../../shared/pf1e/races.js';
import { computeCharacter } from '../../shared/pf1e/character.js';

const ROGUE = { id: 'rogue', name: 'Rogue', levels: 1, hitDie: 'd8', bab: '3/4', saves: { reflex: 'good' }, skillRanksPerLevel: 8 };
const base = { str: 10, dex: 14, con: 12, int: 10, wis: 10, cha: 10 };
const sheetFor = (raceId, extra = {}) => computeCharacter({ raceId, abilities: base, classes: [ROGUE], ...extra });
const skill = (s, name) => s.skills.find((k) => k.name === name);

test('there are 37 races: 7 core, 16 featured and 14 uncommon', () => {
  const groups = Object.values(RACES).reduce((g, r) => ({ ...g, [r.group]: (g[r.group] || 0) + 1 }), {});
  assert.deepEqual(groups, { core: 7, featured: 16, uncommon: 14 });
  assert.equal(Object.keys(CORE_RACES).length, 7);
  for (const r of Object.values(RACES)) {
    assert.ok(['Small', 'Medium'].includes(r.size), r.name);
    assert.ok(r.speed > 0, r.name);
    assert.ok(r.chooseBonus || Object.keys(r.abilities || {}).length, `${r.name} has ability changes`);
  }
});

test('race ids look up their numbers', () => {
  assert.deepEqual(applyRace('pf1e:arg:races/goblins', { str: 10, dex: 14, cha: 10 }), { str: 8, dex: 18, cha: 8 });
});

test('goblin: Small, fast, and +4 Ride and Stealth', () => {
  const s = sheetFor('pf1e:arg:races/goblins');
  assert.equal(s.race, 'Goblin');
  assert.equal(s.speed, 30);
  assert.equal(s.ac.total, 10 + 4 + 1); // Dex 18 and Small size
  assert.equal(skill(s, 'Stealth').total, 4 + 4 + 4); // Dex, Small, racial
  assert.equal(skill(s, 'Ride').total, 4 + 4);
});

test('natural armor, dodge and save bonuses', () => {
  const kobold = sheetFor('pf1e:arg:races/kobolds');
  assert.equal(kobold.ac.total, 10 + 3 + 1 + 1); // Dex 16, Small, natural armor
  assert.equal(kobold.ac.touch, 10 + 3 + 1); // natural armor doesn't help against touch
  const svirf = sheetFor('pf1e:arg:races/svirfneblin');
  assert.equal(svirf.ac.total, 10 + 3 + 1 + 2); // Dex 16, Small, +2 dodge
  assert.equal(svirf.ac.flatFooted, 10 + 1); // flat-footed loses Dex and dodge
  assert.equal(svirf.saves.will, 0 + 1 + 2); // poor save, Wis 12 (+1), Fortunate
});

test('swim and climb speeds give +8 on those skills, and race class skills count', () => {
  const undine = sheetFor('pf1e:arg:races/undines', { skills: { Swim: 1 } });
  const swim = skill(undine, 'Swim');
  assert.equal(swim.classSkill, true);
  assert.equal(swim.total, 1 + -1 + 3 + 8); // rank, Str 8, class skill, swim speed
  assert.deepEqual(undine.otherSpeeds, ['swim 30 ft.']);
  assert.equal(skill(sheetFor('pf1e:arg:races/vanaras'), 'Climb').total, 0 + 8);
});

test('skills with kinds show up when the race gives them a bonus', () => {
  const ratfolk = sheetFor('pf1e:arg:races/ratfolk');
  assert.equal(skill(ratfolk, 'Craft (alchemy)').total, 1 + 2); // Int 12, Tinker
});

test('race skill picks: gnome Obsessive and samsaran Shards of the Past', () => {
  const gnome = sheetFor('pf1e:crb:races/gnomes', { choices: { raceSkills: ['Craft (clockwork)'] } });
  assert.equal(skill(gnome, 'Craft (clockwork)').total, 0 + 2);
  const samsaran = sheetFor('pf1e:arg:races/samsarans', { choices: { raceSkills: ['Bluff', 'Heal'] }, skills: { Bluff: 1 } });
  assert.equal(skill(samsaran, 'Bluff').classSkill, true);
  assert.equal(skill(samsaran, 'Bluff').total, 1 + 0 + 3 + 2);
});

test('half-elf bonus Skill Focus', () => {
  const s = sheetFor('pf1e:crb:races/half-elves', { racialBonus: 'dex', choices: { raceSkillFocus: 'Stealth' } });
  assert.equal(skill(s, 'Stealth').total, 3 + 3); // Dex 16, Skill Focus
});

test('situational bonuses are listed, with numbers filled in', () => {
  const dwarf = sheetFor('pf1e:crb:races/dwarves');
  assert.ok(dwarf.situational.some((n) => n.target === 'saves' && /poison, spells/.test(n.text)));
  const vishkanya = computeCharacter({ raceId: 'pf1e:arg:races/vishkanyas', abilities: base, classes: [{ ...ROGUE, levels: 4 }] });
  assert.ok(vishkanya.situational.some((n) => n.text === '+4 on saves against poison'));
});

test('spell resistance and energy resistance', () => {
  const drow = computeCharacter({ raceId: 'pf1e:arg:races/drow', abilities: base, classes: [{ ...ROGUE, levels: 3 }] });
  assert.equal(drow.defenses.spellResistance, 6 + 3);
  assert.equal(sheetFor('pf1e:arg:races/tieflings').defenses.resist, 'cold 5, electricity 5, fire 5');
});

test('natural attacks are secondary next to weapons', () => {
  const alone = sheetFor('pf1e:arg:races/tengus');
  assert.equal(alone.attacks[0].name, 'Bite');
  const armed = sheetFor('pf1e:arg:races/tengus', { items: [{ name: 'Rapier', category: 'weapon', damageDice: '1d6', crit: '18–20/×2' }] });
  const bite = armed.attacks.find((a) => a.name.startsWith('Bite'));
  assert.equal(bite.name, 'Bite (secondary)');
  assert.equal(bite.bonus, armed.attacks[0].bonus - 5);
});
