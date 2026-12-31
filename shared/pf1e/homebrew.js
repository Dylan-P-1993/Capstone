// Homebrew items a GM makes, and core items described the same way, so both work everywhere on the sheet:
// weapons in Attacks, armor and shields in AC, worn gear's bonuses like a spell's, and usable items with a Use button.
import { USABLE_ITEMS, whatItDoes } from './items.js';
import { SPELL_EFFECTS, describeBonuses } from './magic.js';
import { findEquipment } from './equipment.js';
import { MATERIALS, enhancementPrice, isMaterialFor, materialArmor, materialPrice } from './materials.js';
import { SLOT_KINDS } from './slots.js';
import { cleanSpecial } from './specialAbilities.js';
import { SKILLS } from './skillNames.js';

export const ITEM_CATEGORIES = ['weapon', 'armor', 'shield', 'gear'];
// What worn gear can add to, and the bonus types the stacking rules know.
export const BONUS_STATS = {
  ac: 'AC', attack: 'Attack', damage: 'Damage', saves: 'All saves', fortitude: 'Fortitude', reflex: 'Reflex', will: 'Will',
  initiative: 'Initiative', skills: 'All skills', speed: 'Speed (ft.)',
  // One skill, like a cloak of elvenkind's Stealth.
  ...Object.fromEntries(SKILLS.map((n) => [`skill:${n}`, n])),
  str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma',
};
export const BONUS_TYPES = ['enhancement', 'deflection', 'resistance', 'natural', 'armor', 'shield', 'dodge', 'competence',
  'insight', 'luck', 'morale', 'sacred', 'profane', 'untyped'];
// How a usable item is used, and the verb on its button.
export const USE_KINDS = {
  spell: 'Casts a spell (potion, wand or scroll)',
  thrown: 'Thrown splash weapon',
  lasting: 'Lasting effect with a note',
  note: 'Just a note when used',
};
export const USE_VERBS = ['Drink', 'Use', 'Use a charge', 'Read', 'Throw', 'Apply', 'Eat'];
/** The spells an item can cast, as [id, name] pairs: the ones the sheet knows how to apply. */
export const ITEM_SPELLS = Object.keys(SPELL_EFFECTS).sort()
  .map((id) => [id, id.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase())]);

const whole = (n) => Number.isInteger(n);
const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const DICE = /^\d{1,2}(d\d{1,3})?$/;

/** Checks how a usable item is used. Returns { use } in the same shape as the core list, or { problem }. */
export function cleanUse(raw) {
  if (raw == null) return { use: null };
  const verb = USE_VERBS.includes(raw.verb) ? raw.verb : 'Use';
  if (raw.spell !== undefined) {
    if (!SPELL_EFFECTS[raw.spell]) return { problem: 'Pick a spell the sheet knows how to apply.' };
    const cl = Number(raw.cl);
    if (!whole(cl) || cl < 1 || cl > 20) return { problem: 'Caster level must be from 1 to 20.' };
    return { use: { verb, spell: raw.spell, cl } };
  }
  if (raw.thrown !== undefined) {
    const dice = raw.thrown?.dice ? String(raw.thrown.dice) : null;
    if (dice && !DICE.test(dice)) return { problem: 'Damage should look like 1d6.' };
    const note = text(raw.note, 200);
    return { use: { verb: 'Throw', thrown: { dice, kind: text(raw.thrown?.kind, 20) || 'untyped' }, ...(note && { note }) } };
  }
  if (raw.lasting !== undefined) {
    const note = text(raw.lasting?.note, 200);
    const duration = text(raw.lasting?.duration, 60);
    if (!note || !duration) return { problem: 'Say what the effect does and how long it lasts.' };
    return { use: { verb, lasting: { note, duration } } };
  }
  const note = text(raw.note, 200);
  if (!note) return { problem: 'Say what happens when it’s used.' };
  return { use: { verb, note } };
}

/** Checks a list of worn bonuses like [{ stat: 'ac', type: 'deflection', value: 1 }]. */
export function cleanBonuses(raw) {
  if (raw == null) return { bonuses: [] };
  if (!Array.isArray(raw) || raw.length > 8) return { problem: 'An item can give up to 8 bonuses.' };
  const bonuses = [];
  for (const b of raw) {
    const value = Number(b?.value);
    const limit = b?.stat === 'speed' ? 60 : 10;
    if (!BONUS_STATS[b?.stat] || !BONUS_TYPES.includes(b?.type)) return { problem: 'Each bonus needs something to add to and a bonus type.' };
    if (!whole(value) || value === 0 || Math.abs(value) > limit) return { problem: `${BONUS_STATS[b.stat]} bonus must be from −${limit} to ${limit}, and not 0.` };
    bonuses.push({ stat: b.stat, type: b.type, value });
  }
  return { bonuses };
}

/**
 * Checks an item a GM made and fills in what it leaves out. Returns { item } or { problem }.
 * The item has the same fields a character's item has, plus description, price and the name it shows before it's identified.
 */
export function cleanItem(raw) {
  const r = raw || {};
  const name = text(r.name, 100);
  if (!name) return { problem: 'Give the item a name.' };
  if (!ITEM_CATEGORIES.includes(r.category)) return { problem: 'Pick what kind of item it is.' };
  const num = (v, fallback = 0) => (v === undefined || v === null || v === '' ? fallback : Number(v));
  const item = {
    name, category: r.category,
    description: text(r.description, 2000), unknownName: text(r.unknownName, 100),
    priceCp: num(r.priceCp), enhancement: num(r.enhancement),
  };
  if (!whole(item.priceCp) || item.priceCp < 0 || item.priceCp > 100000000) return { problem: 'Price must be 0 or more.' };
  if (!whole(item.enhancement) || item.enhancement < -5 || item.enhancement > 10) return { problem: 'Enhancement must be from −5 to +10.' };
  // Its weight in pounds, for carrying capacity. Left out, it weighs nothing.
  if (r.pounds !== undefined && r.pounds !== null && r.pounds !== '') {
    const w = Number(r.pounds);
    if (!Number.isFinite(w) || w < 0 || w > 10000) return { problem: 'Weight must be 0 or more pounds.' };
    item.pounds = Math.round(w * 100) / 100;
  }

  if (r.category === 'weapon') {
    item.damageDice = String(r.damageDice ?? '').trim();
    if (!DICE.test(item.damageDice)) return { problem: 'Weapon damage should look like 1d8.' };
    item.crit = text(r.crit, 12) || '×2';
    item.ranged = Boolean(r.ranged);
    item.twoHanded = !item.ranged && Boolean(r.twoHanded);
    item.attackAbility = ['str', 'dex'].includes(r.attackAbility) ? r.attackAbility : item.ranged ? 'dex' : 'str';
  }
  if (r.category === 'armor' || r.category === 'shield') {
    item.armorBonus = num(r.armorBonus);
    item.armorCheck = num(r.armorCheck);
    item.maxDex = num(r.maxDex, null);
    if (!whole(item.armorBonus) || item.armorBonus < 0 || item.armorBonus > 20) return { problem: 'Armor bonus must be from 0 to 20.' };
    if (!whole(item.armorCheck) || item.armorCheck < -20 || item.armorCheck > 0) return { problem: 'Armor check penalty must be from −20 to 0.' };
    if (item.maxDex !== null && (!whole(item.maxDex) || item.maxDex < 0 || item.maxDex > 20)) return { problem: 'Max Dex must be from 0 to 20, or blank for none.' };
  }
  // Where gear is worn, like a ring or the head (see slots.js). Left out, it can be worn anywhere or just carried.
  if (r.slot && r.category === 'gear') {
    if (!(r.slot in SLOT_KINDS)) return { problem: 'Pick a slot from the list.' };
    item.slot = r.slot;
  }
  if (r.material && r.category !== 'gear') {
    if (!isMaterialFor(r.material, r.category)) return { problem: `A ${r.category} can’t be made of that.` };
    item.material = r.material;
  }
  if (r.category !== 'gear') {
    const sp = cleanSpecial(r.special, r.category, item.enhancement);
    if (sp.problem) return sp;
    if (sp.special.length) item.special = sp.special;
  }
  const bonuses = cleanBonuses(r.bonuses);
  if (bonuses.problem) return bonuses;
  item.bonuses = bonuses.bonuses;
  if (r.category === 'gear') {
    const use = cleanUse(r.customUse);
    if (use.problem) return use;
    item.customUse = use.use;
    const charges = num(r.charges, null);
    if (charges !== null && (!whole(charges) || charges < 1 || charges > 50)) return { problem: 'Charges must be from 1 to 50, or blank.' };
    item.charges = item.customUse ? charges : null;
  }
  return { item };
}

/** A core potion, wand or alchemical item, described like a homebrew item. Null if it isn't one. */
export function coreUsable(useId) {
  const known = USABLE_ITEMS[useId];
  if (!known) return null;
  return { name: known.name, category: 'gear', useId, charges: known.charges ?? null, priceCp: known.price * 100, description: '', unknownName: '', enhancement: 0, bonuses: [] };
}

/** A core weapon, armor or shield, described like a homebrew item, maybe of a special material and +1 to +5. Null if it isn’t one. */
export function coreEquipment(key, material = null, enhancement = 0) {
  const e = findEquipment(key);
  if (!e) return null;
  if (!Number.isInteger(enhancement) || enhancement < 0 || enhancement > 5) return { problem: 'Enhancement must be from +0 to +5.' };
  if (material && !isMaterialFor(material, e.category)) return { problem: `A ${e.name.toLowerCase()} can’t be made of ${MATERIALS[material]?.name.toLowerCase() || 'that'}.` };
  const { key: _key, groups: _groups, finessable: _finessable, weight: _weight, price, proficiency: _proficiency, spellFailure: _spellFailure, ...item } = e;
  return {
    ...item, enhancement, priceCp: Math.round((materialPrice(price || 0, e, material) + enhancementPrice(e, enhancement, material)) * 100), ...(material && { material }), description: '', unknownName: '', bonuses: [],
    ...(e.category === 'weapon' && { attackAbility: e.ranged ? 'dex' : 'str' }),
  };
}

/** How an item on a sheet is used: the core item's rules, or the homebrew item's own. Null if it can't be used. */
export const usableOf = (item) => (item?.useId ? USABLE_ITEMS[item.useId] ?? null : item?.customUse ?? null);

/** An item's numbers in a few words, like "1d8 19–20/×2, +1" or "+5 armor AC, max Dex 3, check −2". charges: false leaves out charges. */
export function describeItem(item, { charges = true } = {}) {
  const parts = [];
  const plus = (n) => (n > 0 ? `+${n}` : String(n).replace('-', '−'));
  if (item.category === 'weapon') {
    const dice = [item.damageDice, item.crit].filter(Boolean).join(' ');
    parts.push([dice, item.enhancement ? plus(item.enhancement) : '', item.ranged ? 'ranged' : item.twoHanded ? 'two-handed' : ''].filter(Boolean).join(', '));
  }
  if (item.category === 'armor' || item.category === 'shield') {
    const ac = (item.armorBonus || 0) + (item.enhancement || 0);
    const bits = [`${plus(ac)} ${item.category} AC`];
    // After its material and masterwork: mithral's higher max Dex, a lower check penalty.
    const { maxDex, armorCheck } = materialArmor(item, null);
    if (maxDex != null) bits.push(`max Dex ${maxDex}`);
    if (armorCheck) bits.push(`check ${plus(armorCheck)}`);
    parts.push(bits.join(', '));
  }
  if (item.bonuses?.length) parts.push(`${describeBonuses(item.bonuses)} while worn`);
  const use = usableOf(item);
  if (use) parts.push(whatItDoes(use));
  if (charges && item.charges != null) parts.push(`${item.charges} charge${item.charges === 1 ? '' : 's'}`);
  return parts.filter(Boolean).join(' · ');
}
