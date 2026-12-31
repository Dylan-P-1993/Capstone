import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeCharacter } from '../../shared/pf1e/character.js';
import { checkBuild } from '../../shared/pf1e/build.js';
import { alternatesFor, raceOptionProblems } from '../../shared/pf1e/racialTraits.js';

const TIEFLING = 'pf1e:arg:races/tieflings';
const sheet = (raceId, choices, extra = {}) => computeCharacter({
  raceId, abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
  classes: [], skills: {}, feats: [], items: [], choices, ...extra,
});

test('every race lists the Advanced Race Guide’s alternate traits first, then other books’', () => {
  const traits = alternatesFor(TIEFLING);
  assert.ok(traits.length > 7);
  assert.ok(traits.slice(0, 7).every((t) => t.id.startsWith(`${TIEFLING}/`)));
  assert.ok(traits.slice(7).every((t) => t.id.startsWith('pf1e:extra:races/tieflings/alternate-racial-traits/')));
  assert.equal(traits.find((t) => t.slug === 'scaled-skin').id, `${TIEFLING}/alternate-racial-traits/scaled-skin`);
  assert.match(alternatesFor('pf1e:crb:races/humans')[0].id, /^pf1e:arg:races\/humans\/alternate-racial-rules\//);
});

test('a tiefling heritage changes ability scores and skills', () => {
  const s = sheet(TIEFLING, { heritage: 'pitborn' });
  assert.equal(s.race, 'Tiefling (Pitborn)');
  assert.deepEqual([s.abilities.str.score, s.abilities.dex.score, s.abilities.int.score, s.abilities.cha.score], [12, 10, 8, 12]);
  assert.equal(s.skills.find((k) => k.name === 'Perception').total, 2);
  assert.equal(s.skills.find((k) => k.name === 'Bluff').total, 1);
  assert.equal(s.racialTraits[0].name, 'Pitborn heritage');
});

test('scaled skin swaps fiendish resistance for natural armor and one resistance', () => {
  const plain = sheet(TIEFLING, {});
  const scaled = sheet(TIEFLING, { altTraits: ['scaled-skin'], altTraitPicks: { 'scaled-skin': ['fire'] } });
  assert.equal(scaled.ac.total, plain.ac.total + 1);
  assert.match(scaled.defenses.resist, /^fire 5/);
  assert.ok(sheet(TIEFLING, { altTraits: ['scaled-skin'] }).warnings.includes('Scaled Skin: choose one energy type.'));
});

test('two traits that replace the same trait clash', () => {
  assert.deepEqual(raceOptionProblems(TIEFLING, { altTraits: ['beguiling-liar', 'vestigial-wings'] }), ['Vestigial Wings and Beguiling Liar both replace skilled. Pick one.']);
  assert.deepEqual(raceOptionProblems(TIEFLING, { altTraits: ['scaled-skin', 'soul-seer'] }), []);
  assert.equal(raceOptionProblems(TIEFLING, { heritage: 'nope' }).length, 1);
});

test('dual talent gives two +2s but no bonus feat or extra skill ranks', () => {
  const s = sheet('pf1e:crb:races/humans', { altTraits: ['dual-talent'], racialBonus2: 'wis' }, { racialBonus: 'str' });
  assert.deepEqual([s.abilities.str.score, s.abilities.wis.score], [12, 12]);
  assert.equal(s.featSlots.available, 0);
});

test('fleet of foot gives a halfling 30 feet of speed', () => {
  assert.equal(sheet('pf1e:crb:races/halflings', {}).speed, 20);
  assert.equal(sheet('pf1e:crb:races/halflings', { altTraits: ['fleet-of-foot'] }).speed, 30);
});

test('a trait that replaces Obsessive takes away its skill pick', () => {
  const build = {
    name: 'Tinker', raceId: 'pf1e:crb:races/gnomes', abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
    classes: [{ id: 'x', levels: 1 }], choices: { raceSkills: ['Craft (traps)'], altTraits: ['academician'] },
  };
  const { problems } = checkBuild(build, { x: { name: 'X', progression: [] } });
  assert.ok(problems.includes('Gnome doesn’t get that many skill picks.'));
});

test('traits from other books, with the picks they ask for', () => {
  const ELF = 'pf1e:crb:races/elves';
  const fey = alternatesFor(ELF).find((t) => t.name === 'Fey Thoughts');
  assert.deepEqual([fey.choose.kind, fey.choose.count, fey.choose.classSkill], ['skills', 2, true]);
  const s = sheet(ELF, { altTraits: [fey.slug], altTraitPicks: { [fey.slug]: ['Stealth', 'Bluff'] } });
  assert.ok(s.skills.find((k) => k.name === 'Stealth').classSkill && s.skills.find((k) => k.name === 'Bluff').classSkill);
  assert.deepEqual(s.racialTraits.find((t) => t.name === 'Fey Thoughts').picks, ['Stealth', 'Bluff']);
  assert.ok(sheet(ELF, { altTraits: [fey.slug], altTraitPicks: { [fey.slug]: ['Stealth'] } }).warnings.includes('Fey Thoughts: choose one skill.'));
  assert.deepEqual(raceOptionProblems(ELF, { altTraits: [fey.slug], altTraitPicks: { [fey.slug]: ['Spellcraft'] } }), ['Fey Thoughts: pick from its list.']);
});

test('a trait’s plain skill bonus goes on the sheet', () => {
  // Slag Child (dwarves, from Paizo's other books): +2 on Stealth and Survival.
  const OREAD = 'pf1e:crb:races/dwarves';
  const t = alternatesFor(OREAD).find((x) => x.name === 'Slag Child');
  assert.deepEqual(t.adds.skills, { Stealth: 2, Survival: 2 });
  const plain = sheet(OREAD, {}).skills.find((k) => k.name === 'Stealth').total;
  assert.equal(sheet(OREAD, { altTraits: [t.slug] }).skills.find((k) => k.name === 'Stealth').total, plain + 2);
});

const traitOf = (race, name) => alternatesFor(race).find((t) => t.name === name);
const withTrait = (race, name, picks, more = {}) => {
  const t = traitOf(race, name);
  return sheet(race, { altTraits: [t.slug], ...(picks && { altTraitPicks: { [t.slug]: picks } }) }, more);
};

test('ability score picks: Kindred-Raised and Orc Atavism', () => {
  const kin = withTrait('pf1e:crb:races/half-elves', 'Kindred-Raised', ['dex']);
  assert.deepEqual([kin.abilities.cha.score, kin.abilities.dex.score], [12, 12]);
  const orc = withTrait('pf1e:crb:races/half-orcs', 'Orc Atavism', ['wis']);
  assert.deepEqual([orc.abilities.str.score, orc.abilities.wis.score], [12, 8]);
  assert.ok(withTrait('pf1e:crb:races/half-orcs', 'Orc Atavism').warnings.includes('Orc Atavism: choose one ability score.'));
});

test('feats a trait grants count without a slot, and Skill Focus takes its skill', () => {
  const tough = withTrait('pf1e:crb:races/dwarves', 'Unstoppable', null);
  const plain = sheet('pf1e:crb:races/dwarves', {});
  assert.equal(tough.hp.max, plain.hp.max + 3);
  assert.deepEqual(tough.grantedFeats, [{ id: 'pf1e:crb:feats/toughness', choice: '', from: 'Unstoppable' }]);
  assert.equal(tough.featSlots.chosen, 0);
  const raised = withTrait('pf1e:crb:races/elves', 'Human-Raised', ['Stealth']);
  const base = sheet('pf1e:crb:races/elves', {});
  assert.equal(raised.skills.find((k) => k.name === 'Stealth').total, base.skills.find((k) => k.name === 'Stealth').total + 3);
});

test('a skill with a kind, and Fey Magic’s spells as daily boxes', () => {
  const art = withTrait('pf1e:crb:races/gnomes', 'Artistic', ['Perform (sing)']);
  assert.equal(art.skills.find((k) => k.name === 'Perform (sing)').total, 2 + art.abilities.cha.mod);
  assert.deepEqual(raceOptionProblems('pf1e:crb:races/gnomes', { altTraits: [traitOf('pf1e:crb:races/gnomes', 'Artistic').slug], altTraitPicks: { [traitOf('pf1e:crb:races/gnomes', 'Artistic').slug]: ['Swim (fast)'] } }), ['Artistic: pick from its list.']);
  const fey = withTrait('pf1e:crb:races/elves', 'Fey Magic', ['Dancing Lights', 'Ghost Sound', 'Light', 'Goodberry'], { abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 12 } });
  assert.deepEqual(fey.daily.filter((a) => a.from.startsWith('Fey Magic')).map((a) => [a.name, a.max]), [['Dancing Lights', 1], ['Ghost Sound', 1], ['Light', 1], ['Goodberry', 1]]);
  assert.ok(withTrait('pf1e:crb:races/elves', 'Fey Magic', ['Light']).warnings.includes('Fey Magic: choose 3 spells.'));
});

test('Focused Study asks for one Skill Focus at 1st level and another at 8th', () => {
  const at = (level, picks) => sheet('pf1e:crb:races/humans', { altTraits: ['focused-study'], altTraitPicks: { 'focused-study': picks } }, { racialBonus: 'str', classes: [{ id: 'pf1e:crb:classes/fighter', name: 'Fighter', levels: level, hitDie: 10, bab: 'full' }] });
  assert.ok(!at(1, ['Perception']).warnings.some((w) => /Focused Study/.test(w)));
  assert.ok(at(8, ['Perception']).warnings.includes('Focused Study: choose one pick for its feat.'));
  assert.equal(at(8, ['Perception', 'Stealth']).grantedFeats.length, 2);
});

test('Fey Magic picks a terrain and needs Charisma 11 for its spells', async () => {
  const { computeCharacter } = await import('../../shared/pf1e/character.js');
  const make = (cha, terrain) => computeCharacter({
    raceId: 'pf1e:crb:races/humans', racialBonus: 'str', abilities: { str: 14, dex: 12, con: 12, int: 10, wis: 10, cha },
    classes: [{ id: 'pf1e:crb:classes/fighter', name: 'Fighter', levels: 1, hitDie: 10 }], skills: {}, feats: [], items: [],
    choices: { altTraits: ['fey-magic'], altTraitPicks: { 'fey-magic': ['Guidance', 'Light', 'Know Direction', 'Entangle'] }, altTraitTerrain: terrain ? { 'fey-magic': terrain } : {} },
  });
  const forest = make(12, 'Forest');
  const row = forest.daily.find((d) => d.name === 'Entangle');
  assert.ok(row && /forest only/.test(row.source || row.from || JSON.stringify(row)), JSON.stringify(forest.daily));
  assert.ok(!forest.warnings.some((w) => /Fey Magic/.test(w)), forest.warnings.join(' | '));
  assert.ok(make(12).warnings.includes('Fey Magic: pick the terrain its spells work in.'));
  const dull = make(8, 'Forest');
  assert.ok(dull.warnings.some((w) => /Charisma 11/.test(w)));
  assert.ok(!dull.daily.some((d) => d.name === 'Entangle'));
});

test('Witchborn and Keen Kitsune move a racial +2 to Intelligence', () => {
  const witch = sheet('pf1e:arg:races/changelings', { altTraits: ['witchborn'] });
  assert.deepEqual(['int', 'wis', 'cha', 'con'].map((ab) => witch.abilities[ab].score), [12, 10, 12, 8]);
  const fox = sheet('pf1e:arg:races/kitsune', { altTraits: ['keen-kitsune'] });
  assert.deepEqual(['dex', 'int', 'cha', 'str'].map((ab) => fox.abilities[ab].score), [12, 12, 10, 8]);
});
