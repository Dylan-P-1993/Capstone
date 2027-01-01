// Animal companions, familiars and eidolons: their stats worked out from their master's level, as the books' tables say.
import { ANIMAL_LIST } from './animalCompanions.js';
import { aspect, ASPECT_NAMES, focusLevel } from './animalFocus.js';
import { SKILLS } from './skillNames.js';
import { FEATS } from './feats.js';
import { sumConditions, describeConditions, CONDITION_NAMES } from './conditions.js';
import { shownMath } from './sheetMath.js';
import { applyCompanionFixes, fixBy, fixLabel } from './handFixes.js';
import { eidolonTable, EIDOLON_FORMS, FORM_BY_KEY, EVOLUTION_BY_KEY, EIDOLON_SUBTYPES, ELEMENTS, evolutionRules, subtypeGrants, withinOneStep } from './eidolons.js';
import { aOrAn, countOf } from './words.js';
import { MORE_FAMILIARS } from './moreFamiliars.js';

// The eidolon rules the companion pages use too.
export { EVOLUTIONS, EVOLUTION_BY_KEY, ENERGIES, ALIGNMENT_WORDS, EIDOLON_FORMS, FORM_BY_KEY, EIDOLON_SUBTYPES, ELEMENTS, evolutionRules } from './eidolons.js';

// "1 Hit Die", "3 Hit Dice".
const hitDice = (n) => `${n} Hit ${n === 1 ? 'Die' : 'Dice'}`;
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

// Table: Familiar (Core Rulebook), by pairs of master levels: [natural armor adjustment, Int, new special].
const FAMILIAR_TABLE = [
  [1, 6, 'alertness, improved evasion, share spells, empathic link'], [2, 7, 'deliver touch spells'], [3, 8, 'speak with master'],
  [4, 9, 'speak with animals of its kind'], [5, 10], [6, 11, 'spell resistance'], [7, 12, 'scry on familiar'], [8, 13], [9, 14], [10, 15],
];

// The Core Rulebook's familiars, from the Bestiary. saves are the listed totals.
// master: what the familiar gives its master: a bonus on one skill, a save or hit points, or a note.
const CORE_FAMILIARS = [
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

// Tricks an animal can learn (Core Rulebook). "Attack (any creature)" counts as two.
export const TRICKS = ['Attack', 'Attack (any creature)', 'Come', 'Defend', 'Down', 'Fetch', 'Guard', 'Heel', 'Perform', 'Seek', 'Stay', 'Track', 'Work'];

// The Core Rulebook's first, then the later books', by name.
export const FAMILIARS = [...CORE_FAMILIARS, ...[...MORE_FAMILIARS].sort((a, b) => a.name.localeCompare(b.name))];
export const ANIMALS = ANIMAL_LIST;
export const ANIMAL_BY_KEY = Object.fromEntries(ANIMALS.map((a) => [a.key, a]));
export const FAMILIAR_BY_KEY = Object.fromEntries(FAMILIARS.map((f) => [f.key, f]));

/** The choices for a kind of companion: [{ key, name, book? }]. Unchained summoners' eidolons have three base forms. */
export function companionBases(kind, unchained = false) {
  if (kind === 'animal') return ANIMALS.map(({ key, name, book }) => ({ key, name, book }));
  if (kind === 'familiar') return FAMILIARS.map(({ key, name, book }) => ({ key, name, book: book || 'Core Rulebook' }));
  if (kind === 'eidolon') return EIDOLON_FORMS.filter((f) => !unchained || !f.apgOnly).map(({ key, name }) => ({ key, name }));
  return [];
}

const SIZES = ['Fine', 'Diminutive', 'Tiny', 'Small', 'Medium', 'Large', 'Huge', 'Gargantuan', 'Colossal'];
const SIZE_MOD = { Fine: 8, Diminutive: 4, Tiny: 2, Small: 1, Medium: 0, Large: -1, Huge: -2, Gargantuan: -4, Colossal: -8 };
// Size's bonus or penalty on Stealth and Fly checks.
const SIZE_STEALTH = { Fine: 16, Diminutive: 12, Tiny: 8, Small: 4, Medium: 0, Large: -4, Huge: -8, Gargantuan: -12, Colossal: -16 };
const SIZE_FLY = { Fine: 8, Diminutive: 6, Tiny: 4, Small: 2, Medium: 0, Large: -2, Huge: -4, Gargantuan: -6, Colossal: -8 };
const MANEUVER_FLY = { clumsy: -8, poor: -4, average: 0, good: 4, perfect: 8 };
// One step up the damage dice.
const STEP_DOWN = { '1d3': '1d2', '1d4': '1d3', '1d6': '1d4', '1d8': '1d6', '2d6': '1d8', '2d8': '2d6' };
const STEP_UP = { '1d2': '1d3', '1d3': '1d4', '1d4': '1d6', '1d6': '1d8', '1d8': '2d6', '1d10': '2d8', '1d12': '3d6', '2d4': '2d6', '2d6': '3d6', '2d8': '3d8', '3d6': '4d6', '3d8': '4d8' };
// An eidolon's natural attacks at Medium, Large and Huge size, from the evolutions' text.
const EIDOLON_DICE = { bite: ['1d6', '1d8', '2d6'], claw: ['1d4', '1d6', '1d8'], pincer: ['1d6', '1d8', '2d6'], slam: ['1d8', '2d6', '2d8'],
  sting: ['1d4', '1d6', '1d8'], 'tail slap': ['1d6', '1d8', '2d6'], tentacle: ['1d4', '1d6', '1d8'], wing: ['1d4', '1d6', '1d8'],
  gore: ['1d6', '1d8', '2d6'], rake: ['1d4', '1d6', '1d8'] };
const SECONDARY = /hoof|hooves|tentacle|wing|pincer|tail slap/i;
const single = (name) => name.replace(/hooves$/, 'hoof').replace(/s$/, '');

/** "bite (1d4 plus trip), 2 claws (1d3)" -> [{ count, name, dice, rider }]. "x or y" keeps only x as the attack. */
export function parseAttacks(text) {
  return String(text || '').split(/,\s*(?![^()]*\))|\s+and\s+(?![^()]*\))/).map((part) => {
    const first = part.split(/\s+or\s+(?![^()]*\))/)[0];
    const m = /^\s*(\d+)?\s*([a-z][a-z -]*?)\*?\s*\(([^)]*)\)/i.exec(first);
    if (!m) return null;
    const dice = /\d+d\d+/.exec(m[3])?.[0] || null;
    const rider = m[3].replace(dice || '', '').replace(/^\s*,?\s*(plus\s*)?/, '').replace(/^secondary attack$/, '').trim();
    const or = part.includes(' or ') ? part.split(/\s+or\s+/).slice(1).join(' or ').trim() : null;
    return { count: Number(m[1]) || 1, name: m[2].trim(), dice, rider: rider || null, ...(or && { or }),
      secondary: SECONDARY.test(m[2]) || /\*/.test(first) || /secondary/.test(m[3]) };
  }).filter(Boolean);
}

/**
 * The effective level for a kind of companion from the master's class levels: { level, from: ['Druid 5'], unchained }.
 * unchained: the eidolon comes from unchained summoner levels, so it follows Pathfinder Unchained's rules.
 */
export function masterLevelFor(kind, classes = [], bonus = 0) {
  const table = COMPANION_CLASSES[kind] || {};
  let level = 0;
  let unchained = false;
  const from = [];
  for (const c of classes) {
    const slug = /:classes\/([a-z-]+)$/.exec(c.id || '')?.[1];
    if (!(slug in table)) continue;
    const add = Math.max(0, (c.levels || 0) + table[slug]);
    if (add) { level += add; from.push(`${c.name || slug} ${c.levels}${table[slug] ? ` (${table[slug]})` : ''}`); }
    if (slug === 'summoner-unchained' && add) unchained = true;
  }
  return { level: Math.max(0, Math.min(20, level + (Number(bonus) || 0))), from, unchained };
}

/** Skill name -> the ability it uses. */
const SKILL_ABILITY = Object.fromEntries(
  ['Acrobatics:dex', 'Appraise:int', 'Bluff:cha', 'Climb:str', 'Craft:int', 'Diplomacy:cha', 'Disable Device:dex', 'Disguise:cha',
    'Escape Artist:dex', 'Fly:dex', 'Handle Animal:cha', 'Heal:wis', 'Intimidate:cha', 'Knowledge:int', 'Linguistics:int', 'Perception:wis',
    'Perform:cha', 'Profession:wis', 'Ride:dex', 'Sense Motive:wis', 'Sleight of Hand:dex', 'Spellcraft:int', 'Stealth:dex', 'Survival:wis',
    'Swim:str', 'Use Magic Device:cha'].map((s) => s.split(':')),
);
const abilityOfSkill = (name) => SKILL_ABILITY[name] || SKILL_ABILITY[name.split(' (')[0]] || 'int';
// Skills that take the armor check penalty.
const ARMOR_SKILLS = ['Acrobatics', 'Climb', 'Disable Device', 'Escape Artist', 'Fly', 'Ride', 'Sleight of Hand', 'Stealth', 'Swim'];
const ANIMAL_SKILLS = ['Acrobatics', 'Climb', 'Escape Artist', 'Fly', 'Intimidate', 'Perception', 'Stealth', 'Survival', 'Swim'];
const EIDOLON_SKILLS = ['Bluff', 'Craft', 'Knowledge (planes)', 'Perception', 'Sense Motive', 'Stealth'];
const FAMILIAR_SKILLS = ['Acrobatics', 'Climb', 'Fly', 'Perception', 'Stealth', 'Swim'];

// Feats only creatures with natural attacks take, on top of the Core Rulebook feats in feats.js.
const CREATURE_FEATS = {
  multiattack: { multiattack: true },
  'improved-natural-armor': { natural: 1 },
  'improved-natural-attack': { choice: 'attack', stepUp: true },
};
const slugOf = (s) => s.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
/** "Skill Focus (Perception)" -> { name, slug: 'skill-focus', choice: 'Perception', info }. */
function readFeat(name) {
  const m = /^(.*?)\s*(?:\(([^)]*)\))?$/.exec(name.trim());
  const slug = slugOf(m[1]);
  return { name: name.trim(), slug, choice: m[2] || null, info: CREATURE_FEATS[slug] || FEATS[slug] || null };
}

const STATUS = (hp, con, kind) => {
  if (hp.current <= -con) return kind === 'eidolon' ? 'sent back to its home plane' : 'dead';
  if (hp.current < 0) return 'dying';
  if (hp.current === 0) return 'disabled';
  return null;
};

/**
 * A companion's sheet.
 * @param {object} comp   { kind, name, base, levelBonus, increases: ['str'], feats: ['Power Attack'], skills: { Perception: 2 },
 *                          evolutions: [{ key, choice }], tricks: ['Attack'], classSkills: ['Fly'], subtype, subtypePicks,
 *                          conditions: ['shaken'], armor: { name, bonus, maxDex, check }, hpCurrent }
 * @param {object} master { name, alignment, classes: [{ id, name, levels }], bab, hpMax, baseSaves, skills: { name: ranks }, featIds }
 */
export function companionSheet(comp, master = {}) {
  const kind = comp.kind;
  const warnings = [];
  const notes = [];
  const { level, from, unchained } = masterLevelFor(kind, master.classes, comp.levelBonus);
  if (!level) warnings.push(`${master.name || 'The master'} has no levels in a class that gives ${kind === 'eidolon' ? 'an eidolon' : `${aOrAn(COMPANION_KINDS[kind] || 'companion')} ${COMPANION_KINDS[kind]?.toLowerCase() || 'companion'}`}, so it’s worked out at level 1.`);
  const lv = Math.max(1, level);
  const ownFeats = (comp.feats || []).filter((f) => typeof f === 'string' && f.trim()).map((f) => f.trim());
  // A familiar keeps its own feats too, like Weapon Finesse.
  const familiarFeats = kind === 'familiar' ? (FAMILIAR_BY_KEY[comp.base] || FAMILIARS[0]).feats : [];
  const feats = [...familiarFeats, ...ownFeats].map(readFeat);
  const featHas = (key) => feats.filter((f) => f.info?.[key]);
  const cond = sumConditions(comp.conditions || []);

  let base; let size; let speed; let natural; let attacks; let scores; let hd; let bab; let saves; let special = [];
  // What makes each ability score, for showing its math.
  let scoreParts = [];
  let senses = []; let skillRanks = 0; let featCount = 0; let classSkills = []; let increasesAt = []; let tableRow;
  const extra = { skills: {}, resist: {}, immune: [], dr: [], sr: null, pool: null, riders: [], reach: null, subtype: null, maneuver: null, daily: [] };
  // Where each speed, resistance and damage reduction comes from, for showing its math.
  let speedParts = {}; let resistFrom = []; let drParts = {};

  if (kind === 'animal') {
    base = ANIMAL_BY_KEY[comp.base] || ANIMALS[0];
    const row = ANIMAL_TABLE[lv - 1];
    tableRow = row;
    const adv = lv >= base.at ? base.adv : {};
    size = adv.size || base.size;
    speed = base.speed;
    speedParts = speedsOf(speed, `Base (${base.name})`);
    attacks = parseAttacks(adv.attacks || base.attacks);
    natural = base.natural + (adv.natural || 0) + row[6];
    scores = base.scores.map((n, i) => (n == null ? null : n + (adv.scores?.[ABILITIES[i]] || 0) + (i < 2 ? row[7] : 0)));
    scoreParts = base.scores.map((n, i) => [[`Base (${base.name})`, n || 0], [`${base.at}th-level advancement`, adv.scores?.[ABILITIES[i]] || 0], ['Animal companion table', i < 2 ? row[7] : 0]]);
    hd = row[0]; bab = row[1];
    saves = { fortitude: row[2], reflex: row[2], will: row[3] };
    skillRanks = row[4]; featCount = row[5];
    special = ANIMAL_TABLE.slice(0, lv).flatMap((r) => (r[9] ? r[9].split(', ') : []));
    increasesAt = [4, 9, 14, 20].filter((n) => lv >= n);
    classSkills = ANIMAL_SKILLS;
    senses = [base.sq, adv.sq].filter(Boolean).join(', ').split(', ').filter((s) => /vision|scent|sense|sight/i.test(s));
    for (const s of [base.sa, adv.sa].filter(Boolean)) notes.push(`Special attacks: ${s}`);
    const qualities = [base.sq, adv.sq].filter(Boolean).join(', ').split(', ').filter((s) => s && !/vision|scent|sense|sight/i.test(s));
    if (qualities.length) notes.push(`Special qualities: ${qualities.join(', ')}`);
    if (base.at) notes.push(lv >= base.at ? `${base.at}th-level advancement reached` : `Grows at ${base.at}th level`);
  } else if (kind === 'familiar') {
    base = FAMILIAR_BY_KEY[comp.base] || FAMILIARS[0];
    const row = FAMILIAR_TABLE[Math.min(9, Math.floor((lv - 1) / 2))];
    size = base.size; speed = base.speed; attacks = parseAttacks(base.attacks);
    speedParts = speedsOf(speed, `Base (${base.name})`);
    natural = base.natural + row[0];
    scores = base.scores.map((n, i) => (i === 3 ? Math.max(n, row[1]) : n));
    scoreParts = base.scores.map((n, i) => [[`Base (${base.name})`, n], [`Familiar table (at least ${row[1]})`, i === 3 ? Math.max(n, row[1]) - n : 0]]);
    hd = lv; bab = master.bab || 0;
    // Saves: the familiar's own base saves or its master's, whichever is better.
    const own = { fortitude: base.saves[0] - mod(base.scores[2]), reflex: base.saves[1] - mod(base.scores[1]), will: base.saves[2] - mod(base.scores[4]) };
    saves = Object.fromEntries(['fortitude', 'reflex', 'will'].map((s) => [s, Math.max(own[s], master.baseSaves?.[s] || 0)]));
    special = FAMILIAR_TABLE.slice(0, Math.floor((lv - 1) / 2) + 1).flatMap((r) => (r[2] ? r[2].split(', ') : []));
    // A familiar's spell resistance is its master's level + 5.
    if (lv >= 11) extra.sr = lv + 5;
    classSkills = FAMILIAR_SKILLS;
    senses = base.senses.split(', ');
    if (base.special) notes.push(base.special);
    notes.push(`Master gains: ${base.master.text || base.master.note}`);
  } else {
    const e = eidolonParts(comp, lv, unchained, master, warnings, notes);
    ({ base, size, speed, natural, attacks, scores, scoreParts, speedParts, resistFrom, drParts } = e);
    tableRow = e.row;
    hd = e.row[0]; bab = e.row[1];
    saves = Object.fromEntries(['fortitude', 'reflex', 'will'].map((s) => [s, base.good.includes(s) ? e.row[2] : e.row[3]]));
    skillRanks = e.row[4]; featCount = e.row[5];
    special = eidolonTable(unchained).slice(0, lv).flatMap((r) => (r[10] ? r[10].split(', ') : []));
    increasesAt = [5, 10, 15].filter((n) => lv >= n);
    classSkills = [...EIDOLON_SKILLS, ...(comp.classSkills || []).slice(0, 4)];
    senses = ['darkvision 60 ft.', ...e.senses];
    Object.assign(extra, { skills: e.skills, resist: e.resist, immune: e.immune, dr: e.dr, sr: e.sr, pool: e.pool, riders: e.riders, reach: e.reach, subtype: e.subtype, maneuver: e.maneuver, daily: e.daily });
  }

  // Improved evasion takes the place of evasion.
  if (special.includes('improved evasion')) special = special.filter((x) => x !== 'evasion');
  // Ability score increases (+1 each) at the table's levels.
  const increases = (comp.increases || []).filter((a) => ABILITIES.includes(a)).slice(0, increasesAt.length);
  for (const a of increases) {
    if (scores[ABILITIES.indexOf(a)] == null) continue;
    scores[ABILITIES.indexOf(a)] += 1;
    scoreParts[ABILITIES.indexOf(a)].push(['Ability score increase', 1]);
  }
  // A hunter's animal focus on her companion: it keeps the aspect until she changes it (two from 8th level).
  const focusLv = kind === 'animal' ? focusLevel(master.classes) : 0;
  const aspects = focusLv ? [...new Set(comp.focus || [])].filter((k) => ASPECT_NAMES[k]).slice(0, focusLv >= 8 ? 2 : 1).map((k) => aspect(k, focusLv)) : [];
  for (const asp of aspects) {
    for (const x of asp.bonuses) {
      if (ABILITIES.includes(x.stat) && scores[ABILITIES.indexOf(x.stat)] != null) {
        scores[ABILITIES.indexOf(x.stat)] += x.value;
        scoreParts[ABILITIES.indexOf(x.stat)].push([`Animal focus (${asp.label.toLowerCase()})`, x.value]);
      }
      else if (x.stat.startsWith('skill:')) extra.skills[x.stat.slice(6)] = (extra.skills[x.stat.slice(6)] || 0) + x.value;
      else if (x.stat === 'speed') {
        speed = String(speed).replace(/^(\d+)/, (n) => String(Number(n) + x.value));
        (speedParts.land ||= []).push([`Animal focus (${asp.label.toLowerCase()})`, x.value]);
      }
    }
    senses.push(...asp.senses);
    for (const [, text] of asp.situational) notes.push(text);
  }
  if (focusLv && !aspects.length) warnings.push('Pick its animal focus aspect.');
  if (increases.length < increasesAt.length) warnings.push(`Pick ${increasesAt.length - increases.length} more ability score increase${increasesAt.length - increases.length === 1 ? '' : 's'} (+1 each).`);
  // Conditions: fatigue and the like lower Strength and Dexterity; helpless drops Dex to 0.
  // Scores fixed by hand from their Show math popup (see handFixes.js) change everything that uses them.
  for (const [i, ab] of ABILITIES.entries()) {
    const hand = fixBy(comp.fixes, `ability:${ab}`);
    if (scores[i] == null || !hand) continue;
    scores[i] += hand;
    scoreParts[i].push([fixLabel(comp.fixes[`ability:${ab}`].why), hand]);
  }
  for (const [i, ab] of ABILITIES.entries()) if (scores[i] != null && cond[ab]) scoreParts[i].push(['Conditions', cond[ab]]);
  scores = scores.map((n, i) => (n == null ? null : cond.zeroScores.includes(ABILITIES[i]) ? 0 : Math.max(0, n + (cond[ABILITIES[i]] || 0))));
  const m = Object.fromEntries(ABILITIES.map((a, i) => [a, mod(scores[i])]));
  const abilities = Object.fromEntries(ABILITIES.map((a, i) => [a, scores[i]]));

  // Armor or barding it wears.
  const armor = comp.armor?.name ? comp.armor : null;
  const maxDex = armor && Number.isInteger(armor.maxDex) ? armor.maxDex : Infinity;
  const armorCheck = armor ? Math.min(0, armor.check || 0) : 0;

  // Hit points: the average of each Hit Die (d8, or d10 for an eidolon) plus Con. A familiar has half its master's.
  const die = kind === 'eidolon' ? 10 : 8;
  const toughness = featHas('toughness').length ? Math.max(3, hd) : 0;
  const hpMax = kind === 'familiar'
    ? Math.max(1, Math.floor((master.hpMax || 2) / 2))
    : Math.max(hd, Math.floor(hd * (die + 1) / 2) + m.con * hd + toughness);
  const hp = { max: hpMax, current: Math.min(hpMax, comp.hpCurrent ?? hpMax) };
  const avg = Math.floor(hd * (die + 1) / 2);
  const hpMath = kind === 'familiar' ? shownMath(hpMax, [[`Half its master’s ${master.hpMax || 2}, rounded down`, hpMax]])
    : shownMath(hpMax, [[`${hitDice(hd)} at the average of a d${die}`, avg], [`Constitution modifier × ${hitDice(hd)}`, m.con * hd], ['Toughness', toughness]], undefined, 'At least 1 a Hit Die');
  hp.status = STATUS(hp, abilities.con ?? 10, kind);

  const sizeMod = SIZE_MOD[size] ?? 0;
  // Bigger creatures get more on combat maneuvers, smaller ones less.
  const special2 = SIZES.indexOf(size) - SIZES.indexOf('Medium');
  natural += feats.filter((f) => f.info?.natural).length;
  const loseDex = cond.loseDexToAc;
  const dex = Math.min(m.dex, maxDex);
  const dexAc = loseDex ? Math.min(0, dex) : dex;
  const dodge = loseDex ? 0 : featHas('dodge').reduce((s, f) => s + f.info.dodge, 0);
  const armorBonus = armor ? Math.max(0, Number(armor.bonus) || 0) : 0;
  const ac = {
    total: 10 + armorBonus + dexAc + natural + sizeMod + dodge + cond.ac,
    touch: 10 + dexAc + sizeMod + dodge + cond.ac,
    flatFooted: 10 + armorBonus + Math.min(0, dex) + natural + sizeMod + cond.ac,
  };
  const featSave = (s) => featHas('saves').reduce((t, f) => t + (f.info.saves[s] || 0), 0);
  const savesOut = {
    fortitude: saves.fortitude + m.con + featSave('fortitude') + cond.saves,
    reflex: saves.reflex + m.dex + featSave('reflex') + cond.saves,
    will: saves.will + m.wis + featSave('will') + cond.saves,
  };
  // Tiny and smaller creatures use Dexterity for combat maneuvers, and so does anyone with Agile Maneuvers.
  const cmbAbility = SIZES.indexOf(size) <= SIZES.indexOf('Tiny') || (featHas('agileManeuvers').length && m.dex > m.str) ? m.dex : m.str;
  const cmb = bab + cmbAbility + special2 + cond.attack;
  const cmd = 10 + bab + m.str + dexAc + special2 + dodge + cond.ac;
  const initiative = m.dex + featHas('initiative').reduce((s, f) => s + f.info.initiative, 0) + cond.initiative;

  // What makes each number, for right-clicking it on the companion's sheet.
  const sizeWord = `Size (${size})`;
  const dexWord = loseDex ? 'Dexterity (lost; only a penalty counts)' : dex < m.dex ? `Dexterity (capped at +${maxDex} by armor)` : 'Dexterity';
  const featParts = (key, get) => featHas(key).map((f) => [f.name, get(f)]);
  const armorPart = [armor?.name || 'Armor', armorBonus];
  const acParts = [['Base', 10], armorPart, [dexWord, dexAc], ['Natural armor', natural], [sizeWord, sizeMod], ...featParts('dodge', (f) => f.info.dodge).map(([n, v]) => [n, loseDex ? 0 : v]), ['Conditions', cond.ac]];
  const baseSaveWord = kind === 'familiar' ? 'Base save (its own or its master’s, whichever is better)' : `Base save (${hitDice(hd)})`;
  const SAVE_AB = { fortitude: ['Constitution', 'con'], reflex: ['Dexterity', 'dex'], will: ['Wisdom', 'wis'] };
  const cmbWord = cmbAbility === m.dex && cmbAbility !== m.str ? 'Dexterity (Tiny or smaller, or Agile Maneuvers)' : 'Strength';
  const math = {
    abilities: Object.fromEntries(ABILITIES.map((a, i) => [a, scores[i] == null ? null
      : shownMath(scores[i], scoreParts[i] || [], `Modifier ${m[a] >= 0 ? '+' : ''}${m[a]}.`, cond.zeroScores.includes(a) ? 'A condition makes it 0' : 'Can’t go below 0')])),
    hp: hpMath,
    ac: {
      total: shownMath(ac.total, acParts),
      touch: shownMath(ac.touch, acParts.filter((p) => p !== armorPart && p[0] !== 'Natural armor'), 'Touch AC leaves out armor and natural armor.'),
      flatFooted: shownMath(ac.flatFooted, [['Base', 10], armorPart, ['Dexterity (only a penalty counts)', Math.min(0, dex)], ['Natural armor', natural], [sizeWord, sizeMod], ['Conditions', cond.ac]]),
    },
    bab: shownMath(bab, [[kind === 'familiar' ? 'Its master’s base attack bonus' : `${hitDice(hd)} on the table`, bab]]),
    saves: Object.fromEntries(Object.entries(SAVE_AB).map(([sv, [word, ab]]) => [sv, shownMath(savesOut[sv],
      [[baseSaveWord, saves[sv]], [`${word} modifier`, m[ab]], ...featHas('saves').map((f) => [f.name, f.info.saves[sv] || 0]), ['Conditions', cond.saves]])])),
    cmb: shownMath(cmb, [['Base attack', bab], [cmbWord, cmbAbility], [sizeWord, special2], ['Conditions', cond.attack]]),
    cmd: shownMath(cmd, [['Base', 10], ['Base attack', bab], ['Strength', m.str], [dexWord, dexAc], [sizeWord, special2], ...featParts('dodge', (f) => f.info.dodge).map(([n, v]) => [n, loseDex ? 0 : v]), ['Conditions', cond.ac]]),
    initiative: shownMath(initiative, [['Dexterity modifier', m.dex], ...featParts('initiative', (f) => f.info.initiative), ['Conditions', cond.initiative]]),
    // By kind: speeds.land, speeds.fly, dr.evil, resist.fire.
    speeds: Object.fromEntries(String(speed).split(', ').map((p) => [speedKind(p), shownMath(Number(/\d+/.exec(p)?.[0]) || 0, speedParts[speedKind(p)] || [],
      cond.halfSpeed ? 'A condition halves it while it lasts.' : undefined)])),
    dr: Object.fromEntries(extra.dr.map((d) => [d.split('/')[1], shownMath(Number(/\d+/.exec(d)?.[0]) || 0, drParts[d.split('/')[1]] || [])])),
    resist: Object.fromEntries(Object.entries(extra.resist).map(([t, n]) => {
      const best = resistFrom.find((r) => r.type === t && r.value === n);
      const others = resistFrom.filter((r) => r.type === t && r !== best).map((r) => `${r.from} ${r.value}`);
      return [t, shownMath(n, [[best?.from || 'Resistance', n]], others.length ? `Only the best of each kind counts, so these don’t add: ${others.join(', ')}.` : undefined)];
    })),
  };

  // Natural attacks: primary at full bonus, secondary at −5 (−2 with Multiattack) and half Strength.
  const list = attacks;
  for (const f of featHas('stepUp')) {
    const a = list.find((x) => single(x.name) === single((f.choice || '').toLowerCase()));
    if (a?.dice) a.dice = STEP_UP[a.dice] || a.dice;
    else warnings.push(`${f.name}: name one of its attacks, like Improved Natural Attack (bite).`);
  }
  const total = list.reduce((s, a) => s + (a.rake ? 0 : a.count), 0);
  const multi = featHas('multiattack').length > 0 || (special.includes('multiattack') && total >= 3);
  if (special.includes('multiattack') && total < 3) notes.push('Multiattack: with fewer than 3 natural attacks, it can make a second attack with one of them at −5');
  const finesse = featHas('finesse').length > 0;
  const atkMod = finesse ? Math.max(m.str, m.dex) : m.str;
  const focus = (a, key) => feats.filter((f) => f.info?.[key] && f.choice && single(f.choice.toLowerCase()) === single(a.name)).reduce((s, f) => s + f.info[key], 0);
  const attackList = list.map((a) => {
    const secondary = a.secondary && total > 1;
    const bonus = bab + atkMod + sizeMod - (secondary ? (multi ? 2 : 5) : 0) + focus(a, 'attack') + cond.attack + cond.meleeAttack;
    const strDmg = m.str < 0 ? m.str : (total === 1 && !a.rake) || a.strong ? Math.floor(m.str * 1.5) : secondary ? Math.floor(m.str / 2) : m.str;
    const dmgBonus = strDmg + focus(a, 'damage') + cond.damage;
    const riders = [a.rider, ...extra.riders].filter(Boolean).join(' plus ') || null;
    const dmg = a.dice ? `${a.dice}${dmgBonus ? plus(dmgBonus) : ''}` : '';
    const name = `${a.count > 1 ? `${a.count} ` : ''}${a.name}`;
    const attackMath = shownMath(bonus, [['Base attack', bab], [finesse && m.dex > m.str ? 'Dexterity (Weapon Finesse)' : 'Strength', atkMod], [`Size (${size})`, sizeMod],
      [multi ? 'Secondary attack (with Multiattack)' : 'Secondary attack', secondary ? -(multi ? 2 : 5) : 0], ['Weapon Focus', focus(a, 'attack')], ['Conditions', cond.attack + cond.meleeAttack]]);
    const strWord = m.str < 0 ? 'Strength' : (total === 1 && !a.rake) || a.strong ? 'Strength × 1½ (only natural attack, or a strong one)' : secondary ? 'Strength × ½ (secondary)' : 'Strength';
    const damageMath = a.dice ? shownMath(dmgBonus, [[strWord, strDmg], ['Feats', focus(a, 'damage')], ['Conditions', cond.damage]], `Roll ${a.dice} and add this.`) : null;
    return {
      name, bonus, damage: dmg, rider: riders, secondary, math: { attack: attackMath, ...(damageMath && { damage: damageMath }) },
      text: `${name} ${plus(bonus)}${dmg ? ` (${dmg}${riders ? ` plus ${riders}` : ''})` : riders ? ` (${riders})` : ''}${secondary ? ' secondary' : ''}`,
      ...(a.or && { or: a.or }), ...((a.rake || a.reach > (extra.reach || 5)) && { note: [a.rake && 'only against a foe it’s grappling', a.reach > (extra.reach || 5) && `reach ${a.reach} ft.`].filter(Boolean).join('; ') }),
    };
  });

  // Skills: ranks up to its Hit Dice, plus the ability, +3 for a trained class skill, size, racial bonuses and feats.
  const ranks = Object.fromEntries(Object.entries(comp.skills || {}).filter(([n, r]) => SKILLS.includes(n) && Number.isInteger(r) && r > 0));
  const intBonus = kind === 'familiar' ? 0 : Math.max(0, m.int) * hd;
  const ranksAvailable = skillRanks + intBonus;
  const spent = Object.values(ranks).reduce((s, n) => s + n, 0);
  if (kind !== 'familiar' && spent > ranksAvailable) warnings.push(`${countOf(spent, 'skill ranks')} spent, but it has ${ranksAvailable}.`);
  if (kind !== 'familiar') for (const [n, r] of Object.entries(ranks)) if (r > hd) warnings.push(`${n}: ${countOf(r, 'ranks')}, but no more than its ${hitDice(hd)}.`);
  if (kind === 'animal' && (abilities.int ?? 0) < 3) {
    const off = Object.keys(ranks).filter((n) => !ANIMAL_SKILLS.includes(n));
    if (off.length) warnings.push(`An animal with Intelligence under 3 can only put ranks in animal skills, not ${off.join(', ')}.`);
  }
  const maneuver = extra.maneuver || /fly \d+ ft\.? \((\w+)\)/i.exec(speed)?.[1]?.toLowerCase();
  const skillNames = new Set([...Object.keys(ranks), ...classSkills.filter((n) => SKILLS.includes(n)), ...Object.keys(extra.skills),
    ...(kind === 'familiar' ? Object.keys(base.skills) : []), ...(kind === 'familiar' ? Object.keys(master.skills || {}).filter((n) => master.skills[n] > 0) : [])]);
  const skills = [...skillNames].filter((n) => SKILLS.includes(n)).sort().map((name) => {
    // A familiar uses its master's ranks when they're better than its own.
    const r = kind === 'familiar' ? Math.max(ranks[name] || 0, master.skills?.[name] || 0) : ranks[name] || 0;
    const ab = abilityOfSkill(name);
    const cls = classSkills.includes(name) && r > 0 ? 3 : 0;
    const featBonus = feats.reduce((s, f) => {
      if (f.info?.skillFocus && f.choice?.toLowerCase() === name.toLowerCase()) return s + (r >= 10 ? 6 : 3);
      if (f.info?.skillPair?.includes(name)) return s + (r >= 10 ? 4 : 2);
      return s;
    }, 0);
    const sizeBonus = name === 'Stealth' ? SIZE_STEALTH[size] || 0 : name === 'Fly' ? (SIZE_FLY[size] || 0) + (MANEUVER_FLY[maneuver] || 0) : 0;
    const condBonus = cond.skillsAll + (cond.skillsByAbility[ab] || 0) + (cond.skillsNamed[name] || 0);
    const armorPen = ARMOR_SKILLS.includes(name) ? armorCheck : 0;
    let totalSkill = r + m[ab] + cls + featBonus + sizeBonus + (extra.skills[name] || 0) + condBonus + armorPen;
    const AB_WORD = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' };
    const tail = [['Conditions', condBonus], ['Armor check penalty', armorPen]];
    let skillMath = shownMath(totalSkill, [[kind === 'familiar' && r > (ranks[name] || 0) ? 'Ranks (its master’s)' : 'Ranks', r], [`${AB_WORD[ab]} modifier`, m[ab]], ['Class skill (with a rank)', cls],
      ['Feats', featBonus], [name === 'Fly' ? 'Size and flying' : 'Size', sizeBonus], ['Racial, evolution and focus bonuses', extra.skills[name] || 0], ...tail]);
    // The Bestiary's own totals for a familiar already count its size and racial bonuses.
    if (kind === 'familiar' && base.skills[name] != null) {
      const listed = base.skills[name] - mod(base.scores[ABILITIES.indexOf(ab)]) + m[ab] + condBonus + armorPen;
      if (listed > totalSkill) {
        totalSkill = listed;
        skillMath = shownMath(listed, [['Bestiary listing, less its ability modifier', base.skills[name] - mod(base.scores[ABILITIES.indexOf(ab)])], [`${AB_WORD[ab]} modifier`, m[ab]], ...tail],
          'The Bestiary’s total counts its size and racial bonuses, and is higher than working it out from ranks.');
      }
    }
    return { name, ranks: r, total: totalSkill, classSkill: classSkills.includes(name), math: skillMath };
  });

  // Feats: as many as the table gives (a familiar keeps its own). Notes for the ones used in a fight.
  if (kind !== 'familiar' && ownFeats.length > featCount) warnings.push(`${countOf(ownFeats.length, 'feats')} picked, but it has ${featCount}.`);
  const pa = 1 + Math.floor(bab / 4);
  const fill = (t, f) => t.replace(/\{paAttack\}/g, pa).replace(/\{paDamage\}/g, 2 * pa).replace(/\{paDamage2h\}/g, 3 * pa)
    .replace(/\{aoo\}/g, 1 + Math.max(0, m.dex)).replace(/\{con\}/g, abilities.con ?? 0).replace(/\{choice\}/g, f.choice || '');
  for (const f of feats) if (f.info?.note && f.slug !== 'power-attack') notes.push(fill(f.info.note[1], f));
  // Power Attack with natural attacks: half the damage on secondary ones, half again with a single attack.
  if (feats.some((f) => f.slug === 'power-attack')) notes.push(`Power Attack: −${pa} attack, +${2 * pa} damage (+${3 * pa} with a single natural attack, +${pa} with secondary ones)`);

  // Tricks (animals): 3 per point of Intelligence, plus the table's bonus tricks.
  let tricks = null;
  if (kind === 'animal') {
    const bonus = tableRow[8];
    const picked = (comp.tricks || []).filter((t) => TRICKS.includes(t));
    const used = picked.reduce((s, t) => s + (t === 'Attack (any creature)' ? 2 : 1), 0);
    const limit = (abilities.int ?? 0) >= 3 ? null : 3 * (abilities.int || 0) + bonus;
    if (limit !== null && used > limit) warnings.push(`${countOf(used, 'tricks')} known, but it can learn ${limit}.`);
    tricks = { picked, used, limit, bonus };
  }

  const conditionNotes = describeConditions(comp.conditions || []);
  if (cond.halfSpeed) notes.push('Moves at half speed (a condition)');
  if (kind === 'eidolon') notes.push('An eidolon doesn’t heal naturally; it heals by magic, or returns at half hit points the day after it’s slain');
  if (armor) notes.push(`Wears ${armor.name}: +${armorBonus} armor${Number.isInteger(armor.maxDex) ? `, max Dex +${armor.maxDex}` : ''}${armorCheck ? `, ${armorCheck} on Str and Dex skills` : ''}`);

  // Abilities it can use so many times a day, with how many are spent (comp.dailyUsed, { key: n }); a night's rest clears them.
  const daily = extra.daily
    .map((d) => ({ ...d, max: d.layOnHands ? Math.max(1, Math.floor(hd / 2) + m.cha) : d.max }))
    .filter((d) => d.max > 0)
    .map((d) => ({ key: d.key, name: d.name, max: d.max, unit: d.unit, used: Math.min(d.max, Math.max(0, Number(comp.dailyUsed?.[d.key]) || 0)) }));

  return applyCompanionFixes({
    daily,
    kind, kindName: COMPANION_KINDS[kind], name: comp.name, base: { key: base.key, name: base.name, book: base.book || null, entryId: base.entryId || null },
    level: lv, from, unchained: kind === 'eidolon' ? unchained : false, subtype: extra.subtype,
    type: kind === 'animal' ? (/\(vermin\)/.test(base.name) ? 'vermin' : /\(plant\)/.test(base.name) ? 'plant' : 'animal') : kind === 'familiar' ? 'magical beast' : 'outsider',
    size, speed, senses: [...new Set(senses)], abilities, mods: m, hd, hp, ac, bab, cmb, cmd, initiative, saves: savesOut,
    math: { ...math, skillRanks: kind === 'familiar' ? null : shownMath(ranksAvailable, [['Companion table', skillRanks], [`Intelligence modifier × ${hitDice(hd)}`, intBonus]]),
      ...(kind === 'familiar' && extra.sr && { sr: shownMath(extra.sr, [['Its master’s level', lv], ['Familiar', 5]]) }) },
    attacks: attackList, reach: extra.reach, skills, skillRanks: { available: kind === 'familiar' ? null : ranksAvailable, spent },
    feats: feats.map((f) => f.name), featSlots: kind === 'familiar' ? null : featCount, special,
    // Its special attacks and qualities, evolutions' notes and the like, as lines of text
    abilityNotes: [...new Set(notes)],
    defenses: {
      resist: Object.entries(extra.resist).sort(([a], [b]) => a.localeCompare(b)).map(([t, n]) => `${t} ${n}`).join(', ') || null,
      immune: [...new Set(extra.immune)].join(', ') || null,
      dr: extra.dr.join(', ') || null,
      sr: extra.sr,
    },
    conditions: comp.conditions || [], conditionNotes,
    increases: { at: increasesAt, picked: increases }, tricks, evolutions: kind === 'eidolon' ? (comp.evolutions || []) : null,
    pool: extra.pool, warnings,
    // The hunter's animal focus on it: the aspects it has, and how many it can have (0 if its master has none).
    focus: { picked: aspects.map((a) => a.value), most: focusLv ? (focusLv >= 8 ? 2 : 1) : 0 },
  }, comp.fixes);
}

// "30 ft." is its land speed; "fly 60 ft. (good)" is a fly speed.
const speedKind = (part) => (/^\d/.test(part) ? 'land' : part.split(' ')[0]);
/** Each speed in a speed line, as math parts from where it's listed: { land: [[from, 30]], fly: [[from, 60]] }. */
function speedsOf(text, from) {
  return Object.fromEntries(String(text).split(', ').map((p) => [speedKind(p), [[from, Number(/\d+/.exec(p)?.[0]) || 0]]]));
}

/** The eidolon's form, size, attacks and the rest after its subtype's and its own evolutions (see eidolons.js). */
function eidolonParts(comp, lv, unchained, master, warnings, notes) {
  const row = eidolonTable(unchained)[lv - 1];
  let base = FORM_BY_KEY[comp.base] || EIDOLON_FORMS[0];
  if (unchained && base.apgOnly) {
    warnings.push('An unchained summoner’s eidolon is a biped, quadruped or serpentine; aquatic and tauric are for the original summoner.');
  }
  // Pathfinder Unchained: a subtype, which must allow the base form and be within one alignment step of the summoner.
  const st = unchained ? EIDOLON_SUBTYPES[comp.subtype] : null;
  const picks = comp.subtypePicks || {};
  if (unchained) {
    if (!st) warnings.push('Pick the eidolon’s subtype (angel, demon, protean…).');
    else {
      if (!st.forms.includes(base.key)) warnings.push(`${aOrAn(st.name) === 'an' ? 'An' : 'A'} ${st.name.toLowerCase()} eidolon can only be ${st.forms.join(' or ')}.`);
      if (master.alignment && !st.alignment.some((a) => withinOneStep(a, master.alignment))) {
        warnings.push(`${aOrAn(st.name) === 'an' ? 'An' : 'A'} ${st.name.toLowerCase()} eidolon is ${st.alignment.join(' or ')}, more than one step from its summoner’s ${master.alignment}: it won’t come when called.`);
      }
      if (st.element && !ELEMENTS.includes(picks.element)) warnings.push('Elemental eidolon: pick its element.');
    }
  }
  const grants = st ? subtypeGrants(comp.subtype, lv, picks) : { evo: [], resist: {}, immune: [], dr: null, pool: 0, saves: [], notes: [] };
  if (st) {
    notes.push(`${st.name} subtype${picks.element ? ` (${picks.element})` : ''}`);
    for (const s of grants.saves) notes.push(s);
    for (const n of grants.notes) notes.push(n);
    for (const e of grants.evo) if (e.choice === null) warnings.push(`${st.name} subtype: pick the ${e.key === 'grab' ? 'attack its grab uses' : 'ability score its ability increase raises'}.`);
  } else if (!unchained) notes.push(`Free evolutions: ${base.free}`);

  // Evolutions it bought, checked against the rules: cost, summoner level, base form, subtype and what each needs.
  const bought = (comp.evolutions || []).filter((e) => EVOLUTION_BY_KEY[e?.key]);
  const baseEvo = (st?.base?.[base.key] || []).map(([key, choice]) => ({ key, ...(choice && { choice }), free: true, base: true }));
  const all = [...baseEvo, ...grants.evo.filter((e) => e.choice !== null), ...bought];
  const keys = all.map((e) => e.key);
  const count = (k, choice) => all.filter((e) => e.key === k && (choice === undefined || e.choice === choice)).length;
  const limbs = new Set([...base.limbs, ...all.filter((e) => e.key === 'limbs').map((e) => e.choice), ...(keys.includes('tail') ? ['tail'] : []), ...(keys.includes('flight') ? ['flight'] : [])]);
  // Unchained: any base form can be made Small.
  const small = base.small || (unchained && comp.small === true);
  let size = small ? 'Small' : 'Medium';
  if (keys.includes('large')) size = keys.includes('huge') ? 'Huge' : 'Large';
  let spent = 0;
  for (const e of bought) {
    const ev = evolutionRules(EVOLUTION_BY_KEY[e.key], unchained);
    let cost = ev.cost;
    // Unchained: raising Strength or Constitution on a Large or Huge eidolon costs 4.
    if (unchained && e.key === 'ability-increase' && ['str', 'con'].includes(e.choice) && size !== 'Medium') cost = 4;
    spent += cost;
    if (ev.apgOnly && unchained) warnings.push(`${ev.name} is only for the original summoner’s eidolon.`);
    if (ev.min && lv < ev.min) warnings.push(`${ev.name} needs a summoner of ${ev.min}th level or higher.`);
    if (ev.forms && !ev.forms.includes(base.key)) warnings.push(`${ev.name} is only for ${ev.forms.join(' or ')} eidolons.`);
    if (unchained && ev.subtypes && st && !ev.subtypes.includes(comp.subtype)) warnings.push(`${ev.name} isn’t open to ${st.name.toLowerCase()} eidolons.`);
    if (unchained && ev.subtypeDr && !grants.dr) warnings.push(`${ev.name} needs damage reduction from its subtype.`);
    if (ev.up && !keys.includes(ev.up)) warnings.push(`${ev.name} goes on top of ${EVOLUTION_BY_KEY[ev.up].name.toLowerCase()}.`);
    const need = ev.needs;
    if (need && !(need === 'limbs' ? limbs.has('arms') || limbs.has('legs') : limbs.has(need) || keys.includes(need))) {
      warnings.push(`${ev.name} needs ${['arms', 'legs'].includes(need) ? `limbs (${need})` : need === 'limbs' ? 'limbs' : `the ${EVOLUTION_BY_KEY[need]?.name.toLowerCase() || need} evolution`}.`);
    }
    if (ev.choose && !e.choice) warnings.push(`${ev.name}: pick what it applies to.`);
    if (ev.size === 'Large' && small) warnings.push('Large needs a Medium eidolon.');
  }
  // How many times each can be taken.
  if (count('improved-natural-armor') + (base.key === 'aquatic' ? 1 : 0) > 1 + Math.floor(lv / 5)) warnings.push(`Improved natural armor can be taken ${1 + Math.floor(lv / 5)} time${lv >= 5 ? 's' : ''} at this level.`);
  for (const ab of ABILITIES) if (count('ability-increase', ab) > 1 + Math.floor(lv / 6)) warnings.push(`Ability increase can raise one score ${1 + Math.floor(lv / 6)} time${lv >= 6 ? 's' : ''} at this level.`);
  for (const k of ['improved-damage', 'resistance', 'skilled', 'immunity']) {
    const choices = all.filter((e) => e.key === k).map((e) => e.choice);
    if (new Set(choices).size < choices.length) warnings.push(`${EVOLUTION_BY_KEY[k].name} applies to something different each time.`);
  }
  // Unless its text says otherwise, each evolution can be taken only once.
  for (const k of new Set(bought.map((e) => e.key))) {
    const ev = evolutionRules(EVOLUTION_BY_KEY[k], unchained);
    if (ev.many || ev.max || ev.repeat) continue;
    const mine = bought.filter((e) => e.key === k);
    const owned = all.filter((e) => e.free && e.key === k && k !== 'bite');
    if (mine.length > 1) warnings.push(`${ev.name} can be taken only once.`);
    else if (owned.some((e) => (e.choice || null) === (mine[0].choice || null))) warnings.push(`${ev.name}: it already has this from its subtype.`);
  }
  // Limbs set how many of some attacks it can have: claws for each pair of arms (and one pair of legs), pincers and
  // slams for each pair of arms, stings and tail slaps for each tail. The base form's own count too.
  const start = { arms: 0, legs: 0, tail: 0, claws: 0, slam: 0, pincers: 0, sting: 0, 'tail-slap': 0 };
  if (baseEvo.length) {
    for (const e of baseEvo) {
      if (e.key === 'limbs') start[e.choice] += 1;
      else if (e.key in start) start[e.key] += 1;
    }
  } else {
    for (const part of base.free.split(/,\s*/)) {
      const m2 = /^(limbs \((arms|legs)\)|tail slap|tail|claws|slam|pincers|sting)(?: \((\d+)\))?$/.exec(part.trim());
      if (!m2) continue;
      const key = m2[2] || (m2[1] === 'tail slap' ? 'tail-slap' : m2[1]);
      start[key] += Number(m2[3]) || 1;
    }
  }
  const have = (k, choice) => start[choice || k] + bought.filter((e) => e.key === k && (!choice || e.choice === choice)).length;
  const arms = have('limbs', 'arms');
  const legs = have('limbs', 'legs');
  const tails = have('tail');
  if (have('claws') > arms + Math.min(1, legs)) warnings.push(`Claws can be taken once for each pair of arms and one pair of legs (${arms + Math.min(1, legs)} here).`);
  for (const k of ['pincers', 'slam']) if (have(k) > arms) warnings.push(`${EVOLUTION_BY_KEY[k].name} can be taken once for each pair of arms (${arms} here).`);
  for (const k of ['sting', 'tail-slap']) if (have(k) > tails) warnings.push(`${EVOLUTION_BY_KEY[k].name} can be taken once for each tail (${tails} here).`);
  for (const k of ['breath-extra', 'fast-healing-more']) if (count(k) > EVOLUTION_BY_KEY[k].max()) warnings.push(`${EVOLUTION_BY_KEY[k].name} can be taken ${EVOLUTION_BY_KEY[k].max()} times at most.`);
  if (count('huge') && lv < 13) warnings.push('Huge needs a summoner of 13th level or higher.');
  // Extra Evolution adds a point each time the summoner takes it.
  const pool = row[8] + grants.pool + (master.featIds || []).filter((id) => /feats\/extra-evolution$/.test(id)).length;
  if (spent > pool) warnings.push(`${spent} evolution points spent, but the pool has ${pool}.`);

  // Now what they do.
  const scores = base.scores.map((n, i) => n + (i < 2 ? row[7] : 0));
  // What makes each score, for showing its math.
  const scoreParts = base.scores.map((n, i) => [[`Base form (${base.name})`, n], ['Eidolon table', i < 2 ? row[7] : 0]]);
  let natural = base.natural + row[6];
  // An unchained subtype's base-form evolutions give its starting attacks instead.
  const list = baseEvo.length ? [] : parseAttacks(base.attacks);
  const speeds = {};
  for (const part of base.speed.split(', ')) {
    const [, kindWord, n] = /^(?:(climb|swim|fly|burrow) )?(\d+)/.exec(part) || [];
    if (n) speeds[kindWord || 'land'] = Number(n);
  }
  const speedParts = speedsOf(base.speed, `Base form (${base.name})`);
  // Legs it gets free with its base form are already in its speed.
  const legs10 = 10 * all.filter((e) => e.key === 'limbs' && e.choice === 'legs' && !e.base).length;
  speeds.land += legs10;
  if (legs10) speedParts.land.push(['Limbs (legs)', legs10]);
  const skills = {};
  const resist = { ...grants.resist };
  const resistFrom = Object.entries(grants.resist).map(([type, value]) => ({ type, value, from: `${st.name} subtype` }));
  const immune = [...grants.immune];
  const dr = grants.dr ? [grants.dr] : [];
  const drParts = grants.dr ? { [grants.dr.split('/')[1]]: [[`${st.name} subtype`, Number(/\d+/.exec(grants.dr)[0])]] } : {};
  const senses = [];
  const riders = [];
  let sr = null;
  let drUp = false;
  for (const e of all) {
    const ev = EVOLUTION_BY_KEY[e.key];
    // Free ones from its subtype say so in its math.
    const evWord = e.from && st ? `${ev.name} (${st.name} subtype)` : ev.name;
    if (ev.attack) {
      const [att] = parseAttacks(ev.attack);
      const had = list.find((a) => single(a.name) === single(att.name));
      // A second bite makes the first one hit harder; claws, pincers and the like add another pair.
      if (had && att.name === 'bite') had.strong = true;
      else if (had) had.count += att.count;
      else list.push({ ...att, rake: Boolean(ev.rake) });
    }
    if (ev.natural) natural += ev.natural;
    if (ev.ability && ABILITIES.includes(e.choice)) {
      scores[ABILITIES.indexOf(e.choice)] += ev.ability;
      scoreParts[ABILITIES.indexOf(e.choice)].push([ev.name, ev.ability]);
    }
    if (ev.skill && SKILLS.includes(e.choice)) skills[e.choice] = Math.max(skills[e.choice] || 0, ev.skill);
    if (ev.speed === 'climb' || ev.speed === 'swim') {
      if (speeds[ev.speed]) speedParts[ev.speed].push([evWord, 20]);
      else speedParts[ev.speed] = [[`${evWord}: as fast as it walks`, speeds.land]];
      speeds[ev.speed] = speeds[ev.speed] ? speeds[ev.speed] + 20 : speeds.land;
    }
    if (ev.sense) senses.push(ev.sense);
    if (ev.resist && e.choice) {
      resist[e.choice] = Math.max(resist[e.choice] || 0, Math.min(15, 5 + 5 * Math.floor(lv / 5)));
      resistFrom.push({ type: e.choice, value: Math.min(15, 5 + 5 * Math.floor(lv / 5)), from: `${evWord}: 5, +5 at 5th and 10th level` });
    }
    if (ev.immune && e.choice) { immune.push(e.choice); delete resist[e.choice]; }
    if (ev.energyAttack && e.choice) riders.push(`1d6 ${e.choice}`);
    // Unchained: adds 5 to the subtype's damage reduction.
    if (ev.dr && unchained && dr[0] && !drUp) { dr[0] = dr[0].replace(/^\d+/, (n) => Number(n) + 5); drUp = true; drParts[dr[0].split('/')[1]]?.push([ev.name, 5]); }
    if (ev.dr && !unchained && e.choice) {
      dr.push(`${keys.includes('dr-10') ? 10 : 5}/${e.choice}`);
      drParts[e.choice] = [[ev.name, keys.includes('dr-10') ? 10 : 5]];
    }
    if (ev.sr) sr = 11 + lv;
    if (ev.note) notes.push(`${ev.name}${e.choice ? ` (${e.choice})` : ''}: ${ev.note}`);
  }
  if (keys.includes('flight')) {
    speeds.fly = speeds.land + 20 * count('flight-speed');
    speedParts.fly = [['Flight: as fast as it walks', speeds.land], [EVOLUTION_BY_KEY['flight-speed'].name, 20 * count('flight-speed')]];
  }
  if (keys.includes('burrow')) {
    speeds.burrow = Math.floor(speeds.land / 10) * 5;
    speedParts.burrow = [['Burrow: half as fast as it walks (rounded down to 5 ft.)', speeds.burrow]];
  }
  const con = mod(scores[2]);
  const half = Math.floor(row[0] / 2);
  if (keys.includes('breath-weapon')) {
    const ev = all.find((e) => e.key === 'breath-weapon');
    notes.push(`Breath weapon: 30-ft. cone or 60-ft. line, ${row[0]}d6 ${ev.choice || 'energy'}, Reflex DC ${10 + half + con} half, ${1 + count('breath-extra')}/day`);
  }
  if (keys.includes('poison')) {
    const ev = all.find((e) => e.key === 'poison');
    notes.push(`Poison (${ev.choice || 'bite or sting'}): Fort DC ${10 + half + con}, 1/round for 4 rounds, 1d4 ${keys.includes('poison-con') ? 'Con' : 'Str'} damage, 1 save`);
  }
  if (keys.includes('web')) notes.push(`Web: 8 a day, ranged touch, 50 ft.; escape DC ${10 + half + con}`);
  if (keys.includes('fast-healing')) notes.push(`Fast healing ${1 + count('fast-healing-more')}`);

  // Size from the Large or Huge evolution.
  if (size === 'Large' || size === 'Huge') {
    const big = size === 'Huge';
    // Unchained halves the Strength and Constitution bonuses.
    const half2 = unchained ? 2 : 1;
    scores[0] += (big ? 16 : 8) / half2; scores[2] += (big ? 8 : 4) / half2; scores[1] -= big ? 4 : 2; natural += big ? 5 : 2;
  }
  if (unchained && small && !base.small) { scores[0] -= 4; scores[1] += 2; scores[2] -= 2; }
  const step = { Small: 0, Medium: 0, Large: 1, Huge: 2 }[size] || 0;
  for (const a of list) {
    const dice = EIDOLON_DICE[single(a.name)];
    if (dice && size !== 'Small') a.dice = dice[step];
    else if (dice && unchained) a.dice = STEP_DOWN[dice[0]] || dice[0];
  }
  for (const e of all.filter((x) => x.key === 'improved-damage' && x.choice)) {
    const a = list.find((x) => single(x.name) === single(e.choice));
    if (a?.dice) a.dice = STEP_UP[a.dice] || a.dice;
  }
  // Natural attacks are limited by level; rakes count as one.
  const attacks = list.reduce((s, a) => s + (a.rake ? 0 : a.count), 0) + (list.some((a) => a.rake) ? 1 : 0);
  if (attacks > row[9]) warnings.push(`${attacks} natural attacks, but an eidolon of this level can have ${row[9]}.`);
  const reach = size === 'Huge' ? (base.key === 'biped' ? 15 : 10) : size === 'Large' && base.key === 'biped' ? 10 : 5;
  // Each reach evolution adds 5 ft. to one attack's reach.
  for (const a of list) a.reach = reach + 5 * all.filter((e) => e.key === 'reach' && e.choice && single(e.choice) === single(a.name)).length;
  const longest = Math.max(reach, ...list.map((a) => a.reach));
  if (unchained && bought.some((e) => e.key === 'pull') && longest < 10) warnings.push('Pull needs a reach of 10 feet or more.');
  const hasAttack = (name) => list.some((a) => single(a.name) === single(name));
  const poison = all.find((e) => e.key === 'poison' && e.choice);
  if (poison && !hasAttack(poison.choice)) warnings.push(`Poison: it has no ${poison.choice} attack.`);
  if (keys.includes('swallow-whole') && !all.some((e) => e.key === 'grab' && e.choice && single(e.choice) === 'bite')) warnings.push('Swallow whole needs grab tied to its bite.');
  if (keys.includes('wing-buffet') && keys.includes('flight-magic')) warnings.push('Wing buffet needs wings, but it flies by magic.');
  if (keys.includes('trample')) {
    const str = mod(scores[0]);
    notes.push(`Trample: ${size === 'Huge' ? '2d6' : size === 'Large' ? '1d8' : '1d6'}${plus(Math.floor(str * 1.5))}, Reflex DC ${10 + half + str} half`);
  }
  if (keys.includes('frightful-presence')) notes.push(`Frightful presence: 30 ft., Will DC ${10 + half + mod(scores[5])} or shaken 3d6 rounds`);
  const maneuver = keys.includes('flight') ? (keys.includes('flight-magic') ? 'perfect' : size === 'Huge' ? 'poor' : size === 'Large' ? 'average' : 'good') : null;
  const speed = [`${speeds.land} ft.`, ...['climb', 'swim', 'burrow'].filter((k) => speeds[k]).map((k) => `${k} ${speeds[k]} ft.`),
    ...(speeds.fly ? [`fly ${speeds.fly} ft. (${maneuver})`] : [])].join(', ');
  return {
    base, row, size, speed, natural, attacks: list, scores, scoreParts, speedParts, resistFrom, drParts, senses, skills, resist, immune, dr, sr, riders, maneuver,
    reach: reach > 5 ? reach : null, subtype: st ? { key: comp.subtype, name: st.name } : null, pool: { size: pool, spent },
    daily: [
      ...(keys.includes('breath-weapon') ? [{ key: 'breath-weapon', name: 'Breath weapon', max: 1 + count('breath-extra'), unit: 'uses' }] : []),
      ...(keys.includes('web') ? [{ key: 'web', name: 'Web', max: 8, unit: 'uses' }] : []),
      // An agathion lays on hands as a paladin of its Hit Dice: half its Hit Dice plus its Charisma modifier a day.
      ...(comp.subtype === 'agathion' && unchained && lv >= 8 ? [{ key: 'lay-on-hands', name: 'Lay on hands', layOnHands: true, unit: 'uses' }] : []),
    ],
  };
}

/** What a familiar gives its master, for the master's sheet: { name, bonuses, notes }, or null for other companions. */
export function familiarGift(comp) {
  if (comp?.kind !== 'familiar') return null;
  const f = FAMILIAR_BY_KEY[comp.base];
  if (!f) return null;
  return {
    name: `${comp.name || f.name} (familiar)`,
    bonuses: f.master.stat ? [{ stat: f.master.stat, type: f.master.type || 'untyped', value: f.master.value }] : [],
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
  let armor = null;
  if (b.armor && typeof b.armor === 'object' && text(b.armor.name, 40)) {
    const whole = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
    if (!whole(b.armor.bonus, 0, 30)) return { problem: 'Armor bonus must be a whole number from 0 to 30.' };
    if (b.armor.maxDex != null && !whole(b.armor.maxDex, 0, 20)) return { problem: 'Max Dex must be a whole number from 0 to 20, or blank.' };
    if (b.armor.check != null && !whole(b.armor.check, -20, 0)) return { problem: 'Armor check penalty must be from −20 to 0.' };
    armor = { name: text(b.armor.name, 40), bonus: b.armor.bonus, maxDex: b.armor.maxDex ?? null, check: b.armor.check ?? 0 };
  }
  const p = b.subtypePicks && typeof b.subtypePicks === 'object' ? b.subtypePicks : {};
  return {
    build: {
      increases: list(b.increases, 4).filter((a) => ABILITIES.includes(a)),
      feats: list(b.feats, 12).map((f) => text(f, 60)).filter(Boolean),
      skills,
      evolutions,
      tricks: list(b.tricks, 20).filter((t) => TRICKS.includes(t)),
      ...(list(b.focus, 2).some((k) => ASPECT_NAMES[k]) && { focus: [...new Set(list(b.focus, 2).filter((k) => ASPECT_NAMES[k]))] }),
      classSkills: list(b.classSkills, 4).filter((n) => SKILLS.includes(n)),
      subtype: EIDOLON_SUBTYPES[b.subtype] ? b.subtype : '',
      small: b.small === true,
      subtypePicks: {
        ...(ABILITIES.includes(p.ability) && { ability: p.ability }),
        ...(text(p.grab, 20) && { grab: text(p.grab, 20) }),
        ...(ELEMENTS.includes(p.element) && { element: p.element }),
      },
      conditions: [...new Set(list(b.conditions, 20).filter((c) => CONDITION_NAMES.includes(c)))],
      armor,
    },
  };
}
