// Shape changes: the forms of beast shape, elemental body and plant shape (which wild shape uses), and enlarge and
// reduce person. Each form sets the character's size and gives its bonuses, from the Core Rulebook's spell text.

export const SIZE_ORDER = ['Fine', 'Diminutive', 'Tiny', 'Small', 'Medium', 'Large', 'Huge', 'Gargantuan', 'Colossal'];
const b = (stat, type, value) => ({ stat, type, value });
const size = (stat, value) => b(stat, 'size', value);
const na = (value) => b('ac', 'natural', value);

// [key, name, size, bonuses, note]
const ANIMALS = [
  ['small-animal', 'Small animal', 'Small', [size('dex', 2), na(1)], 'beast shape I'],
  ['medium-animal', 'Medium animal', 'Medium', [size('str', 2), na(2)], 'beast shape I'],
  ['tiny-animal', 'Tiny animal', 'Tiny', [size('dex', 4), size('str', -2), na(1)], 'beast shape II'],
  ['large-animal', 'Large animal', 'Large', [size('str', 4), size('dex', -2), na(4)], 'beast shape II'],
  ['diminutive-animal', 'Diminutive animal', 'Diminutive', [size('dex', 6), size('str', -4), na(1)], 'beast shape III'],
  ['huge-animal', 'Huge animal', 'Huge', [size('str', 6), size('dex', -4), na(6)], 'beast shape III'],
];
const ELEMENTS = {
  // Elemental body I to IV: Small, Medium, Large, Huge.
  air: [[size('dex', 2), na(2)], [size('dex', 4), na(3)], [size('str', 2), size('dex', 4), na(4)], [size('str', 4), size('dex', 6), na(4)]],
  earth: [[size('str', 2), na(4)], [size('str', 4), na(5)], [size('str', 6), size('dex', -2), size('con', 2), na(6)], [size('str', 8), size('dex', -2), size('con', 4), na(6)]],
  fire: [[size('dex', 2), na(2)], [size('dex', 4), na(3)], [size('dex', 4), size('con', 2), na(4)], [size('dex', 6), size('con', 4), na(4)]],
  water: [[size('con', 2), na(4)], [size('con', 4), na(5)], [size('str', 2), size('dex', -2), size('con', 6), na(6)], [size('str', 4), size('dex', -2), size('con', 8), na(6)]],
};
const ELEMENT_NOTES = {
  air: 'fly 60 ft. (perfect), darkvision 60 ft., whirlwind',
  earth: 'darkvision 60 ft., earth glide',
  fire: 'darkvision 60 ft., resist fire 20, vulnerable to cold, burn',
  water: 'swim 60 ft., darkvision 60 ft., vortex, breathe water',
};
const PLANTS = [
  ['small-plant', 'Small plant', 'Small', [size('con', 2), na(2)], 'plant shape I'],
  ['medium-plant', 'Medium plant', 'Medium', [size('str', 2), b('con', 'enhancement', 2), na(2)], 'plant shape I'],
  ['large-plant', 'Large plant', 'Large', [size('str', 4), size('con', 2), na(4)], 'plant shape II'],
  ['huge-plant', 'Huge plant', 'Huge', [size('str', 8), size('dex', -2), size('con', 4), na(6)], 'plant shape III'],
];
const SIZES4 = ['Small', 'Medium', 'Large', 'Huge'];
const ROMAN = ['I', 'II', 'III', 'IV'];

const form = ([key, name, sz, bonuses, spell]) => ({ value: key, label: `${name} (${spell})`, size: sz, bonuses });
const elemental = (el, i) => ({
  value: `${SIZES4[i].toLowerCase()}-${el}-elemental`, label: `${SIZES4[i]} ${el} elemental (elemental body ${ROMAN[i]})`,
  size: SIZES4[i], bonuses: ELEMENTS[el][i], note: ELEMENT_NOTES[el].replace('fly 60', i === 3 ? 'fly 120' : 'fly 60'),
});

/**
 * The forms a druid's wild shape reaches at this druid level: animals (beast shape I at 4th, II at 6th, III at 8th),
 * elementals (elemental body I at 6th to IV at 12th) and plants (plant shape I at 8th to III at 12th).
 */
export function wildShapeForms(lv) {
  const animals = ANIMALS.slice(0, lv >= 8 ? 6 : lv >= 6 ? 4 : 2).map(form);
  const tier = lv >= 12 ? 4 : lv >= 10 ? 3 : lv >= 8 ? 2 : lv >= 6 ? 1 : 0;
  const elementals = Object.keys(ELEMENTS).flatMap((el) => Array.from({ length: tier }, (_, i) => elemental(el, i)));
  const plants = PLANTS.slice(0, lv >= 12 ? 4 : lv >= 10 ? 3 : lv >= 8 ? 2 : 0).map(form);
  return [...animals, ...elementals, ...plants];
}

/** A shifter's wild shape works as beast shape II: Tiny to Large animals. */
export const shifterForms = () => ANIMALS.slice(0, 4).map(form);

/** The character's size with shape changes on: a form sets it, and enlarge or reduce person moves it a step. */
export function bodySize(raceSize = 'Medium', effects = []) {
  const set = effects.map((e) => e.ability?.size).find(Boolean);
  const step = effects.reduce((n, e) => n + (Number(e.ability?.sizeStep) || 0), 0);
  const at = SIZE_ORDER.indexOf(set || raceSize);
  return SIZE_ORDER[Math.max(0, Math.min(SIZE_ORDER.length - 1, (at < 0 ? 4 : at) + step))];
}
