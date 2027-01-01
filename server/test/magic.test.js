import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeCharacter } from '../../shared/pf1e/character.js';
import { checkBuild } from '../../shared/pf1e/build.js';
import { SPELL_EFFECTS, effectOfSpell, resolveEffect, sumEffects, describeBonuses } from '../../shared/pf1e/magic.js';
import { USABLE_ITEMS } from '../../shared/pf1e/items.js';

const cls = (slug, extra) => ({ id: `pf1e:crb:classes/${slug}`, name: slug, skillRanksPerLevel: 2, ...extra });
const FIGHTER = cls('fighter', { hitDie: 'd10', bab: 'full', saves: { fortitude: 'good' } });
const WIZARD = cls('wizard', { hitDie: 'd6', bab: '1/2', saves: { will: 'good' }, spellStat: 'int', spellsPerDay: { 1: ['3', '1', '—'], 3: ['4', '2', '1'] } });
const SORCERER = cls('sorcerer', { hitDie: 'd6', bab: '1/2', spellStat: 'cha', spellsPerDay: { 1: ['3', '—'], 4: ['6', '3'] } });
const PALADIN = cls('paladin', { hitDie: 'd10', bab: 'full', spellStat: 'cha', spellsPerDay: { 5: ['1', '—'] } });
const scores = (extra) => ({ str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10, ...extra });
const make = (extra) => computeCharacter({ raceId: 'pf1e:crb:races/humans', racialBonus: 'con', abilities: scores(), classes: [{ ...FIGHTER, levels: 3 }], ...extra });
const B = (stat, type, value) => ({ stat, type, value });
const fx = (...bonuses) => ({ name: 'test', bonuses });
const CHAIN_SHIRT = { name: 'Chain shirt', category: 'armor', armorBonus: 4, maxDex: 4, armorCheck: -2 };
const LONGSWORD = { name: 'Longsword', category: 'weapon', damageDice: '1d8', crit: '19–20/×2' };
// Always rolls the middle of the die, so heals come out the same every time.
const middle = () => 0.5;

test('bonuses of the same type take the biggest; dodge, untyped and penalties add up', () => {
  const total = sumEffects([
    fx(B('str', 'enhancement', 4)), fx(B('str', 'enhancement', 2)), fx(B('str', 'morale', 2)),
    fx(B('ac', 'dodge', 1)), fx(B('ac', 'dodge', 1)), fx(B('ac', 'untyped', -2)), fx(B('ac', 'untyped', -1)),
  ]);
  assert.equal(total('str'), 4 + 2);
  assert.equal(total('ac'), 2 - 3);
  assert.equal(total('ac', ['dodge']), 2);
  assert.equal(total('ac', ['!dodge']), -3);
  assert.equal(total('wis'), 0);
});

test('mage armor and the shield spell don’t add to worn armor; shield of faith counts against touch attacks', () => {
  const plain = make({ items: [] });
  const armored = make({ items: [CHAIN_SHIRT] });
  const mageArmor = [{ bonuses: [B('ac', 'armor', 4)] }];
  assert.equal(make({ effects: mageArmor }).ac.total, plain.ac.total + 4);
  assert.equal(make({ items: [CHAIN_SHIRT], effects: mageArmor }).ac.total, armored.ac.total, 'the bigger armor bonus counts');
  const faith = make({ effects: [{ bonuses: [B('ac', 'deflection', 2)] }] });
  assert.equal(faith.ac.touch, plain.ac.touch + 2);
  assert.equal(faith.ac.flatFooted, plain.ac.flatFooted + 2);
  assert.equal(faith.cmd, plain.cmd + 2);
});

test('buffs change the numbers: bull’s strength, bear’s endurance, haste and rage', () => {
  const plain = make({ items: [LONGSWORD] });
  const bull = make({ items: [LONGSWORD], effects: [{ bonuses: [B('str', 'enhancement', 4)] }] });
  assert.equal(bull.abilities.str.score, 14);
  assert.equal(bull.attacks[0].bonus, plain.attacks[0].bonus + 2);
  assert.equal(bull.attacks[0].damage, '1d8+2');
  const bear = make({ effects: [{ bonuses: [B('con', 'enhancement', 4)] }] });
  assert.equal(bear.hp.max, plain.hp.max + 2 * 3, '+2 Con modifier at 3rd level');
  const haste = make({ items: [LONGSWORD], effects: [{ bonuses: SPELL_EFFECTS.haste.bonuses(5) }] });
  assert.equal(haste.speed, plain.speed + 30);
  assert.equal(haste.saves.reflex, plain.saves.reflex + 1);
  assert.equal(haste.ac.total, plain.ac.total + 1);
  assert.equal(haste.ac.flatFooted, plain.ac.flatFooted, 'dodge bonuses are lost when flat-footed');
  const rage = make({ effects: [{ bonuses: SPELL_EFFECTS.rage.bonuses(5) }] });
  assert.equal(rage.ac.total, plain.ac.total - 2);
  assert.equal(rage.saves.will, plain.saves.will + 1);
  const hero = make({ effects: [{ bonuses: SPELL_EFFECTS.heroism.bonuses(5) }] });
  assert.equal(hero.skills.find((k) => k.name === 'Climb').total, plain.skills.find((k) => k.name === 'Climb').total + 2);
});

test('casting rolls healing and temporary HP, with caps and caster level scaling', () => {
  const clw = resolveEffect(effectOfSpell('pf1e:crb:spells/cure-light-wounds'), 1, middle);
  assert.deepEqual(clw.heal, { amount: 5 + 1, text: '1d8 (5) + 1' });
  assert.equal(clw.lasting, null);
  assert.equal(resolveEffect(SPELL_EFFECTS['cure-light-wounds'], 9, middle).heal.amount, 5 + 5, 'max +5');
  assert.equal(resolveEffect(SPELL_EFFECTS.heal, 20, middle).heal.amount, 150);
  const fl = resolveEffect(SPELL_EFFECTS['false-life'], 3, middle);
  assert.equal(fl.temp.amount, 6 + 3);
  assert.equal(fl.lasting.duration, '3 hours');
  assert.deepEqual(resolveEffect(SPELL_EFFECTS.barkskin, 9).lasting.bonuses, [B('ac', 'natural', 4)]);
  assert.deepEqual(resolveEffect(SPELL_EFFECTS['shield-of-faith'], 12).lasting.bonuses, [B('ac', 'deflection', 4)]);
  assert.equal(resolveEffect(SPELL_EFFECTS['divine-favor'], 2).lasting.bonuses[0].value, 1);
  assert.equal(resolveEffect(SPELL_EFFECTS['mage-armor'], 1).lasting.duration, '1 hour');
  assert.equal(describeBonuses(SPELL_EFFECTS.rage.bonuses(1)), '+2 morale STR, +2 morale CON, +1 morale Will, −2 AC');
  assert.equal(effectOfSpell('pf1e:crb:spells/fireball'), null);
});

test('every usable item names a spell the sheet can apply, or says what it does', () => {
  for (const [id, item] of Object.entries(USABLE_ITEMS)) {
    if (item.spell) assert.ok(SPELL_EFFECTS[item.spell], `${id} casts ${item.spell}`);
    else assert.ok(item.thrown || item.lasting || item.note, `${id} does something`);
    if (item.spell) assert.ok(!SPELL_EFFECTS[item.spell].self, `${id}: personal spells can’t be potions or wands`);
  }
});

test('prepared casters use up prepared copies; spontaneous casters use up slots', () => {
  const book = [
    { id: 1, classId: WIZARD.id, spellId: 'pf1e:crb:spells/magic-missile', name: 'Magic Missile', level: 1, prepared: 2, cast: 1 },
    { id: 2, classId: WIZARD.id, spellId: 'pf1e:crb:spells/shield', name: 'Shield', level: 1, prepared: 1, cast: 0 },
  ];
  const [wiz] = make({ abilities: scores({ int: 16 }), classes: [{ ...WIZARD, levels: 3 }], spellbook: book }).spells;
  const first = wiz.levels.find((l) => l.level === 1);
  assert.equal(wiz.spontaneous, false);
  assert.deepEqual([first.slots, first.prepared, first.used, first.left], [2 + 1, 3, 1, 2]);
  assert.deepEqual(first.spells.map((s) => s.name), ['Magic Missile', 'Shield']);

  const used = { [SORCERER.id]: { 1: 4 } };
  const [sorc] = make({ abilities: scores({ cha: 14 }), classes: [{ ...SORCERER, levels: 4 }], spellSlotsUsed: used }).spells;
  assert.equal(sorc.spontaneous, true);
  // Cantrips come first, cast at will, though the sorcerer table starts at 1st level.
  assert.deepEqual(sorc.levels.map((l) => [l.level, l.slots, l.used, l.left]), [[0, 0, 0, 0], [1, 6 + 1, 4, 3], [2, 3 + 1, 0, 4]]);
  assert.equal(sorc.levels[0].dc, 10 + 2);
});

test('paladins and rangers cast at their class level minus 3', () => {
  const [pal] = make({ abilities: scores({ cha: 14 }), classes: [{ ...PALADIN, levels: 5 }] }).spells;
  assert.equal(pal.casterLevel, 2);
  assert.equal(pal.concentration, 2 + 2);
});

test('builds keep how many of an item you carry, wand charges and which usable item it is', () => {
  const build = (item) => ({
    name: 'Tamsin', raceId: 'pf1e:crb:races/humans', racialBonus: 'con', abilities: scores(),
    classes: [{ id: FIGHTER.id, levels: 1 }], skills: {}, feats: [], items: [item],
  });
  const check = (item) => checkBuild(build(item), { [FIGHTER.id]: FIGHTER }).problems;
  assert.deepEqual(check({ name: 'Potion of cure light wounds', category: 'gear', quantity: 3, useId: 'potion-clw' }), []);
  assert.deepEqual(check({ name: 'Wand of cure light wounds', category: 'gear', charges: 37, useId: 'wand-clw' }), []);
  assert.match(check({ name: 'Mystery', category: 'gear', useId: 'nope' }).join(), /unknown usable item/);
  assert.match(check({ name: 'Arrows', category: 'gear', quantity: 0 }).join(), /carry from 1/);
  assert.match(check({ name: 'Wand', category: 'gear', charges: 51 }).join(), /charges must be/);
});
