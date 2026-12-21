import { test } from 'node:test';
import assert from 'node:assert/strict';
import { priceItem, spellPrice } from '../../shared/pf1e/itemPricing.js';
import { buildCreature, cleanCreature, creatureEntry, suggestCreature, targetsFor } from '../../shared/pf1e/monsterCreation.js';
import { npcCr, npcGear, npcScores } from '../../shared/pf1e/npc.js';
import { parseMonster } from '../../shared/pf1e/monster.js';

test('magic item prices match the Core Rulebook’s own examples', () => {
  const p = (item) => priceItem(item).price;
  assert.equal(p({ category: 'gear', slot: 'ring', bonuses: [{ stat: 'ac', type: 'deflection', value: 3 }] }), 18000); // ring of protection +3
  assert.equal(p({ category: 'gear', bonuses: [{ stat: 'saves', type: 'resistance', value: 5 }] }), 25000); // cloak of resistance +5
  assert.equal(p({ category: 'gear', bonuses: [{ stat: 'dex', type: 'enhancement', value: 2 }] }), 4000); // belt of incredible dexterity +2
  assert.equal(p({ category: 'gear', bonuses: [{ stat: 'ac', type: 'natural', value: 1 }] }), 2000); // amulet of natural armor +1
  assert.equal(p({ category: 'gear', bonuses: [{ stat: 'ac', type: 'insight', value: 1 }], slotless: true }), 5000); // dusty rose ioun stone
  assert.equal(p({ category: 'gear', spellResistance: 21 }), 90000); // mantle of spell resistance
  assert.equal(p({ category: 'weapon', basePrice: 15, enhancement: 1 }), 2315); // +1 longsword
  assert.equal(p({ category: 'armor', basePrice: 150, enhancement: 1 }), 1300); // +1 chainmail
  assert.equal(spellPrice({ level: 1, cl: 1, activation: 'potion' }).gp, 50); // potion of cure light wounds
  assert.equal(spellPrice({ level: 3, cl: 5, activation: 'wand' }).gp, 11250); // wand of fireball
  assert.equal(spellPrice({ level: 3, cl: 5, activation: 'scroll' }).gp, 375); // scroll of haste
  assert.equal(spellPrice({ level: 0, cl: 1, activation: 'potion' }).gp, 25); // a 0-level spell counts as half
  assert.equal(spellPrice({ level: 4, cl: 7, activation: 'wand', componentGp: 250 }).gp, 21000 + 12500); // wand of stoneskin
});

test('what making an item takes', () => {
  const r = priceItem({ category: 'gear', slot: 'ring', bonuses: [{ stat: 'ac', type: 'deflection', value: 2 }] });
  assert.deepEqual([r.price, r.cost, r.feat, r.casterLevel, r.dc, r.days], [8000, 4000, 'Forge Ring', 6, 11, 8]);
  const sword = priceItem({ category: 'weapon', basePrice: 15, enhancement: 1 });
  assert.deepEqual([sword.cost, sword.feat, sword.casterLevel, sword.days], [1315, 'Craft Magic Arms and Armor', 3, 2]);
  // Two abilities: the cheaper one costs 1.5 times as much.
  assert.equal(priceItem({ category: 'gear', bonuses: [{ stat: 'saves', type: 'resistance', value: 1 }, { stat: 'ac', type: 'deflection', value: 1 }] }).price, 2000 + 1500);
});

test('a creature built from the Bestiary’s tables matches the Bestiary’s wolf', () => {
  const wolf = buildCreature({
    cr: '1', type: 'animal', size: 'Medium', hd: 2, abilities: { str: 13, dex: 15, con: 15, int: 2, wis: 12, cha: 6 },
    goodSaves: ['fortitude', 'reflex'], naturalArmor: 2, attacks: [{ name: 'Bite', count: 1, dice: '1d6', ability: 'str', natural: true }],
  });
  assert.deepEqual([wolf.hp, wolf.ac, wolf.touch, wolf.flat, wolf.saves.fortitude, wolf.saves.reflex, wolf.saves.will, wolf.cmb, wolf.cmd],
    [13, 14, 12, 12, 5, 5, 1, 2, 14]);
  assert.deepEqual([wolf.attacks[0].toHit, wolf.attacks[0].dice], [2, '1d6+1']);
  assert.equal(wolf.xp, 400);
  assert.ok(wolf.checks.every((c) => c.target != null));
});

test('suggestions come from the tables, and the stat block works in the fight tracker', () => {
  const s = suggestCreature({ cr: '5', type: 'magical beast', size: 'Large' });
  assert.equal(s.hd, 6);
  assert.deepEqual([s.abilities.str, s.abilities.dex, s.abilities.con], [18, 8, 14]);
  assert.deepEqual(targetsFor('5'), { hp: 55, ac: 18, highAttack: 10, lowAttack: 7, damageHigh: 20, damageLow: 15, primaryDc: 15, secondaryDc: 11, goodSave: 8, poorSave: 4 });
  const { creature } = cleanCreature({ ...s, name: 'Cinder Hound' });
  const { data, bodyHtml } = creatureEntry(creature);
  const m = parseMonster(data);
  const built = buildCreature(creature);
  assert.deepEqual([m.hp, m.ac, m.cr], [built.hp, built.ac, '5']);
  assert.match(bodyHtml, /Cinder Hound — CR 5/);
  assert.equal(cleanCreature({ ...s, name: '' }).problem, 'Give the creature a name.');
  assert.equal(cleanCreature({ ...s, name: 'X', attacks: [{ name: 'Bite', dice: 'lots' }] }).problem, 'Attack damage should look like 1d8.');
});

test('NPCs: Core Rulebook ability scores, CR and gear', () => {
  assert.deepEqual(npcScores('melee', true), { str: 15, dex: 13, con: 14, int: 10, wis: 12, cha: 8 });
  assert.deepEqual(npcScores('skill', false), { str: 10, dex: 12, con: 11, int: 13, wis: 8, cha: 9 });
  assert.equal(npcCr([{ id: 'pf1e:crb:classes/warrior', levels: 1 }]), '1/3');
  assert.equal(npcCr([{ id: 'pf1e:crb:classes/expert', levels: 5 }]), '3');
  assert.equal(npcCr([{ id: 'pf1e:crb:classes/fighter', levels: 1 }]), '1/2');
  assert.equal(npcCr([{ id: 'pf1e:crb:classes/rogue', levels: 6 }]), '5');
  assert.equal(npcGear(1, false).total, 260);
  assert.equal(npcGear(1, true).total, 390); // a heroic NPC uses the next row
  assert.equal(npcGear(20, false).magic, 35000);
});
