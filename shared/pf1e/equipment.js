// Core Rulebook armor, shields and common weapons, with the numbers the sheet needs.
// `entryId` links each item to its full rules text.
const ARMOR_IDS = 'pf1e:crb:rules/equipment/armor/armor-descriptions/';
const WEAPON_IDS = 'pf1e:crb:rules/equipment/weapons/weapon-descriptions/';

// [name, slug, armor bonus, max Dex (null = none), armor check penalty]
export const ARMOR = [
  ['Padded', 'padded', 1, 8, 0],
  ['Leather', 'leather', 2, 6, 0],
  ['Studded leather', 'studded-leather', 3, 5, -1],
  ['Chain shirt', 'chain-shirt', 4, 4, -2],
  ['Hide', 'hide', 4, 4, -3],
  ['Scale mail', 'scale-mail', 5, 3, -4],
  ['Chainmail', 'chainmail', 6, 2, -5],
  ['Breastplate', 'breastplate', 6, 3, -4],
  ['Splint mail', 'splint-mail', 7, 0, -7],
  ['Banded mail', 'banded-mail', 7, 1, -6],
  ['Half-plate', 'half-plate', 8, 0, -7],
  ['Full plate', 'full-plate', 9, 1, -6],
].map(([name, slug, armorBonus, maxDex, armorCheck]) => ({
  key: slug, name, category: 'armor', armorBonus, maxDex, armorCheck, entryId: ARMOR_IDS + slug,
}));

export const SHIELDS = [
  ['Buckler', 'buckler', 1, null, -1],
  ['Light wooden shield', 'shield/light-wooden', 1, null, -1],
  ['Light steel shield', 'shield/light-steel', 1, null, -1],
  ['Heavy wooden shield', 'shield/heavy-wooden', 2, null, -2],
  ['Heavy steel shield', 'shield/heavy-steel', 2, null, -2],
  ['Tower shield', 'shield/tower', 4, 2, -10],
].map(([name, slug, armorBonus, maxDex, armorCheck]) => ({
  key: slug, name, category: 'shield', armorBonus, maxDex, armorCheck, entryId: ARMOR_IDS + slug,
}));

// [name, slug, Medium damage, critical, kind]
// kind: light (can be finessed), one (one-handed), two (two-handed), ranged
export const WEAPONS = [
  ['Dagger', 'dagger', '1d4', '19–20/×2', 'light'],
  ['Light mace', 'mace', '1d6', '×2', 'light'],
  ['Short sword', 'shortsword', '1d6', '19–20/×2', 'light'],
  ['Handaxe', 'handaxe', '1d6', '×3', 'light'],
  ['Club', 'club', '1d6', '×2', 'one'],
  ['Heavy mace', 'mace/heavy', '1d8', '×2', 'one'],
  ['Morningstar', 'morningstar', '1d8', '×2', 'one'],
  ['Longsword', 'longsword', '1d8', '19–20/×2', 'one'],
  ['Rapier', 'rapier', '1d6', '18–20/×2', 'finesse'],
  ['Scimitar', 'scimitar', '1d6', '18–20/×2', 'one'],
  ['Battleaxe', 'battleaxe', '1d8', '×3', 'one'],
  ['Warhammer', 'warhammer', '1d8', '×3', 'one'],
  ['Flail', 'flail', '1d8', '×2', 'one'],
  ['Dwarven waraxe', 'waraxe/dwarven', '1d10', '×3', 'one'],
  ['Bastard sword', 'sword/bastard', '1d10', '19–20/×2', 'one'],
  ['Quarterstaff', 'quarterstaff', '1d6', '×2', 'two'],
  ['Spear', 'spear', '1d8', '×3', 'two'],
  ['Longspear', 'longspear', '1d8', '×3', 'two'],
  ['Greatsword', 'greatsword', '2d6', '19–20/×2', 'two'],
  ['Greataxe', 'greataxe', '1d12', '×3', 'two'],
  ['Greatclub', 'greatclub', '1d10', '×2', 'two'],
  ['Falchion', 'falchion', '2d4', '18–20/×2', 'two'],
  ['Glaive', 'glaive', '1d10', '×3', 'two'],
  ['Halberd', 'halberd', '1d10', '×3', 'two'],
  ['Light crossbow', 'crossbow/light', '1d8', '19–20/×2', 'ranged'],
  ['Heavy crossbow', 'crossbow/heavy', '1d10', '19–20/×2', 'ranged'],
  ['Shortbow', 'shortbow', '1d6', '×3', 'ranged'],
  ['Longbow', 'longbow', '1d8', '×3', 'ranged'],
  ['Sling', 'sling', '1d4', '×2', 'ranged'],
].map(([name, slug, damageDice, crit, kind]) => ({
  key: slug, name, category: 'weapon', damageDice, crit,
  ranged: kind === 'ranged', twoHanded: kind === 'two', finessable: kind === 'light' || kind === 'finesse',
  entryId: WEAPON_IDS + slug,
}));

export const EQUIPMENT = [...ARMOR, ...SHIELDS, ...WEAPONS];
export const findEquipment = (key) => EQUIPMENT.find((e) => e.key === key);

// Small weapons deal less damage (Core Rulebook Table 6-5).
const SMALL_DAMAGE = { '1d2': '1', '1d3': '1d2', '1d4': '1d3', '1d6': '1d4', '1d8': '1d6', '1d10': '1d8', '1d12': '1d10', '2d4': '1d6', '2d6': '1d10' };
export const smallDamage = (dice) => SMALL_DAMAGE[dice] || dice;
