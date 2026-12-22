// Animal companions, familiars and eidolons: their stats worked out from their master's level, as the books' tables say.
import { ANIMAL_LIST } from './animalCompanions.js';
import { SKILLS } from './skillNames.js';

const mod = (score) => (score == null ? 0 : Math.floor((score - 10) / 2));
const plus = (n) => (n >= 0 ? `+${n}` : `${n}`);
const ABILITIES = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

export const COMPANION_KINDS = { animal: 'Animal companion', familiar: 'Familiar', eidolon: 'Eidolon' };

// Classes whose levels count for each kind, and how many levels they're behind (a ranger's companion is 3 levels behind).
export const COMPANION_CLASSES = {
  animal: { druid: 0, hunter: 0, cavalier: 0, samurai: 0, ranger: -3, cleric: -3, inquisitor: -3 },
  familiar: { wizard: 0, witch: 0, sorcerer: 0, shaman: 0, arcanist: 0 },
  eidolon: { summoner: 0, 'summoner-unchained': 0 },
};

// Table: Animal Companion Base Statistics (Core Rulebook), one row per druid level.
// [HD, BAB, Fort/Ref, Will, skill ranks, feats, natural armor, Str/Dex bonus, bonus tricks, special]
const ANIMAL_TABLE = [
  [2, 1, 3, 0, 2, 1, 0, 0, 1, 'link, share spells'], [3, 2, 3, 1, 3, 2, 0, 0, 1], [3, 2, 3, 1, 3, 2, 2, 1, 2, 'evasion'],
  [4, 3, 4, 1, 4, 2, 2, 1, 2, 'ability score increase'], [5, 3, 4, 1, 5, 3, 2, 1, 2], [6, 4, 5, 2, 6, 3, 4, 2, 3, 'devotion'],
  [6, 4, 5, 2, 6, 3, 4, 2, 3], [7, 5, 5, 2, 7, 4, 4, 2, 3], [8, 6, 6, 2, 8, 4, 6, 3, 4, 'ability score increase, multiattack'],
  [9, 6, 6, 3, 9, 5, 6, 3, 4], [9, 6, 6, 3, 9, 5, 6, 3, 4], [10, 7, 7, 3, 10, 5, 8, 4, 5], [11, 8, 7, 3, 11, 6, 8, 4, 5],
  [12, 9, 8, 4, 12, 6, 8, 4, 5, 'ability score increase'], [12, 9, 8, 4, 12, 6, 10, 5, 6, 'improved evasion'],
  [13, 9, 8, 4, 13, 7, 10, 5, 6], [14, 10, 9, 4, 14, 7, 10, 5, 6], [15, 11, 9, 5, 15, 8, 12, 6, 7], [15, 11, 9, 5, 15, 8, 12, 6, 7],
  [16, 12, 10, 5, 16, 8, 12, 6, 7, 'ability score increase'],
];

// Table: Eidolon Base Statistics (Advanced Player's Guide), one row per summoner level.
// [HD, BAB, good saves, bad save, skill ranks, feats, armor bonus, Str/Dex bonus, evolution pool, max attacks, special]
const EIDOLON_TABLE = [
  [1, 1, 2, 0, 4, 1, 0, 0, 3, 3, 'darkvision, link, share spells'], [2, 2, 3, 0, 8, 1, 2, 1, 4, 3, 'evasion'],
  [3, 3, 3, 1, 12, 2, 2, 1, 5, 3], [3, 3, 3, 1, 12, 2, 2, 1, 7, 4], [4, 4, 4, 1, 16, 2, 4, 2, 8, 4, 'ability score increase'],
  [5, 5, 4, 1, 20, 3, 4, 2, 9, 4, 'devotion'], [6, 6, 5, 2, 24, 3, 6, 3, 10, 4], [6, 6, 5, 2, 24, 3, 6, 3, 11, 4],
  [7, 7, 5, 2, 28, 4, 6, 3, 13, 5, 'multiattack'], [8, 8, 6, 2, 32, 4, 8, 4, 14, 5, 'ability score increase'],
  [9, 9, 6, 3, 36, 5, 8, 4, 15, 5], [9, 9, 6, 3, 36, 5, 10, 5, 16, 5], [10, 10, 7, 3, 40, 5, 10, 5, 17, 5],
  [11, 11, 7, 3, 44, 6, 10, 5, 19, 6, 'improved evasion'], [12, 12, 8, 4, 48, 6, 12, 6, 20, 6, 'ability score increase'],
  [12, 12, 8, 4, 48, 6, 12, 6, 21, 6], [13, 13, 8, 4, 52, 7, 14, 7, 22, 6], [14, 14, 9, 4, 56, 7, 14, 7, 23, 6],
  [15, 15, 9, 5, 60, 8, 14, 7, 25, 7], [15, 15, 9, 5, 60, 8, 16, 8, 26, 7],
];

// Table: Familiar (Core Rulebook), by pairs of master levels: [natural armor adjustment, Int, new special].
const FAMILIAR_TABLE = [
  [1, 6, 'alertness, improved evasion, share spells, empathic link'], [2, 7, 'deliver touch spells'], [3, 8, 'speak with master'],
  [4, 9, 'speak with animals of its kind'], [5, 10], [6, 11, 'spell resistance'], [7, 12, 'scry on familiar'], [8, 13], [9, 14], [10, 15],
];

// The Core Rulebook's familiars, from the Bestiary. saves are the listed totals.
// master: what the familiar gives its master: a bonus on one skill, a save or hit points, or a note.
export const FAMILIARS = [
  { key: 'bat', name: 'Bat', size: 'Diminutive', speed: '5 ft., fly 40 ft. (good)', natural: 0, attacks: 'bite (1d3)', scores: [1, 15, 6, 2, 14, 5], saves: [0, 4, 2], feats: ['Weapon Finesse'], skills: { Fly: 16, Perception: 6 }, senses: 'blindsense 20 ft., low-light vision', master: { stat: 'skill:Fly', value: 3, text: '+3 on Fly checks' } },
  { key: 'cat', name: 'Cat', size: 'Tiny', speed: '30 ft.', natural: 0, attacks: '2 claws (1d2), bite (1d3)', scores: [3, 15, 8, 2, 12, 7], saves: [1, 4, 1], feats: ['Weapon Finesse'], skills: { Climb: 6, Perception: 5, Stealth: 14 }, senses: 'low-light vision, scent', master: { stat: 'skill:Stealth', value: 3, text: '+3 on Stealth checks' } },
  { key: 'hawk', name: 'Hawk', size: 'Tiny', speed: '10 ft., fly 60 ft. (average)', natural: 0, attacks: '2 talons (1d4)', scores: [6, 17, 11, 2, 14, 7], saves: [2, 5, 2], feats: ['Weapon Finesse'], skills: { Fly: 7, Perception: 14 }, senses: 'low-light vision', master: { note: '+3 on sight-based and opposed Perception checks in bright light' } },
  { key: 'lizard', name: 'Lizard', size: 'Tiny', speed: '20 ft., climb 20 ft.', natural: 0, attacks: 'bite (1d4)', scores: [3, 15, 8, 1, 12, 2], saves: [1, 4, 1], feats: ['Weapon Finesse'], skills: { Acrobatics: 10, Climb: 10, Stealth: 14 }, senses: 'low-light vision', master: { stat: 'skill:Climb', value: 3, text: '+3 on Climb checks' } },
  { key: 'monkey', name: 'Monkey', size: 'Tiny', speed: '30 ft., climb 30 ft.', natural: 0, attacks: 'bite (1d3)', scores: [3, 15, 10, 2, 12, 5], saves: [2, 4, 1], feats: ['Weapon Finesse'], skills: { Acrobatics: 10, Climb: 10, Perception: 5 }, senses: 'low-light vision', master: { stat: 'skill:Acrobatics', value: 3, text: '+3 on Acrobatics checks' } },
  { key: 'owl', name: 'Owl', size: 'Tiny', speed: '10 ft., fly 60 ft. (average)', natural: 0, attacks: '2 talons (1d4)', scores: [6, 17, 11, 2, 15, 6], saves: [2, 5, 2], feats: ['Weapon Finesse'], skills: { Fly: 7, Perception: 10, Stealth: 15 }, senses: 'low-light vision', master: { note: '+3 on sight-based and opposed Perception checks in shadows or darkness' } },
  { key: 'rat', name: 'Rat', size: 'Tiny', speed: '15 ft., climb 15 ft., swim 15 ft.', natural: 0, attacks: 'bite (1d3)', scores: [2, 15, 11, 2, 13, 2], saves: [2, 4, 1], feats: ['Weapon Finesse'], skills: { Climb: 10, Stealth: 18, Swim: 10 }, senses: 'low-light vision, scent', master: { stat: 'fortitude', value: 2, text: '+2 on Fortitude saves' } },
  { key: 'raven', name: 'Raven', size: 'Tiny', speed: '10 ft., fly 40 ft. (average)', natural: 0, attacks: 'bite (1d3)', scores: [2, 15, 8, 2, 15, 7], saves: [1, 4, 2], feats: ['Skill Focus (Perception)', 'Weapon Finesse'], skills: { Fly: 6, Perception: 6 }, senses: 'low-light vision', master: { stat: 'skill:Appraise', value: 3, text: '+3 on Appraise checks' }, special: 'speaks one language of its master’s choice' },
  { key: 'toad', name: 'Toad', size: 'Diminutive', speed: '5 ft.', natural: 0, attacks: '', scores: [1, 12, 6, 1, 15, 4], saves: [0, 3, 2], feats: ['Skill Focus (Perception)'], skills: { Perception: 5, Stealth: 21 }, senses: 'low-light vision, scent', master: { stat: 'hp', value: 3, text: '+3 hit points' } },
  { key: 'viper', name: 'Viper', size: 'Tiny', speed: '20 ft., climb 20 ft., swim 20 ft.', natural: 1, attacks: 'bite (1d2 plus poison)', scores: [4, 17, 8, 1, 13, 2], saves: [1, 5, 1], feats: ['Weapon Finesse'], skills: { Climb: 11, Perception: 9, Stealth: 15, Swim: 11 }, senses: 'low-light vision, scent', master: { stat: 'skill:Bluff', value: 3, text: '+3 on Bluff checks' } },
  { key: 'weasel', name: 'Weasel', size: 'Tiny', speed: '20 ft., climb 20 ft.', natural: 1, attacks: 'bite (1d3 plus attach)', scores: [3, 15, 10, 2, 12, 5], saves: [2, 4, 1], feats: ['Weapon Finesse'], skills: { Acrobatics: 10, Climb: 10, 'Escape Artist': 3, Stealth: 14 }, senses: 'low-light vision, scent', master: { stat: 'reflex', value: 2, text: '+2 on Reflex saves' } },
];

// Eidolon base forms (Advanced Player's Guide and Ultimate Magic). saves: which are good. free: free evolutions, already counted below.
export const EIDOLON_FORMS = [
  { key: 'biped', name: 'Biped', speed: '30 ft.', natural: 2, good: ['fortitude', 'will'], attacks: '2 claws (1d4)', scores: [16, 12, 13, 7, 10, 11], free: 'claws, limbs (arms), limbs (legs)', limbs: ['arms', 'legs'] },
  { key: 'quadruped', name: 'Quadruped', speed: '40 ft.', natural: 2, good: ['fortitude', 'reflex'], attacks: 'bite (1d6)', scores: [14, 14, 13, 7, 10, 11], free: 'bite, limbs (legs) (2)', limbs: ['legs'] },
  { key: 'serpentine', name: 'Serpentine', speed: '20 ft., climb 20 ft.', natural: 2, good: ['reflex', 'will'], attacks: 'bite (1d6), tail slap (1d6)', scores: [12, 16, 13, 7, 10, 11], free: 'bite, climb, reach (bite), tail, tail slap', limbs: ['tail'] },
  { key: 'aquatic', name: 'Aquatic', speed: '20 ft., swim 40 ft.', natural: 4, good: ['fortitude', 'reflex'], attacks: 'bite (1d6)', scores: [16, 12, 13, 7, 10, 11], free: 'bite, improved natural armor, gills, swim (2)', limbs: [] },
  { key: 'tauric', name: 'Tauric', speed: '40 ft.', natural: 2, good: ['fortitude', 'will'], attacks: '2 claws (1d4)', scores: [14, 14, 13, 7, 10, 11], free: 'claws, limbs (arms), limbs (legs) (2)', limbs: ['arms', 'legs'], small: true },
];

// Evolutions from the Advanced Player's Guide: [key, name, cost, what it does]. choose: what the player picks with it.
// attack: a natural attack it gives (Medium damage). size, natural, ability, skill and speed change the numbers; the rest are notes.
export const EVOLUTIONS = [
  ['bite', 'Bite', 1, { attack: 'bite (1d6)' }], ['claws', 'Claws', 1, { attack: '2 claws (1d4)', needs: 'limbs' }],
  ['climb', 'Climb', 1, { speed: 'climb' }], ['gills', 'Gills', 1, { note: 'breathes underwater' }],
  ['improved-damage', 'Improved damage', 1, { choose: 'attack', stepUp: true }], ['improved-natural-armor', 'Improved natural armor', 1, { natural: 2, repeat: true }],
  ['magic-attacks', 'Magic attacks', 1, { note: 'natural attacks count as magic (and as its alignment at 10th level)' }],
  ['mount', 'Mount', 1, { note: 'can serve as a mount' }], ['pincers', 'Pincers', 1, { attack: '2 pincers (1d6)' }],
  ['pounce', 'Pounce', 1, { note: 'full attack after a charge' }], ['pull', 'Pull', 1, { note: 'pull a foe 5 ft. on a hit with one attack' }],
  ['push', 'Push', 1, { note: 'push a foe 5 ft. on a hit with one attack' }], ['reach', 'Reach', 1, { choose: 'attack', note: 'reach +5 ft. with one attack' }],
  ['resistance', 'Resistance', 1, { choose: 'energy', resist: true, repeat: true }], ['scent', 'Scent', 1, { sense: 'scent' }],
  ['skilled', 'Skilled', 1, { choose: 'skill', skill: 8, repeat: true }], ['slam', 'Slam', 1, { attack: 'slam (1d8)', needs: 'arms' }],
  ['sting', 'Sting', 1, { attack: 'sting (1d4)', needs: 'tail' }], ['swim', 'Swim', 1, { speed: 'swim' }],
  ['tail', 'Tail', 1, { note: '+2 racial bonus on Acrobatics checks to balance', limb: 'tail' }], ['tail-slap', 'Tail slap', 1, { attack: 'tail slap (1d6)', needs: 'tail' }],
  ['tentacle', 'Tentacle', 1, { attack: 'tentacle (1d4)' }], ['wing-buffet', 'Wing buffet', 1, { attack: '2 wings (1d4)', needs: 'flight' }],
  ['ability-increase', 'Ability increase', 2, { choose: 'ability', ability: 2, repeat: true }], ['constrict', 'Constrict', 2, { note: 'constrict with a grab attack' }],
  ['energy-attacks', 'Energy attacks', 2, { choose: 'energy', note: 'natural attacks deal +1d6 energy damage' }], ['flight', 'Flight', 2, { speed: 'fly', limb: 'flight' }],
  ['gore', 'Gore', 2, { attack: 'gore (1d6)' }], ['grab', 'Grab', 2, { note: 'grab with one attack' }], ['immunity', 'Immunity', 2, { choose: 'energy', note: 'immune to one energy type' }],
  ['limbs', 'Limbs', 2, { choose: 'limbs', limb: true, repeat: true }], ['poison', 'Poison', 2, { note: 'poison on one bite or sting' }],
  ['rake', 'Rake', 2, { attack: '2 rakes (1d4)', needs: 'legs' }], ['rend', 'Rend', 2, { note: 'rend when both claws hit' }],
  ['trample', 'Trample', 2, { note: 'trample' }], ['tremorsense', 'Tremorsense', 2, { sense: 'tremorsense 30 ft.' }],
  ['trip', 'Trip', 2, { note: 'free trip attempt on a bite hit' }], ['weapon-training', 'Weapon training', 2, { note: 'proficient with simple weapons (martial for 2 more points)' }],
  ['blindsense', 'Blindsense', 3, { sense: 'blindsense 30 ft.' }], ['burrow', 'Burrow', 3, { speed: 'burrow' }],
  ['damage-reduction', 'Damage reduction', 3, { note: 'DR 5 (opposite alignment)' }], ['frightful-presence', 'Frightful presence', 3, { note: 'frightful presence' }],
  ['swallow-whole', 'Swallow whole', 3, { note: 'swallow whole' }], ['web', 'Web', 3, { note: 'spins webs' }],
  ['blindsight', 'Blindsight', 4, { sense: 'blindsight 30 ft.' }], ['breath-weapon', 'Breath weapon', 4, { choose: 'energy', note: 'breath weapon (1d6 per HD, once a day)' }],
  ['fast-healing', 'Fast healing', 4, { note: 'fast healing 1' }], ['large', 'Large', 4, { size: 'Large' }], ['spell-resistance', 'Spell resistance', 4, { note: 'spell resistance' }],
].map(([key, name, cost, does]) => ({ key, name, cost, ...does }));
export const EVOLUTION_BY_KEY = Object.fromEntries(EVOLUTIONS.map((e) => [e.key, e]));
export const ENERGIES = ['acid', 'cold', 'electricity', 'fire', 'sonic'];

// Tricks an animal can learn (Core Rulebook). "Attack (any creature)" counts as two.
export const TRICKS = ['Attack', 'Attack (any creature)', 'Come', 'Defend', 'Down', 'Fetch', 'Guard', 'Heel', 'Perform', 'Seek', 'Stay', 'Track', 'Work'];

export const ANIMALS = ANIMAL_LIST;
export const ANIMAL_BY_KEY = Object.fromEntries(ANIMALS.map((a) => [a.key, a]));
export const FAMILIAR_BY_KEY = Object.fromEntries(FAMILIARS.map((f) => [f.key, f]));
export const FORM_BY_KEY = Object.fromEntries(EIDOLON_FORMS.map((f) => [f.key, f]));

/** The choices for a kind of companion: [{ key, name, book? }]. */
export function companionBases(kind) {
  if (kind === 'animal') return ANIMALS.map(({ key, name, book }) => ({ key, name, book }));
  if (kind === 'familiar') return FAMILIARS.map(({ key, name }) => ({ key, name, book: 'Core Rulebook' }));
  if (kind === 'eidolon') return EIDOLON_FORMS.map(({ key, name }) => ({ key, name }));
  return [];
}

const SIZES = ['Fine', 'Diminutive', 'Tiny', 'Small', 'Medium', 'Large', 'Huge', 'Gargantuan', 'Colossal'];
const SIZE_MOD = { Fine: 8, Diminutive: 4, Tiny: 2, Small: 1, Medium: 0, Large: -1, Huge: -2, Gargantuan: -4, Colossal: -8 };
// Bigger natural attacks: one step up the damage dice.
const STEP_UP = { '1d2': '1d3', '1d3': '1d4', '1d4': '1d6', '1d6': '1d8', '1d8': '2d6', '1d10': '2d8', '1d12': '3d6', '2d4': '2d6', '2d6': '3d6', '2d8': '3d8', '3d6': '4d6', '3d8': '4d8' };
const SECONDARY = /hoof|hooves|tentacle|wing|pincer|tail slap|rake/i;

/** "bite (1d4 plus trip), 2 claws (1d3)" -> [{ count, name, dice, rider }]. "x or y" keeps only x as the attack. */
export function parseAttacks(text) {
  return String(text || '').split(/,\s*(?![^()]*\))|\s+and\s+(?![^()]*\))/).map((part) => {
    const first = part.split(/\s+or\s+(?![^()]*\))/)[0];
    const m = /^\s*(\d+)?\s*([a-z][a-z -]*?)\*?\s*\(([^)]*)\)/i.exec(first);
    if (!m) return null;
    const dice = /\d+d\d+/.exec(m[3])?.[0] || null;
    const rider = m[3].replace(dice || '', '').replace(/^\s*(plus\s*)?/, '').trim();
    const or = part.includes(' or ') ? part.split(/\s+or\s+/).slice(1).join(' or ').trim() : null;
    return { count: Number(m[1]) || 1, name: m[2].trim(), dice, rider: rider || null, ...(or && { or }), secondary: SECONDARY.test(m[2]) || /\*/.test(first) };
  }).filter(Boolean);
}

/** The effective level for a kind of companion from the master's class levels: { level, from: ['Druid 5'] }. */
export function masterLevelFor(kind, classes = [], bonus = 0) {
  const table = COMPANION_CLASSES[kind] || {};
  let level = 0;
  const from = [];
  for (const c of classes) {
    const slug = /:classes\/([a-z-]+)$/.exec(c.id || '')?.[1];
    if (!(slug in table)) continue;
    const add = Math.max(0, (c.levels || 0) + table[slug]);
    if (add) { level += add; from.push(`${c.name || slug} ${c.levels}${table[slug] ? ` (${table[slug]})` : ''}`); }
  }
  return { level: Math.max(0, Math.min(20, level + (Number(bonus) || 0))), from };
}

/** Skill name -> the ability it uses. */
const SKILL_ABILITY = Object.fromEntries(
  ['Acrobatics:dex', 'Appraise:int', 'Bluff:cha', 'Climb:str', 'Craft:int', 'Diplomacy:cha', 'Disable Device:dex', 'Disguise:cha',
    'Escape Artist:dex', 'Fly:dex', 'Handle Animal:cha', 'Heal:wis', 'Intimidate:cha', 'Knowledge:int', 'Linguistics:int', 'Perception:wis',
    'Perform:cha', 'Profession:wis', 'Ride:dex', 'Sense Motive:wis', 'Sleight of Hand:dex', 'Spellcraft:int', 'Stealth:dex', 'Survival:wis',
    'Swim:str', 'Use Magic Device:cha'].map((s) => s.split(':')),
);
const abilityOfSkill = (name) => SKILL_ABILITY[name] || SKILL_ABILITY[name.split(' (')[0]] || 'int';
const ANIMAL_SKILLS = ['Acrobatics', 'Climb', 'Escape Artist', 'Fly', 'Intimidate', 'Perception', 'Stealth', 'Survival', 'Swim'];
const EIDOLON_SKILLS = ['Bluff', 'Craft', 'Knowledge (planes)', 'Perception', 'Sense Motive', 'Stealth'];
const FAMILIAR_SKILLS = ['Acrobatics', 'Climb', 'Fly', 'Perception', 'Stealth', 'Swim'];
// A few feats that change a companion's numbers.
const has = (feats, name) => feats.some((f) => f.toLowerCase().startsWith(name));

/**
 * A companion's sheet.
 * @param {object} comp   { kind, name, base, levelBonus, increases: ['str'], feats: ['Power Attack'], skills: { Perception: 2 },
 *                          evolutions: [{ key, choice }], tricks: ['Attack'], classSkills: ['Fly'], subtype, hpCurrent }
 * @param {object} master { name, classes: [{ id, name, levels }], bab, hpMax, baseSaves: { fortitude, reflex, will }, skills: { name: ranks } }
 */
export function companionSheet(comp, master = {}) {
  const kind = comp.kind;
  const warnings = [];
  const notes = [];
  const { level, from } = masterLevelFor(kind, master.classes, comp.levelBonus);
  if (!level) warnings.push(`${master.name || 'The master'} has no levels in a class that gives ${kind === 'eidolon' ? 'an eidolon' : `a ${COMPANION_KINDS[kind]?.toLowerCase() || 'companion'}`}, so it’s worked out at level 1.`);
  const lv = Math.max(1, level);
  const feats = (comp.feats || []).filter((f) => typeof f === 'string' && f.trim()).map((f) => f.trim());
  // A familiar keeps its own feats too, like Weapon Finesse.
  const allFeats = [...(kind === 'familiar' ? FAMILIAR_BY_KEY[comp.base]?.feats || FAMILIARS[0].feats : []), ...feats];

  let base; let size; let speed; let natural; let attacks; let scores; let hd; let bab; let saves; let special = [];
  let senses = []; let skillRanks = 0; let featCount = 0; let classSkills = []; let increasesAt = []; let tableRow;
  const extra = { skills: {}, resist: [] };

  if (kind === 'animal') {
    base = ANIMAL_BY_KEY[comp.base] || ANIMALS[0];
    const row = ANIMAL_TABLE[lv - 1];
    tableRow = row;
    const adv = lv >= base.at ? base.adv : {};
    size = adv.size || base.size;
    speed = base.speed;
    attacks = adv.attacks || base.attacks;
    natural = base.natural + (adv.natural || 0) + row[6];
    scores = base.scores.map((n, i) => (n == null ? null : n + (adv.scores?.[ABILITIES[i]] || 0) + (i < 2 ? row[7] : 0)));
    hd = row[0]; bab = row[1];
    saves = { fortitude: row[2], reflex: row[2], will: row[3] };
    skillRanks = row[4]; featCount = row[5];
    special = ANIMAL_TABLE.slice(0, lv).flatMap((r) => (r[9] ? r[9].split(', ') : []));
    increasesAt = [4, 9, 14, 20].filter((n) => lv >= n);
    classSkills = ANIMAL_SKILLS;
    senses = (base.sq || '').split(', ').filter((s) => /vision|scent|sense|sight/i.test(s));
    for (const s of [base.sa, base.sq, adv.sa, adv.sq].filter(Boolean)) notes.push(s);
    if (lv >= base.at && base.at) notes.push(`${base.at}th-level advancement`);
  } else if (kind === 'familiar') {
    base = FAMILIAR_BY_KEY[comp.base] || FAMILIARS[0];
    const row = FAMILIAR_TABLE[Math.min(9, Math.floor((lv - 1) / 2))];
    size = base.size; speed = base.speed; attacks = base.attacks;
    natural = base.natural + row[0];
    scores = base.scores.map((n, i) => (i === 3 ? Math.max(n, row[1]) : n));
    hd = lv; bab = master.bab || 0;
    // Saves: the familiar's own base saves or its master's, whichever is better.
    const own = { fortitude: base.saves[0] - mod(base.scores[2]), reflex: base.saves[1] - mod(base.scores[1]), will: base.saves[2] - mod(base.scores[4]) };
    saves = Object.fromEntries(['fortitude', 'reflex', 'will'].map((s) => [s, Math.max(own[s], master.baseSaves?.[s] || 0)]));
    special = FAMILIAR_TABLE.slice(0, Math.floor((lv - 1) / 2) + 1).flatMap((r) => (r[2] ? r[2].split(', ') : []));
    if (lv >= 11) special = special.map((s) => (s === 'spell resistance' ? `spell resistance ${lv + 5}` : s));
    classSkills = FAMILIAR_SKILLS;
    senses = base.senses.split(', ');
    if (base.special) notes.push(base.special);
    notes.push(`Master gains: ${base.master.text || base.master.note}`);
  } else {
    base = FORM_BY_KEY[comp.base] || EIDOLON_FORMS[0];
    const row = EIDOLON_TABLE[lv - 1];
    tableRow = row;
    size = base.small ? 'Small' : 'Medium'; speed = base.speed; attacks = base.attacks;
    natural = base.natural + row[6];
    scores = base.scores.map((n, i) => n + (i < 2 ? row[7] : 0));
    hd = row[0]; bab = row[1];
    saves = Object.fromEntries(['fortitude', 'reflex', 'will'].map((s) => [s, base.good.includes(s) ? row[2] : row[3]]));
    skillRanks = row[4]; featCount = row[5];
    special = EIDOLON_TABLE.slice(0, lv).flatMap((r) => (r[10] ? r[10].split(', ') : []));
    increasesAt = [5, 10, 15].filter((n) => lv >= n);
    classSkills = [...EIDOLON_SKILLS, ...(comp.classSkills || []).slice(0, 4)];
    senses = ['darkvision 60 ft.'];
    notes.push(`Free evolutions: ${base.free}`);
    if (comp.subtype) notes.push(`Subtype: ${comp.subtype}`);

    // Evolutions bought from the pool.
    const picked = (comp.evolutions || []).filter((e) => EVOLUTION_BY_KEY[e?.key]);
    const spent = picked.reduce((s, e) => s + EVOLUTION_BY_KEY[e.key].cost, 0);
    const pool = row[8];
    if (spent > pool) warnings.push(`${spent} evolution points spent, but the pool has ${pool}.`);
    extra.pool = { size: pool, spent };
    const limbs = new Set([...base.limbs, ...picked.filter((e) => e.key === 'limbs').map((e) => e.choice), ...picked.filter((e) => EVOLUTION_BY_KEY[e.key].limb === 'tail').map(() => 'tail'), ...picked.filter((e) => e.key === 'flight').map(() => 'flight')]);
    if (base.key === 'serpentine' || base.key === 'aquatic') limbs.add('tail');
    let list = parseAttacks(attacks);
    const baseSpeed = parseInt(speed, 10) || 30;
    for (const e of picked) {
      const ev = EVOLUTION_BY_KEY[e.key];
      if (ev.needs && !limbs.has(ev.needs) && !(ev.needs === 'limbs' && (limbs.has('arms') || limbs.has('legs')))) warnings.push(`${ev.name} needs ${ev.needs === 'flight' ? 'the flight evolution' : `${ev.needs === 'limbs' ? 'limbs' : ev.needs}`}.`);
      if (ev.attack) {
        const [att] = parseAttacks(ev.attack);
        const had = list.find((a) => a.name.replace(/s$/, '') === att.name.replace(/s$/, ''));
        // A second bite makes the first one hit harder; other repeats add another pair.
        if (had && att.name === 'bite') { had.strong = true; } else list.push(att);
      }
      if (ev.natural) natural += ev.natural;
      if (ev.ability && ABILITIES.includes(e.choice)) scores[ABILITIES.indexOf(e.choice)] += ev.ability;
      if (ev.ability && !ABILITIES.includes(e.choice)) warnings.push('Ability increase: pick the ability it raises.');
      if (ev.skill) { if (SKILLS.includes(e.choice)) extra.skills[e.choice] = (extra.skills[e.choice] || 0) + ev.skill; else warnings.push('Skilled: pick the skill it improves.'); }
      if (ev.speed === 'climb' || ev.speed === 'swim') speed += `, ${ev.speed} ${baseSpeed} ft.`;
      if (ev.speed === 'fly') speed += `, fly ${baseSpeed} ft. (average)`;
      if (ev.speed === 'burrow') speed += `, burrow ${Math.floor(baseSpeed / 2 / 5) * 5} ft.`;
      if (ev.sense) senses.push(ev.sense);
      if (ev.resist) extra.resist.push(`${e.choice || 'energy'} ${lv >= 10 ? 10 : 5}`);
      if (ev.stepUp) { const a = list.find((x) => x.name === e.choice); if (a?.dice) a.dice = STEP_UP[a.dice] || a.dice; else warnings.push('Improved damage: pick one of its attacks.'); }
      if (ev.size === 'Large') {
        if (lv < 8) warnings.push('Large needs a summoner of 8th level or higher.');
        size = 'Large'; scores[0] += 8; scores[2] += 4; scores[1] -= 2; natural += 2;
      }
      if (ev.note) notes.push(`${ev.name}${e.choice ? ` (${e.choice})` : ''}: ${ev.note}`);
      if (e.key === 'limbs') notes.push(`Limbs (${e.choice || 'pick arms or legs'})`);
    }
    if (size === 'Large') for (const a of list) a.dice = STEP_UP[a.dice] || a.dice;
    const count = list.reduce((s, a) => s + a.count, 0);
    if (count > row[9]) warnings.push(`${count} natural attacks, but an eidolon of this level can have ${row[9]}.`);
    attacks = list;
  }

  // Ability score increases (+1 each) at the table's levels.
  const increases = (comp.increases || []).filter((a) => ABILITIES.includes(a)).slice(0, increasesAt.length);
  for (const a of increases) if (scores[ABILITIES.indexOf(a)] != null) scores[ABILITIES.indexOf(a)] += 1;
  if (increases.length < increasesAt.length) warnings.push(`Pick ${increasesAt.length - increases.length} more ability score increase${increasesAt.length - increases.length === 1 ? '' : 's'} (+1 each).`);
  const m = Object.fromEntries(ABILITIES.map((a, i) => [a, mod(scores[i])]));
  const abilities = Object.fromEntries(ABILITIES.map((a, i) => [a, scores[i]]));

  // Hit points: the average of each Hit Die (d8, or d10 for an eidolon) plus Con. A familiar has half its master's.
  const die = kind === 'eidolon' ? 10 : 8;
  const toughness = has(allFeats, 'toughness') ? Math.max(3, hd) : 0;
  const hpMax = kind === 'familiar'
    ? Math.max(1, Math.floor((master.hpMax || 2) / 2))
    : Math.max(hd, Math.floor(hd * (die + 1) / 2) + m.con * hd + toughness);
  const hp = { max: hpMax, current: Math.min(hpMax, comp.hpCurrent ?? hpMax) };

  const sizeMod = SIZE_MOD[size] ?? 0;
  // Bigger creatures get more on combat maneuvers, smaller ones less.
  const special2 = SIZES.indexOf(size) - SIZES.indexOf('Medium');
  const dodge = has(allFeats, 'dodge') ? 1 : 0;
  natural += allFeats.filter((f) => /^improved natural armor/i.test(f)).length;
  const ac = { total: 10 + m.dex + natural + sizeMod + dodge, touch: 10 + m.dex + sizeMod + dodge, flatFooted: 10 + natural + sizeMod };
  const featSave = (name) => (has(allFeats, name) ? 2 : 0);
  const savesOut = {
    fortitude: saves.fortitude + m.con + featSave('great fortitude'),
    reflex: saves.reflex + m.dex + featSave('lightning reflexes'),
    will: saves.will + m.wis + featSave('iron will'),
  };
  if (special.includes('devotion')) notes.push('Devotion: +4 morale bonus on Will saves against enchantment spells and effects');
  if (special.includes('evasion') || special.includes('improved evasion')) notes.push(special.includes('improved evasion') ? 'Improved evasion' : 'Evasion');
  // Tiny and smaller creatures use Dexterity for combat maneuvers.
  const cmb = bab + (SIZES.indexOf(size) <= SIZES.indexOf('Tiny') ? m.dex : m.str) + special2;
  const cmd = 10 + bab + m.str + m.dex + special2 + dodge;
  const initiative = m.dex + (has(allFeats, 'improved initiative') ? 4 : 0);

  // Natural attacks: primary at full bonus, secondary at −5 (−2 with Multiattack) and half Strength.
  const list = Array.isArray(attacks) ? attacks : parseAttacks(attacks);
  const total = list.reduce((s, a) => s + a.count, 0);
  const multi = has(allFeats, 'multiattack') || (special.includes('multiattack') && total >= 3);
  if (special.includes('multiattack') && total < 3) notes.push('Multiattack: with fewer than 3 natural attacks, it can make a second attack with one at −5');
  const finesse = has(allFeats, 'weapon finesse');
  const atkMod = finesse ? Math.max(m.str, m.dex) : m.str;
  const attackList = list.map((a) => {
    const secondary = a.secondary && total > 1;
    const bonus = bab + atkMod + sizeMod - (secondary ? (multi ? 2 : 5) : 0);
    const strDmg = m.str < 0 ? m.str : total === 1 || a.strong ? Math.floor(m.str * 1.5) : secondary ? Math.floor(m.str / 2) : m.str;
    const dmg = a.dice ? `${a.dice}${strDmg ? plus(strDmg) : ''}` : '';
    return {
      name: `${a.count > 1 ? `${a.count} ` : ''}${a.name}`, bonus, damage: dmg, rider: a.rider,
      text: `${a.count > 1 ? `${a.count} ` : ''}${a.name} ${plus(bonus)}${dmg ? ` (${dmg}${a.rider ? ` plus ${a.rider}` : ''})` : a.rider ? ` (${a.rider})` : ''}${secondary ? ' secondary' : ''}`,
      ...(a.or && { or: a.or }),
    };
  });

  // Skills: ranks up to its Hit Dice, plus the ability, +3 for a trained class skill and any racial bonus.
  const ranks = Object.fromEntries(Object.entries(comp.skills || {}).filter(([n, r]) => SKILLS.includes(n) && Number.isInteger(r) && r > 0));
  const intBonus = kind === 'familiar' ? 0 : Math.max(0, m.int) * hd;
  const ranksAvailable = skillRanks + intBonus;
  const spent = Object.values(ranks).reduce((s, n) => s + n, 0);
  if (kind !== 'familiar' && spent > ranksAvailable) warnings.push(`${spent} skill ranks spent, but it has ${ranksAvailable}.`);
  if (kind !== 'familiar') for (const [n, r] of Object.entries(ranks)) if (r > hd) warnings.push(`${n}: ${r} ranks, but no more than its ${hd} Hit Dice.`);
  if (kind === 'animal' && (abilities.int ?? 0) < 3) {
    const off = Object.keys(ranks).filter((n) => !ANIMAL_SKILLS.includes(n));
    if (off.length) warnings.push(`An animal with Intelligence under 3 can only put ranks in animal skills, not ${off.join(', ')}.`);
  }
  const skillFocus = (name) => allFeats.filter((f) => f.toLowerCase() === `skill focus (${name.toLowerCase()})`).length;
  const skillNames = new Set([...Object.keys(ranks), ...classSkills.filter((n) => SKILLS.includes(n)), ...Object.keys(extra.skills), ...(kind === 'familiar' ? Object.keys(base.skills) : []), ...(kind === 'familiar' ? Object.keys(master.skills || {}).filter((n) => master.skills[n] > 0) : [])]);
  const skills = [...skillNames].filter((n) => SKILLS.includes(n)).sort().map((name) => {
    // A familiar uses its master's ranks when they're better than its own.
    const r = kind === 'familiar' ? Math.max(ranks[name] || 0, master.skills?.[name] || 0) : ranks[name] || 0;
    const cls = classSkills.includes(name) && r > 0 ? 3 : 0;
    const focus = skillFocus(name) ? (r >= 10 ? 6 : 3) : 0;
    let totalSkill = r + m[abilityOfSkill(name)] + cls + focus + (extra.skills[name] || 0);
    if (kind === 'familiar' && base.skills[name] != null) totalSkill = Math.max(totalSkill, base.skills[name] - mod(base.scores[ABILITIES.indexOf(abilityOfSkill(name))]) + m[abilityOfSkill(name)]);
    return { name, ranks: r, total: totalSkill, classSkill: classSkills.includes(name) };
  });

  // Feats: as many as the table gives (a familiar keeps its own).
  const familiarFeats = kind === 'familiar' ? base.feats : [];
  if (kind !== 'familiar' && feats.length > featCount) warnings.push(`${feats.length} feats picked, but it has ${featCount}.`);

  // Tricks (animals): 3 per point of Intelligence, plus the table's bonus tricks.
  let tricks = null;
  if (kind === 'animal') {
    const bonus = tableRow[8];
    const picked = (comp.tricks || []).filter((t) => TRICKS.includes(t));
    const used = picked.reduce((s, t) => s + (t === 'Attack (any creature)' ? 2 : 1), 0);
    const limit = (abilities.int ?? 0) >= 3 ? null : 3 * (abilities.int || 0) + bonus;
    if (limit !== null && used > limit) warnings.push(`${used} tricks known, but it can learn ${limit}.`);
    tricks = { picked, used, limit, bonus };
  }

  return {
    kind, kindName: COMPANION_KINDS[kind], name: comp.name, base: { key: base.key, name: base.name, book: base.book || null, entryId: base.entryId || null },
    level: lv, from, type: kind === 'animal' ? 'animal' : kind === 'familiar' ? 'magical beast' : 'outsider',
    size, speed, senses: [...new Set(senses)], abilities, mods: m, hd, hp, ac, bab, cmb, cmd, initiative, saves: savesOut,
    attacks: attackList, skills, skillRanks: { available: kind === 'familiar' ? null : ranksAvailable, spent },
    feats: [...familiarFeats, ...feats], featSlots: kind === 'familiar' ? null : featCount, special,
    // Its special attacks and qualities, evolutions' notes and the like, as lines of text
    abilityNotes: [...new Set(notes)],
    increases: { at: increasesAt, picked: increases }, tricks, evolutions: kind === 'eidolon' ? (comp.evolutions || []) : null,
    pool: extra.pool || null, resist: extra.resist, warnings,
  };
}

/** What a familiar gives its master, for the master's sheet: { name, bonuses, notes }, or null for other companions. */
export function familiarGift(comp) {
  if (comp?.kind !== 'familiar') return null;
  const f = FAMILIAR_BY_KEY[comp.base];
  if (!f) return null;
  return {
    name: `${comp.name || f.name} (familiar)`,
    bonuses: f.master.stat ? [{ stat: f.master.stat, type: 'untyped', value: f.master.value }] : [],
    // The Alertness feat only counts while the familiar is within arm's reach.
    notes: [f.master.note, 'Alertness (+2 Perception and Sense Motive, +4 with 10 ranks) while the familiar is within arm’s reach'].filter(Boolean),
  };
}

/** A companion's picks from a request, checked: { build } or { problem }. */
export function cleanCompanionBuild(raw = {}) {
  const b = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const list = (v, max) => (Array.isArray(v) ? v.slice(0, max) : []);
  const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const skills = {};
  for (const [n, r] of Object.entries(b.skills && typeof b.skills === 'object' ? b.skills : {})) {
    if (!SKILLS.includes(n)) return { problem: `${n} isn’t a skill.` };
    if (!Number.isInteger(r) || r < 0 || r > 20) return { problem: 'Skill ranks must be whole numbers from 0 to 20.' };
    if (r) skills[n] = r;
  }
  const evolutions = [];
  for (const e of list(b.evolutions, 40)) {
    if (!EVOLUTION_BY_KEY[e?.key]) return { problem: 'That isn’t an evolution the app knows.' };
    evolutions.push({ key: e.key, ...(text(e.choice, 40) && { choice: text(e.choice, 40) }) });
  }
  return {
    build: {
      increases: list(b.increases, 4).filter((a) => ABILITIES.includes(a)),
      feats: list(b.feats, 12).map((f) => text(f, 60)).filter(Boolean),
      skills,
      evolutions,
      tricks: list(b.tricks, 20).filter((t) => TRICKS.includes(t)),
      classSkills: list(b.classSkills, 4).filter((n) => SKILLS.includes(n)),
      subtype: text(b.subtype, 40),
    },
  };
}
