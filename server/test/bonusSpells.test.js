// Spells a class is given on top of its list: bloodlines, domains, schools, archetypes and prestige classes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { borrowCount, grantLevel, prepareProblem, spellsAt } from '../../shared/pf1e/bonusSpells.js';
import { ARCHETYPE_SPELLS, readSpellList, withArchetypeCasting } from '../../shared/pf1e/archetypeSpells.js';
import { classChoices, classOptionProblems, missingChoices, withFeatPicks } from '../../shared/pf1e/classOptions.js';
import { PRESTIGE_CASTING, prestigeRaises } from '../../shared/pf1e/prestigeCasting.js';
import { computeCharacter } from '../../shared/pf1e/character.js';
import { OPTION_DATA } from '../src/lib/optionSpellData.js';
import { borrowLevel, spellGrants } from '../src/lib/spellGrants.js';
import { forgetSpellNames, spellKey } from '../src/lib/spiritMagic.js';
import { CLASS_OPTIONS_FILE, EXTRA_FILES, readRuleBatches, RULES_FILE } from '../src/db/seedRules.js';

const HUMAN = 'pf1e:crb:races/humans';
const WIZ = 'pf1e:crb:classes/wizard';
const SOR = 'pf1e:crb:classes/sorcerer';
const CLE = 'pf1e:crb:classes/cleric';
const abilities = { str: 10, dex: 10, con: 10, int: 16, wis: 16, cha: 16 };
const TABLE = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [i + 1, ['4', String(Math.min(4, i + 1)), i > 1 ? '2' : '—', i > 3 ? '1' : '—']]));
const caster = (id, name, levels, more = {}) => ({ id, name, levels, hitDie: 'd6', bab: '1/2', saves: {}, classSkills: [], spellStat: id === WIZ ? 'int' : id === CLE ? 'wis' : 'cha', spellsPerDay: TABLE, ...more });
const prestige = (slug, name, levels, book = 'crb') => ({ id: `pf1e:${book}:classes/${slug}`, name, levels, hitDie: 'd10', bab: 'full', saves: {}, classSkills: [], prestige: true });
const sheetOf = (classes, more = {}) => computeCharacter({ raceId: HUMAN, abilities, classes, ...more });

test('every bonus spell, archetype spell and prestige class is in the library', async () => {
  const names = new Set();
  const classes = new Set();
  for (const file of [RULES_FILE, CLASS_OPTIONS_FILE, ...EXTRA_FILES()]) {
    for await (const batch of readRuleBatches(file)) for (const r of batch) {
      if (r.kind === 'spell') names.add(spellKey(r.name));
      if (r.kind === 'class') classes.add(r.id.split('/').pop());
    }
  }
  const missing = [];
  const check = (name, where) => { if (!names.has(spellKey(name))) missing.push(`${where}: ${name}`); };
  for (const [id, levels] of Object.entries(OPTION_DATA.options)) for (const s of levels.flat()) if (s) check(s.split('|')[0], id);
  for (const [element, levels] of Object.entries(OPTION_DATA.elements)) for (const s of Object.values(levels).flat()) check(s, element);
  for (const [key, rule] of Object.entries(ARCHETYPE_SPELLS)) {
    const lists = [rule.swap, rule.only, rule.known, rule.list, rule.spirit, ...(rule.convert || []), ...(rule.borrow || []).map((b) => b.names)];
    for (const l of lists) if (typeof l === 'string') for (const s of readSpellList(l)) check(s.name, key);
  }
  assert.deepEqual(missing, []);
  for (const slug of Object.keys(PRESTIGE_CASTING)) assert.ok(classes.has(slug), slug);
});

test('given spells join the picked ones, each once', () => {
  const book = [{ id: 7, classId: SOR, spellId: 'a', name: 'Shield', level: 1, prepared: 0, cast: 0 }, { id: 8, classId: SOR, spellId: 'old', name: 'Old', level: 1, prepared: 0, cast: 0, source: 'granted' }];
  const grants = { spells: [{ level: 1, spellId: 'a', name: 'Shield', from: 'Arcane' }, { level: 1, spellId: 'b', name: 'Identify', from: 'Arcane' }, { level: 2, spellId: 'c', name: 'Invisibility', from: 'Arcane' }] };
  const out = spellsAt(SOR, 1, book, grants);
  assert.deepEqual(out.map((s) => [s.id, s.name, s.granted, Boolean(s.given)]), [['1~b', 'Identify', 'Arcane', true], [7, 'Shield', 'Arcane', false]]);
});

test('domain and school slots only take their own spells, and an opposition school costs two', () => {
  const lvl = { perDay: 2, domain: 1 };
  const s = (prepared, more = {}) => ({ prepared, ...more });
  assert.equal(prepareProblem(lvl, [s(2), s(1, { slot: 'domain' })]), null);
  assert.match(prepareProblem(lvl, [s(3)]), /last slot only takes a domain spell/);
  assert.match(prepareProblem(lvl, [s(2, { slot: 'domain' })]), /only goes in a domain slot/);
  assert.equal(prepareProblem(lvl, [s(3, { slot: 'any' })]), null);
  assert.match(prepareProblem(lvl, [s(1, { cost: 2 }), s(1)], 'school'), /last slot only takes a school spell/);
  assert.match(prepareProblem(lvl, [s(4)]), /only 3 slots/);
});

test('bonus spells come at the class’s own levels, and picks from other lists are counted', () => {
  assert.deepEqual([1, 2, 9].map((n) => grantLevel(SOR, n)), [3, 5, 19]);
  assert.deepEqual([1, 2].map((n) => grantLevel('x/oracle', n)), [2, 4]);
  assert.deepEqual([1, 4].map((n) => grantLevel('x/bloodrager', n)), [7, 16]);
  const at = { levels: 7, mods: { cha: 3 }, ownStat: 'wis', spellLevels: 4 };
  assert.equal(borrowCount({ stat: 'cha' }, at), 3);
  assert.equal(borrowCount({ stat: 'cha' }, { ...at, mods: { cha: -1 } }), 1);
  assert.equal(borrowCount({ at: [3, 6, 9] }, at), 2);
  assert.equal(borrowCount({}, at), null);
  const spell = { id: 'f', key: 'fireball', name: 'Fireball', levels: { wizard: 3, magus: 3 }, school: 'evocation', subschool: '', descriptors: ['fire'] };
  assert.equal(borrowLevel({ key: 'x', lists: ['wizard'] }, spell), 3);
  assert.equal(borrowLevel({ key: 'x', lists: ['wizard'], schools: ['illusion'] }, spell), null);
  assert.equal(borrowLevel({ key: 'x', lists: ['cleric'] }, spell), null);
});

test('a sorcerer gets bloodline spells two levels behind, and a specialist wizard a school slot', async () => {
  const row = (name, school, levels) => ({ id: `s:${name}`, name, summary: '', school, subschool: '', descriptors: [], save: null, levels: Object.entries(levels).map(([list, level]) => ({ list, level })) });
  const db = { query: async () => ({ rows: [row('Mage Armor', 'conjuration', { sorcerer: 1, wizard: 1 }), row('Resist Energy', 'abjuration', { sorcerer: 2, wizard: 2 }), row('Charm Person', 'enchantment', { wizard: 1 }), row('Magic Missile', 'evocation', { wizard: 1 })] }) };
  forgetSpellNames();
  try {
    const draconic = Object.keys(OPTION_DATA.options).find((k) => /sorcerer.*draconic$/.test(k));
    const bloodline = [{ key: 'bloodline', label: 'Bloodline', path: true, slots: [{ level: 1 }], options: [{ id: draconic, name: 'Draconic', features: [] }] }];
    const choices = { classOptions: { [SOR]: { bloodline: [draconic] } } };
    const given = async (levels) => (await spellGrants(db, [caster(SOR, 'Sorcerer', levels, { optionGroups: bloodline })], choices))[SOR].spells.map((s) => s.name);
    assert.deepEqual(await given(2), []);
    assert.deepEqual(await given(3), ['Mage Armor']);
    assert.deepEqual(await given(5), ['Mage Armor', 'Resist Energy']);

    const pick = (key, id, name, more) => ({ key, label: key, slots: [{ level: 1 }], options: [{ id, name, features: [], ...more }] });
    const optionGroups = [pick('school', 'ev', 'Evocation School', { school: 'evocation' }), pick('opposition', 'en', 'Enchantment')];
    const spellbook = ['Charm Person', 'Magic Missile'].map((name, i) => ({ id: i, classId: WIZ, spellId: `s:${name}`, name, level: 1, prepared: 0, cast: 0 }));
    const g = (await spellGrants(db, [caster(WIZ, 'Wizard', 3, { optionGroups })], { classOptions: { [WIZ]: { school: ['ev'], opposition: ['en'] } } }, { spellbook }))[WIZ];
    assert.deepEqual([g.slots.domain, g.slots.word, spellbook[0].cost, spellbook[1].slot], [1, 'school', 2, 'any']);
  } finally {
    forgetSpellNames();
  }
});

test('an archetype can change the ability, table and way a class casts', () => {
  const MAGUS = 'pf1e:um:classes/magus';
  const arch = { id: 'pf1e:acg:archetypes/magus/eldritch-scion', name: 'Eldritch Scion', features: [] };
  const cls = { id: MAGUS, name: 'Magus', levels: 5, spellStat: 'int', spellsPerDay: TABLE, archetypes: [arch] };
  const bard = { 5: ['4', '2'] };
  const out = withArchetypeCasting(cls, { archetypes: { [MAGUS]: [arch.id] } }, { 'pf1e:crb:classes/bard': bard });
  assert.deepEqual([out.spellStat, out.castStyle, out.spellsPerDay], ['cha', 'known', bard]);
  assert.equal(withArchetypeCasting(cls, {}).spellStat, 'int');
});

test('an eldritch knight raises the one arcane class, for slots and caster level', () => {
  const s = sheetOf([caster(WIZ, 'Wizard', 5), prestige('eldritch-knight', 'Eldritch Knight', 4)]).spells[0];
  assert.equal(s.casterLevel, 8);
  assert.deepEqual(s.math.casterLevel.parts, [['Wizard caster level', 5], ['Eldritch Knight', 3]]);
  assert.match(s.levels[1].slotsMath.parts[0][0], /^Wizard 8 table \(5 \+ 3 from Eldritch Knight\)$/);
  // Its first level raises nothing, and a divine class isn't raised.
  assert.equal(sheetOf([caster(WIZ, 'Wizard', 5), prestige('eldritch-knight', 'Eldritch Knight', 1)]).spells[0].casterLevel, 5);
  assert.equal(sheetOf([caster(CLE, 'Cleric', 5), prestige('eldritch-knight', 'Eldritch Knight', 4)]).spells[0].casterLevel, 5);
});

test('a mystic theurge raises two classes, and a loremaster with two asks which', () => {
  const both = [caster(WIZ, 'Wizard', 3), caster(CLE, 'Cleric', 3)];
  assert.deepEqual(sheetOf([...both, prestige('mystic-theurge', 'Mystic Theurge', 4)]).spells.map((s) => s.casterLevel), [7, 7]);
  const lore = prestige('loremaster', 'Loremaster', 3);
  const classes = [...both, lore];
  const cls = withFeatPicks(classes, [])[2];
  const [g] = classChoices(cls, {});
  assert.deepEqual([g.key, g.slots.length, g.options.map((o) => o.name)], ['raises', 3, ['Wizard', 'Cleric']]);
  assert.equal(missingChoices(cls, {}).length, 1);
  assert.deepEqual(prestigeRaises(classes, {}), {});
  // One pick covers the levels after it, and each level can go to either class.
  const pick = (ids) => ({ classOptions: { [lore.id]: { raises: ids } } });
  assert.equal(missingChoices(cls, pick([WIZ])).length, 0);
  assert.equal(prestigeRaises(classes, pick([WIZ]))[WIZ].levels, 3);
  const split = prestigeRaises(classes, pick([WIZ, CLE, WIZ]));
  assert.deepEqual([split[WIZ].levels, split[CLE].levels], [2, 1]);
  assert.deepEqual(classOptionProblems(withFeatPicks(classes, []), pick([WIZ, CLE, WIZ])), []);
  assert.equal(classOptionProblems(withFeatPicks(classes, []), pick([SOR])).length, 1);
});

test('optional raises wait for a pick, and Prestigious Spellcaster makes up a level', () => {
  const usher = prestige('mortal-usher', 'Mortal Usher', 4, 'extra');
  const classes = [caster(WIZ, 'Wizard', 5), usher];
  assert.deepEqual(prestigeRaises(classes, {}), {});
  assert.deepEqual(missingChoices(withFeatPicks(classes, [])[1], {}), []);
  const r = prestigeRaises(classes, { classOptions: { [usher.id]: { raises: [WIZ] } } })[WIZ];
  assert.deepEqual([r.levels, r.full], [2, 2]);
  const feat = { id: 'pf1e:extra:feats/prestigious-spellcaster' };
  const ek = [caster(WIZ, 'Wizard', 5), prestige('eldritch-knight', 'Eldritch Knight', 4)];
  assert.equal(prestigeRaises(ek, {}, [feat])[WIZ].levels, 4);
  assert.equal(prestigeRaises(ek, {}, [feat, feat])[WIZ].levels, 4, 'only one level of it was missing');
});
