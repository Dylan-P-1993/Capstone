// Every armor, shield and weapon, with the numbers the sheet needs. The lists themselves are in gearList.js.
// `entryId` links each item to its full rules text.
import { ARMOR_LIST, WEAPON_LIST } from './gearList.js';
import { FIREARM_LIST } from './firearms.js';

const UE_ARMOR = 'pf1e:ue:rules/arms-and-armor/armor/armor-and-shields/';
const UE_WEAPONS = 'pf1e:ue:rules/arms-and-armor/weapons/weapon-descriptions/';
const CRB_ARMOR = 'pf1e:crb:rules/equipment/armor/armor-descriptions/';
const CRB_WEAPONS = 'pf1e:crb:rules/equipment/weapons/weapon-descriptions/';

// The first armor and weapons keep their old keys and Core Rulebook entries, so saved characters still match.
const OLD_KEYS = {
  Padded: 'padded', Leather: 'leather', 'Studded leather': 'studded-leather', 'Chain shirt': 'chain-shirt', Hide: 'hide',
  'Scale mail': 'scale-mail', Chainmail: 'chainmail', Breastplate: 'breastplate', 'Splint mail': 'splint-mail',
  'Banded mail': 'banded-mail', 'Half-plate': 'half-plate', 'Full plate': 'full-plate', Buckler: 'buckler',
  'Light wooden shield': 'shield/light-wooden', 'Light steel shield': 'shield/light-steel',
  'Heavy wooden shield': 'shield/heavy-wooden', 'Heavy steel shield': 'shield/heavy-steel', 'Tower shield': 'shield/tower',
};
const OLD_WEAPONS = {
  Dagger: 'dagger', 'Light mace': 'mace', 'Short sword': 'shortsword', Handaxe: 'handaxe', Club: 'club', 'Heavy mace': 'mace/heavy',
  Morningstar: 'morningstar', Longsword: 'longsword', Rapier: 'rapier', Scimitar: 'scimitar', Battleaxe: 'battleaxe',
  Warhammer: 'warhammer', Flail: 'flail', 'Dwarven waraxe': 'waraxe/dwarven', 'Bastard sword': 'sword/bastard',
  Quarterstaff: 'quarterstaff', Spear: 'spear', Longspear: 'longspear', Greatsword: 'greatsword', Greataxe: 'greataxe',
  Greatclub: 'greatclub', Falchion: 'falchion', Glaive: 'glaive', Halberd: 'halberd', 'Light crossbow': 'crossbow/light',
  'Heavy crossbow': 'crossbow/heavy', Shortbow: 'shortbow', Longbow: 'longbow', Sling: 'sling',
};

// "Lamellar (horn)" -> "lamellar-horn", so armor that shares a rules entry still has its own key.
const slug = (name) => name.toLowerCase().replace(/[()]/g, '').replace(/[^a-z0-9]+/g, '-');

const armorItem = ([name, weight, armorBonus, maxDex, armorCheck, spellFailure, price, entry]) => {
  const old = OLD_KEYS[name];
  const category = weight === 'shield' ? 'shield' : 'armor';
  return {
    key: old || `${category}/${slug(name)}`, name, category, armorBonus, maxDex, armorCheck, spellFailure, price,
    ...(category === 'armor' ? { weight } : {}), entryId: old ? CRB_ARMOR + old : UE_ARMOR + entry,
  };
};
const ALL_ARMOR = ARMOR_LIST.map(armorItem);
export const ARMOR = ALL_ARMOR.filter((a) => a.category === 'armor');
export const SHIELDS = ALL_ARMOR.filter((a) => a.category === 'shield');

// Weapons that aren't light but work with Weapon Finesse anyway.
export const FINESSE = ['Rapier', 'Whip', 'Spiked chain', 'Elven curve blade'];

export const WEAPONS = WEAPON_LIST.map(([name, proficiency, kind, damageDice, crit, price, groups, entry]) => {
  const old = OLD_WEAPONS[name];
  return {
    key: old || `weapon/${entry}`, name, category: 'weapon', proficiency, damageDice, crit, price, groups: groups ? groups.split(' ') : [],
    ranged: kind === 'ranged', twoHanded: kind === 'two', finessable: kind === 'light' || FINESSE.includes(name),
    entryId: old ? CRB_WEAPONS + old : UE_WEAPONS + entry,
  };
});

// Firearms are exotic ranged weapons that hit touch AC within their first range increment and can misfire.
export const FIREARMS = FIREARM_LIST.map(([name, damageDice, crit, price, range, misfire, capacity, two, entry]) => ({
  key: `weapon/firearm/${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, name, category: 'weapon', proficiency: 'exotic', damageDice, crit, price,
  groups: ['firearms'], ranged: true, twoHanded: two, finessable: false, entryId: entry, firearm: { range, misfire, capacity },
}));
WEAPONS.push(...FIREARMS);
export const EQUIPMENT = [...ARMOR, ...SHIELDS, ...WEAPONS];

/** Gear split up for menus: armor by weight, then shields, then weapons by proficiency. [label, items] */
export const GEAR_GROUPS = {
  armor: [['Light armor', ARMOR.filter((a) => a.weight === 'light')], ['Medium armor', ARMOR.filter((a) => a.weight === 'medium')], ['Heavy armor', ARMOR.filter((a) => a.weight === 'heavy')]],
  shield: [['Shields', SHIELDS]],
  weapon: [['Simple weapons', WEAPONS.filter((w) => w.proficiency === 'simple')], ['Martial weapons', WEAPONS.filter((w) => w.proficiency === 'martial')], ['Exotic weapons', WEAPONS.filter((w) => w.proficiency === 'exotic')]],
};
export const findEquipment = (key) => EQUIPMENT.find((e) => e.key === key);

// Small weapons deal less damage (Core Rulebook Table 6-5).
const SMALL_DAMAGE = { '1d2': '1', '1d3': '1d2', '1d4': '1d3', '1d6': '1d4', '1d8': '1d6', '1d10': '1d8', '1d12': '1d10', '2d4': '1d6', '2d6': '1d10' };
export const smallDamage = (dice) => SMALL_DAMAGE[dice] || dice;
// A size up or down from there, for shape changes and enlarge person (Core Rulebook Table 6-5 and the size increase steps).
const BIGGER = { 1: '1d2', '1d2': '1d3', '1d3': '1d4', '1d4': '1d6', '1d6': '1d8', '1d8': '2d6', '1d10': '2d8', '1d12': '3d6', '2d4': '2d6', '2d6': '3d6',
  '2d8': '3d8', '2d10': '4d8', '3d6': '4d6', '3d8': '4d8', '4d6': '6d6', '4d8': '6d8', '6d6': '8d6', '6d8': '8d8', '8d6': '12d6', '8d8': '12d8' };
const SMALLER = { ...SMALL_DAMAGE, '2d8': '2d6', '2d10': '2d8', '3d6': '2d6', '3d8': '2d8', '4d6': '3d6', '4d8': '3d8', '6d6': '4d6', '6d8': '4d8',
  '8d6': '6d6', '8d8': '6d8', '12d6': '8d6', '12d8': '8d8' };
const ORDER = ['Fine', 'Diminutive', 'Tiny', 'Small', 'Medium', 'Large', 'Huge', 'Gargantuan', 'Colossal'];
/** A Medium weapon's damage dice for a creature of this size (or dice for size from, moved to size). */
export function damageForSize(dice, size = 'Medium', from = 'Medium') {
  let out = dice;
  const steps = ORDER.indexOf(size) - ORDER.indexOf(from);
  for (let i = 0; i < Math.abs(steps) && out; i++) out = (steps > 0 ? BIGGER : SMALLER)[out] || out;
  return out;
}

export const WEAPON_GROUP_NAMES = {
  axes: 'Axes', bows: 'Bows', close: 'Close', crossbows: 'Crossbows', double: 'Double weapons', flails: 'Flails',
  hammers: 'Hammers', 'heavy-blades': 'Heavy blades', 'light-blades': 'Light blades', monk: 'Monk weapons',
  polearms: 'Polearms', spears: 'Spears', thrown: 'Thrown weapons',
};

/** The armor in the equipment list with this name, so saved armor can be matched back to its weight. */
export const armorWeight = (item) => ARMOR.find((a) => a.name === item?.name)?.weight || 'light';
/** A weapon's training groups, matched by name. */
export const weaponGroups = (item) => WEAPONS.find((w) => w.name === item?.name)?.groups || [];

// Medium and heavy armor slow most characters down (Core Rulebook, Table 6-6).
export const slowedSpeed = (speed) => (speed >= 30 ? speed - 10 : speed > 5 ? speed - 5 : speed);
