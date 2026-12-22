import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeCharacter } from '../../shared/pf1e/character.js';
import { CLASS_PROFICIENCY, RACE_LANGUAGES } from '../../shared/pf1e/proficiencies.js';

const cls = (slug, levels = 1) => ({ id: `pf1e:crb:classes/${slug}`, name: slug, levels, hitDie: 8 });
const weapon = (name) => ({ name, category: 'weapon', damageDice: '1d8', crit: '×2', equipped: true });
const sheet = ({ race = 'pf1e:crb:races/humans', classes = [cls('fighter')], items = [], feats = [], skills = {}, choices = {}, int = 10 } = {}) => computeCharacter({
  raceId: race, racialBonus: 'str', abilities: { str: 10, dex: 10, con: 10, int, wis: 10, cha: 10 },
  classes, skills, feats, items, choices,
});
const attack = (s, name) => s.attacks.find((a) => a.name === name);

test('classes’ proficiencies come from their rules', () => {
  assert.deepEqual(CLASS_PROFICIENCY['pf1e:crb:classes/bard'].weapons, ['Longsword', 'Rapier', 'Sap', 'Short sword', 'Shortbow', 'Whip']);
  assert.equal(CLASS_PROFICIENCY['pf1e:crb:classes/fighter'].tower, true);
  assert.equal(CLASS_PROFICIENCY['pf1e:crb:classes/wizard'].light, false);
  assert.equal(CLASS_PROFICIENCY['pf1e:crb:classes/rogue'].shields, false);
});

test('a weapon you aren’t proficient with takes −4 to hit', () => {
  const fighter = attack(sheet({ items: [weapon('Longsword')] }), 'Longsword');
  const wizard = attack(sheet({ classes: [cls('wizard')], items: [weapon('Longsword')] }), 'Longsword');
  // The fixture's classes have the same base attack bonus, so only the −4 differs.
  assert.equal(wizard.bonus, fighter.bonus - 4);
  assert.match(wizard.note, /not proficient/);
  assert.equal(attack(sheet({ classes: [cls('wizard')], items: [weapon('Quarterstaff')] }), 'Quarterstaff').proficient, undefined);
  // Martial Weapon Proficiency picks one weapon.
  const trained = attack(sheet({ classes: [cls('wizard')], items: [weapon('Longsword')], feats: [{ id: 'pf1e:crb:feats/martial-weapon-proficiency', choice: 'Longsword' }] }), 'Longsword');
  assert.equal(trained.proficient, undefined);
});

test('weapon familiarity: a dwarf’s battleaxe, and dwarven weapons as martial', () => {
  const DWARF = 'pf1e:crb:races/dwarves';
  assert.equal(attack(sheet({ race: DWARF, classes: [cls('wizard')], items: [weapon('Battleaxe')] }), 'Battleaxe').proficient, undefined);
  assert.equal(attack(sheet({ race: DWARF, items: [weapon('Dwarven waraxe')] }), 'Dwarven waraxe').proficient, undefined);
  assert.equal(attack(sheet({ items: [weapon('Dwarven waraxe')] }), 'Dwarven waraxe').proficient, false);
  // Traits that replace weapon familiarity take it away.
  assert.equal(attack(sheet({ race: DWARF, classes: [cls('wizard')], items: [weapon('Battleaxe')], choices: { altTraits: ['ancient-enmity'] } }), 'Battleaxe').proficient, undefined);
});

test('armor you aren’t proficient with puts its check penalty on attacks', () => {
  const shirt = { name: 'Chain shirt', category: 'armor', armorBonus: 4, maxDex: 4, armorCheck: -2, equipped: true };
  const plain = attack(sheet({ classes: [cls('wizard')], items: [weapon('Dagger')] }), 'Dagger');
  const armored = sheet({ classes: [cls('wizard')], items: [weapon('Dagger'), shirt] });
  assert.equal(attack(armored, 'Dagger').bonus, plain.bonus - 2);
  assert.ok(armored.warnings.some((w) => /Not proficient with Chain shirt/.test(w)));
  assert.equal(attack(sheet({ items: [weapon('Dagger'), shirt] }), 'Dagger').bonus, attack(sheet({ items: [weapon('Dagger')] }), 'Dagger').bonus);
});

test('languages: the race’s, bonus ones from Intelligence and Linguistics, and Druidic for druids', () => {
  assert.deepEqual(RACE_LANGUAGES['pf1e:crb:races/dwarves'].start, ['Common', 'Dwarven']);
  const dwarf = sheet({ race: 'pf1e:crb:races/dwarves', int: 14, choices: { languages: ['Giant', 'Elven', 'Orc'] } });
  // Elven isn't on the dwarf's list, so it isn't learned; Giant and Orc are.
  assert.deepEqual(dwarf.languages.known, ['Common', 'Dwarven', 'Giant', 'Orc']);
  assert.equal(dwarf.languages.slots, 2);
  const linguist = sheet({ race: 'pf1e:crb:races/dwarves', skills: { Linguistics: 1 }, choices: { languages: ['Elven'] } });
  assert.deepEqual(linguist.languages.known, ['Common', 'Dwarven', 'Elven']);
  assert.ok(sheet({ classes: [cls('druid')] }).languages.known.includes('Druidic'));
  assert.ok(sheet({ int: 12 }).languages.options.includes('Sylvan'));
  assert.ok(!sheet({ int: 12 }).languages.options.includes('Druidic'));
});

test('a trait that changes languages: Xenophobic dwarves learn none', () => {
  const s = sheet({ race: 'pf1e:crb:races/dwarves', int: 14, choices: { altTraits: ['xenophobic'], languages: ['Giant'] } });
  assert.deepEqual(s.languages.options, []);
  assert.ok(!s.languages.known.includes('Giant'));
});

test('a cleric is proficient with the favored weapon of the deity the player typed', async () => {
  const { computeCharacter } = await import('../../shared/pf1e/character.js');
  const { checkBuild } = await import('../../shared/pf1e/build.js');
  const make = (id, deity) => computeCharacter({
    raceId: 'pf1e:crb:races/humans', racialBonus: 'wis', abilities: { str: 12, dex: 12, con: 12, int: 10, wis: 14, cha: 10 },
    classes: [{ id, name: 'X', levels: 1, hitDie: 8 }], skills: {}, feats: [], choices: { deity },
    items: [{ id: 1, name: 'Longsword', category: 'weapon', damageDice: '1d8', crit: '19–20/×2', equipped: true }],
  });
  const deity = { name: 'The Lantern Bearer', weapon: 'Longsword' };
  assert.doesNotMatch(make('pf1e:crb:classes/cleric', deity).attacks[0].note || '', /not proficient/);
  assert.match(make('pf1e:crb:classes/cleric', null).attacks[0].note, /not proficient/);
  assert.match(make('pf1e:crb:classes/wizard', deity).attacks[0].note, /not proficient/);
  assert.deepEqual(make('pf1e:crb:classes/cleric', deity).deity, deity);
  assert.equal(typeof checkBuild, 'function');
});
