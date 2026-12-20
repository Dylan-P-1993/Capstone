// Core Rulebook magic items you wear, with the bonuses they add to the sheet and their prices in gp.
// They go on a sheet as gear with bonuses, the same way a GM's homebrew worn items do.
const CRB = 'pf1e:crb:rules/magic-items/';
const PLUS = ['', '+1', '+2', '+3', '+4', '+5', '+6', '+7', '+8'];
const ABILITY = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' };

const list = [];
// The slot each group is worn in (see slots.js).
const SLOT_OF = { Cloaks: 'shoulders', Rings: 'ring', Amulets: 'neck', Bracers: 'wrists', Belts: 'belt', Headbands: 'headband' };
const add = (key, name, group, price, bonuses, entry, slot = SLOT_OF[group]) => list.push({ key, name, group, price, bonuses, slot, entryId: CRB + entry });

// Items with a +1 to +5 (or more) bonus, priced at the bonus squared times a base price.
for (let n = 1; n <= 5; n++) {
  add(`cloak-of-resistance-${n}`, `Cloak of resistance ${PLUS[n]}`, 'Cloaks', 1000 * n * n, [{ stat: 'saves', type: 'resistance', value: n }], 'wondrous-items/cloak-of-resistance');
  add(`ring-of-protection-${n}`, `Ring of protection ${PLUS[n]}`, 'Rings', 2000 * n * n, [{ stat: 'ac', type: 'deflection', value: n }], 'rings/ring-of-protection');
  add(`amulet-of-natural-armor-${n}`, `Amulet of natural armor ${PLUS[n]}`, 'Amulets', 2000 * n * n, [{ stat: 'ac', type: 'natural', value: n }], 'wondrous-items/amulet-of-natural-armor');
}
for (let n = 1; n <= 8; n++) {
  add(`bracers-of-armor-${n}`, `Bracers of armor ${PLUS[n]}`, 'Bracers', 1000 * n * n, [{ stat: 'ac', type: 'armor', value: n }], 'wondrous-items/bracers-of-armor');
}

// Belts and headbands: +2, +4 or +6 to one, two or three abilities.
const ONE = { 2: 4000, 4: 16000, 6: 36000 };
const TWO = { 2: 10000, 4: 40000, 6: 90000 };
const THREE = { 2: 16000, 4: 64000, 6: 144000 };
const boost = (abs, n) => abs.map((ab) => ({ stat: ab, type: 'enhancement', value: n }));
const both = (abs) => abs.map((ab) => ABILITY[ab]).join(' and ');
for (const n of [2, 4, 6]) {
  for (const [ab, name, entry] of [
    ['str', 'Belt of giant strength', 'belt-of-giant-strength'], ['dex', 'Belt of incredible dexterity', 'belt-of-incredible-dexterity'],
    ['con', 'Belt of mighty constitution', 'belt-of-mighty-constitution'],
  ]) add(`${entry}-${n}`, `${name} +${n}`, 'Belts', ONE[n], boost([ab], n), `wondrous-items/${entry}`);
  for (const pair of [['str', 'dex'], ['str', 'con'], ['dex', 'con']]) {
    add(`belt-of-physical-might-${pair.join('-')}-${n}`, `Belt of physical might +${n} (${both(pair)})`, 'Belts', TWO[n], boost(pair, n), 'wondrous-items/belt-of-physical-might');
  }
  add(`belt-of-physical-perfection-${n}`, `Belt of physical perfection +${n}`, 'Belts', THREE[n], boost(['str', 'dex', 'con'], n), 'wondrous-items/belt-of-physical-perfection');

  for (const [ab, name, entry] of [
    ['int', 'Headband of vast intelligence', 'headband-of-vast-intelligence'], ['wis', 'Headband of inspired wisdom', 'headband-of-inspired-wisdom'],
    ['cha', 'Headband of alluring charisma', 'headband-of-alluring-charisma'],
  ]) add(`${entry}-${n}`, `${name} +${n}`, 'Headbands', ONE[n], boost([ab], n), `wondrous-items/${entry}`);
  for (const pair of [['int', 'wis'], ['int', 'cha'], ['wis', 'cha']]) {
    add(`headband-of-mental-prowess-${pair.join('-')}-${n}`, `Headband of mental prowess +${n} (${both(pair)})`, 'Headbands', TWO[n], boost(pair, n), 'wondrous-items/headband-of-mental-prowess');
  }
  add(`headband-of-mental-superiority-${n}`, `Headband of mental superiority +${n}`, 'Headbands', THREE[n], boost(['int', 'wis', 'cha'], n), 'wondrous-items/headband-of-mental-superiority');
}

add('stone-of-good-luck', 'Stone of good luck (luckstone)', 'Other worn items', 20000,
  [{ stat: 'saves', type: 'luck', value: 1 }, { stat: 'skills', type: 'luck', value: 1 }], 'wondrous-items/stone-of-good-luck', 'slotless');
add('boots-of-striding-and-springing', 'Boots of striding and springing', 'Other worn items', 5500,
  [{ stat: 'speed', type: 'enhancement', value: 10 }], 'wondrous-items/boots-of-striding-and-springing', 'feet');
add('ioun-stone-dusty-rose-prism', 'Ioun stone, dusty rose prism', 'Other worn items', 5000,
  [{ stat: 'ac', type: 'insight', value: 1 }], 'wondrous-items/ioun-stones', 'slotless');

export const MAGIC_ITEMS = Object.fromEntries(list.map((i) => [i.key, i]));

/** The magic items in groups for menus: [group, items]. */
export const MAGIC_GROUPS = [...new Set(list.map((i) => i.group))].map((g) => [g, list.filter((i) => i.group === g)]);

/** A magic item as a sheet item: gear with bonuses, worn. Null if the key isn't one. */
export function magicItem(key) {
  const m = MAGIC_ITEMS[key];
  if (!m) return null;
  return {
    name: m.name, category: 'gear', bonuses: m.bonuses, entryId: m.entryId, equipped: true, slot: m.slot,
    priceCp: m.price * 100, enhancement: 0, description: '', unknownName: '',
  };
}
