// Special materials for weapons, armor and shields (Core Rulebook and Ultimate Equipment): what each can be made of,
// what the sheet changes for it, and notes for what it can't track, like getting past damage reduction.
import { itemAbilities } from './specialAbilities.js';

// for: the kinds of item it can be. masterwork: it always counts as masterwork.
export const MATERIALS = {
  masterwork: { name: 'Masterwork', for: ['weapon', 'armor', 'shield'], masterwork: true },
  adamantine: { name: 'Adamantine', for: ['weapon', 'armor', 'shield'], masterwork: true, weaponNote: 'ignores hardness under 20; gets past DR/adamantine' },
  mithral: { name: 'Mithral', for: ['weapon', 'armor', 'shield'], masterwork: true, weaponNote: 'counts as silver against DR/silver' },
  'cold-iron': { name: 'Cold iron', for: ['weapon'], weaponNote: 'gets past DR/cold iron' },
  silver: { name: 'Alchemical silver', for: ['weapon'], damage: -1, weaponNote: 'gets past DR/silver' },
  darkwood: { name: 'Darkwood', for: ['weapon', 'shield'], masterwork: true },
  dragonhide: { name: 'Dragonhide', for: ['armor', 'shield'], masterwork: true },
};

/** The materials an item of this kind can be made of, as [key, name] pairs. */
export const materialsFor = (category) => Object.entries(MATERIALS).filter(([, m]) => m.for.includes(category)).map(([k, m]) => [k, m.name]);

/** True if this material is one an item of this kind can be made of (or none at all). */
export const isMaterialFor = (material, category) => material == null || material === '' || Boolean(MATERIALS[material]?.for.includes(category));

const lowerFirst = (s) => s.charAt(0).toLowerCase() + s.slice(1);

/**
 * An item's name with its material and enhancement, like "+1 adamantine katana" or "Mithral chain shirt".
 * The +1 is only added to core gear (which links to the rules), and never twice if the name already has it.
 */
// A +1 flaming keen longsword: its abilities go between the bonus and the name.
export function materialName(item) {
  const m = MATERIALS[item?.material];
  let name = item?.name || '';
  if (m && !(item.material === 'masterwork' && item.enhancement)) name = `${m.name} ${lowerFirst(name)}`;
  const powers = itemAbilities(item).map((a) => a.short).join(' ');
  if (powers) name = `${powers} ${lowerFirst(name)}`;
  if (item?.enhancement > 0 && item.entryId && !/^\+/.test(item.name)) name = `+${item.enhancement} ${lowerFirst(name)}`;
  return name;
}

const LIGHTER = { heavy: 'medium', medium: 'light', light: 'light' };
const ADAMANTINE_DR = { light: 1, medium: 2, heavy: 3 };

/**
 * Armor or a shield with its material worked in: { armorCheck, maxDex, weight, dr }.
 * Masterwork takes 1 off the check penalty, darkwood shields 2 and mithral 3 (never below 0). Mithral also adds 2 to
 * max Dex and counts as one weight lighter. Adamantine armor gives DR 1/—, 2/— or 3/— by weight.
 */
export function materialArmor(item, weight) {
  const m = MATERIALS[item?.material];
  let armorCheck = item?.armorCheck || 0;
  let maxDex = item?.maxDex ?? null;
  let newWeight = weight;
  let dr = null;
  // Magic armor and shields are always masterwork, so they get the masterwork 1 off their check penalty too.
  if (m || item?.enhancement > 0) {
    const better = item.material === 'mithral' ? 3 : item.material === 'darkwood' ? 2 : m?.masterwork || item.enhancement > 0 ? 1 : 0;
    armorCheck = Math.min(0, armorCheck + better);
    if (item.material === 'mithral') {
      if (maxDex != null) maxDex += 2;
      if (weight) newWeight = LIGHTER[weight];
    }
    if (item.material === 'adamantine' && item.category === 'armor') dr = ADAMANTINE_DR[weight] || 1;
  }
  return { armorCheck, maxDex, weight: newWeight, dr };
}

/** A weapon's material: +1 to hit if masterwork and not magic, a damage change, and a note. */
export function materialWeapon(item) {
  const m = MATERIALS[item?.material];
  if (!m) return { attack: 0, damage: 0, note: null };
  return { attack: m.masterwork && !item.enhancement ? 1 : 0, damage: m.damage || 0, note: m.weaponNote || null };
}

// What a material adds to the price of core gear, in gp, where it doesn't depend on the item's weight.
const WEAPON_PRICE = { masterwork: 300, adamantine: 3000 };
const ARMOR_PRICE = {
  masterwork: { light: 150, medium: 150, heavy: 150, shield: 150 },
  adamantine: { light: 5000, medium: 10000, heavy: 15000, shield: 5000 },
  mithral: { light: 1000, medium: 4000, heavy: 9000, shield: 1000 },
};

/**
 * A magic weapon's or armor's price on top of the item: +1 to +5 enhancement costs 2,000 gp × bonus² for weapons and
 * 1,000 gp × bonus² for armor and shields, plus the masterwork cost unless its material already counts as masterwork.
 */
export function enhancementPrice(item, enhancement, material) {
  if (!enhancement) return 0;
  const mw = MATERIALS[material]?.masterwork ? 0 : item.category === 'weapon' ? 300 : 150;
  return (item.category === 'weapon' ? 2000 : 1000) * enhancement * enhancement + mw;
}

/** The price of core gear made of a material, in gp. Materials priced by weight keep the base price. */
export function materialPrice(price, item, material) {
  if (!MATERIALS[material]) return price;
  if (item.category === 'weapon') {
    if (material === 'cold-iron') return price * 2;
    if (material === 'silver') return price + (item.twoHanded ? 180 : 90);
    return price + (WEAPON_PRICE[material] || 0);
  }
  if (material === 'dragonhide') return price * 2;
  return price + (ARMOR_PRICE[material]?.[item.category === 'shield' ? 'shield' : item.weight] || 0);
}
