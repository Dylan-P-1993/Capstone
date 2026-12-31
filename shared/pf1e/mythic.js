// Mythic rules from Mythic Adventures. The creator, the server and the sheet all use these.
// A mythic character gains tiers (1 to 10) at the levels the player marks, and follows one mythic path.

import { shownMath } from './sheetMath.js';

const ABILITIES = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
const MA = 'pf1e:ma:rules/mythic-heroes';
export const MAX_TIER = 10;

/** The six paths: bonus HP per tier, the 1st-tier feature to choose from, the 10th-tier capstone and the ability lists. */
export const MYTHIC_PATHS = {
  archmage: {
    name: 'Archmage', hp: 3, about: 'Arcane spellcasting of legendary power.',
    feature: { name: 'Archmage Arcana', prefix: `${MA}/archmage/archmage-features/archmage-arcana/` },
    capstone: { id: `${MA}/archmage/archmage-features/true-archmage`, name: 'True Archmage' },
    lists: `${MA}/archmage/archmage-features/`,
  },
  champion: {
    name: 'Champion', hp: 5, about: 'Unmatched skill with weapons in battle.',
    feature: { name: 'Champion’s Strike', prefix: `${MA}/champion/champion-features/champions-strike/` },
    capstone: { id: `${MA}/champion/champion-features/legendary-champion`, name: 'Legendary Champion' },
    lists: `${MA}/champion/champion-features/`,
  },
  guardian: {
    name: 'Guardian', hp: 5, about: 'A wall that shields allies and outlasts enemies.',
    feature: { name: 'Guardian’s Call', prefix: `${MA}/guardian/guardian-features/guardians-call/` },
    capstone: { id: `${MA}/guardian/guardian-features/true-defender`, name: 'True Defender' },
    lists: `${MA}/guardian/guardian-features/`,
  },
  hierophant: {
    name: 'Hierophant', hp: 4, about: 'Divine magic and a direct line to the gods.',
    feature: { name: 'Divine Surge', prefix: `${MA}/hierophant/hierophant-features/divine-surge/` },
    capstone: { id: `${MA}/hierophant/hierophant-features/divine-vessel`, name: 'Divine Vessel' },
    lists: `${MA}/hierophant/hierophant-features/`,
  },
  marshal: {
    name: 'Marshal', hp: 4, about: 'A leader who makes the whole party better.',
    feature: { name: 'Marshal’s Order', prefix: `${MA}/marshal/marshal-features/marshals-order/` },
    capstone: { id: `${MA}/marshal/marshal-features/visionary-commander`, name: 'Visionary Commander' },
    lists: `${MA}/marshal/marshal-features/`,
  },
  trickster: {
    name: 'Trickster', hp: 4, about: 'Skill, stealth and striking where it hurts.',
    feature: { name: 'Trickster Attack', prefix: `${MA}/trickster/trickster-features/trickster-attack/` },
    capstone: { id: `${MA}/trickster/trickster-features/supreme-trickster`, name: 'Supreme Trickster' },
    lists: `${MA}/trickster/`,
  },
};

// Every path can also pick from the universal path abilities.
const UNIVERSAL_LISTS = `${MA}/mythic-heroes/universal-path-abilities/`;
const BASE = `${MA}/mythic-heroes/base-mythic-abilities/`;
// The one path ability that can be taken more than once (up to three times), for +2 mythic power each time.
export const EXTRA_MYTHIC_POWER = `${UNIVERSAL_LISTS}1st-tier-universal-path-abilities/extra-mythic-power`;
// Another mythic feat each time, up to half the tier (at least once).
export const EXTRA_MYTHIC_FEAT = `${UNIVERSAL_LISTS}1st-tier-universal-path-abilities/extra-mythic-feat`;

/**
 * What every mythic character gets at each tier, as [tier, name, rules id slug, what it does].
 * The sheet lists the ones the character has reached.
 */
export const BASE_ABILITIES = [
  [1, 'Hard to Kill', 'hard-to-kill', 'Below 0 HP you stabilize by yourself, and you don’t die until your negative HP reaches double your Con score.'],
  [1, 'Mythic Power', 'mythic-power', 'Uses per day: 3 plus double your tier. Spend them on surge and your path abilities.'],
  [1, 'Surge', 'surge', 'Spend one use of mythic power after any d20 roll to add the surge die to it.'],
  [2, 'Amazing Initiative', 'amazing-initiative', 'Add your tier to initiative. Spend one use of mythic power for an extra standard action on your turn (not to cast a spell).'],
  [3, 'Recuperation', 'recuperation', 'Back to full HP after 8 hours of rest. Spend one use of mythic power and rest an hour to regain half your HP and your daily abilities.'],
  [5, 'Mythic Saving Throws', 'mythic-saving-throws', 'A successful save against a non-mythic spell or ability means no effect at all.'],
  [7, 'Force of Will', 'force-of-will', 'Spend one use of mythic power to reroll your own d20 roll, or force a non-mythic creature to reroll one.'],
  [8, 'Unstoppable', 'unstoppable', 'Spend one use of mythic power to end a condition like blinded, stunned, frightened or paralyzed.'],
  [9, 'Immortal', 'immortal', 'If you’re killed, you come back to life 24 hours later, unless a mythic foe finished you.'],
  [10, 'Legendary Hero', 'legendary-hero', 'You regain one use of mythic power every hour.'],
].map(([tier, name, slug, text]) => ({ tier, name, id: `${BASE}${slug}`, text }));

/** How many tiers a mythic build has. */
// Path abilities that can be taken more than once, and how many times. Every other one, once.
const REPEATS = { 'extra-mythic-power': 3, 'extra-mythic-feat': 5, 'armor-master': 3, 'impervious-body': 3, 'enhanced-ability': 6, 'quick-recovery': 2, 'mythic-sight': 2,
  farwalker: 2, 'fast-healing': 3, confidence: 3, 'supreme-stealth': 3, 'blessed-companion': 3, 'defensive-move': 10 };
// The tier each extra pick needs, for abilities whose rules say so (Impervious Body a second time at 6th tier, a third at 9th).
const REPEAT_TIERS = { 'extra-mythic-feat': [1, 4, 6, 8, 10], 'impervious-body': [3, 6, 9], 'fast-healing': [1, 3, 6], 'blessed-companion': [3, 6, 9] };
/** How many times a path ability can be taken. */
export const timesAllowed = (id) => REPEATS[String(id || '').split('/').pop()] || 1;

export const mythicTier = (mythic) => (mythic ? (mythic.tierLevels || []).length : 0);
/** The die surge adds: d6, then d8 at 4th tier, d10 at 7th and d12 at 10th. */
export const surgeDie = (tier) => (tier >= 10 ? '1d12' : tier >= 7 ? '1d10' : tier >= 4 ? '1d8' : '1d6');
/** Extra feat slots from mythic tiers: one at 1st tier and every odd tier after. */
export const mythicFeatSlots = (tier) => Math.ceil(tier / 2);
/** How many +2 ability boosts a tier gives: one at 2nd tier and every even tier after. */
export const boostCount = (tier) => Math.floor(tier / 2);

/** The tier a path ability needs (1, 3 or 6), read from its rules id, or null if it isn't one of this path's abilities. */
export function pathAbilityTier(id, pathKey) {
  const path = MYTHIC_PATHS[pathKey];
  if (!path || typeof id !== 'string') return null;
  for (const [prefix, list] of [[path.lists, pathKey], [UNIVERSAL_LISTS, 'universal']]) {
    const m = new RegExp(`^${prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(1st|3rd|6th)-tier-${list}-path-abilities/[a-z0-9-]+$`).exec(id);
    if (m) return Number.parseInt(m[1], 10);
  }
  return null;
}

/** Checks the mythic part of a build. Returns a list of problems, empty if it's fine. */
export function mythicProblems(mythic, level) {
  if (mythic == null) return [];
  const problems = [];
  if (typeof mythic !== 'object' || Array.isArray(mythic)) return ['The mythic choices aren’t valid.'];
  const path = MYTHIC_PATHS[mythic.path];
  if (!path) problems.push('Mythic: choose a mythic path.');

  const tierLevels = Array.isArray(mythic.tierLevels) ? mythic.tierLevels : [];
  if (tierLevels.some((l) => !Number.isInteger(l) || l < 1 || l > level)) problems.push('Mythic: a tier is marked at a level your character hasn’t reached.');
  if (tierLevels.length > MAX_TIER) problems.push(`Mythic: ${MAX_TIER} tiers at most.`);
  const tier = tierLevels.length;
  if (!tier) problems.push('Mythic: mark the level where your character gained their first mythic tier.');

  if (path && tier) {
    if (typeof mythic.feature !== 'string' || !mythic.feature.startsWith(path.feature.prefix)) {
      problems.push(`Mythic: choose your ${path.feature.name}.`);
    }
    const abilities = Array.isArray(mythic.abilities) ? mythic.abilities : [];
    if (abilities.length > tier) problems.push('Mythic: one path ability per tier.');
    // The ability picked at a tier can't need a higher tier than that.
    abilities.forEach((id, i) => {
      const needs = pathAbilityTier(id, mythic.path);
      if (needs === null) problems.push(`Mythic: path ability ${i + 1} isn’t a ${path.name} or universal ability.`);
      else if (needs > i + 1) problems.push(`Mythic: the ability picked at tier ${i + 1} needs tier ${needs}.`);
    });
    const counts = {};
    for (const id of abilities) counts[id] = (counts[id] || 0) + 1;
    for (const [id, n] of Object.entries(counts)) {
      if (n > timesAllowed(id)) problems.push(timesAllowed(id) > 1 ? `Mythic: a path ability is picked more than the ${timesAllowed(id)} times it allows.` : 'Mythic: that path ability can only be picked once.');
    }
    // Picks after the first can need a higher tier.
    for (const [slug, tiers] of Object.entries(REPEAT_TIERS)) {
      abilities.map((id, i) => (String(id).endsWith(`/${slug}`) ? i + 1 : null)).filter(Boolean)
        .forEach((at, n) => { if (n > 0 && at < tiers[n]) problems.push(`Mythic: taking that path ability a ${n === 1 ? 'second' : 'third'} time needs tier ${tiers[n]}.`); });
    }
    if (abilities.length < tier) problems.push(`Mythic: choose ${tier - abilities.length} more path abilit${tier - abilities.length === 1 ? 'y' : 'ies'}.`);

    const boosts = Array.isArray(mythic.boosts) ? mythic.boosts : [];
    if (boosts.some((ab) => !ABILITIES.includes(ab)) || boosts.length > boostCount(tier)) problems.push('Mythic: the ability score increases aren’t valid.');
    else if (boosts.length < boostCount(tier)) problems.push('Mythic: choose an ability score to raise for each even tier.');
  }
  return [...new Set(problems)];
}

/**
 * Keeps only the mythic fields the server stores, with tiers in level order.
 * Anything malformed is dropped, so a half-finished build can still show its numbers (mythicProblems reports what's wrong).
 */
export function cleanMythic(mythic, level = 20) {
  if (!mythic || typeof mythic !== 'object' || Array.isArray(mythic)) return null;
  const list = (v) => (Array.isArray(v) ? v : []);
  // Tiers come from mythic trials, not levels, so several can be gained at the same level.
  const tierLevels = list(mythic.tierLevels).filter((l) => Number.isInteger(l) && l >= 1 && l <= level)
    .sort((a, b) => a - b).slice(0, MAX_TIER);
  return {
    path: typeof mythic.path === 'string' ? mythic.path : '',
    tierLevels,
    feature: typeof mythic.feature === 'string' ? mythic.feature : '',
    abilities: list(mythic.abilities).filter((id) => typeof id === 'string'),
    boosts: list(mythic.boosts).filter((ab) => ABILITIES.includes(ab)),
    // A path ability's own pick, by its place in the abilities list, like the ability Enhanced Ability raises: { 2: 'str' }.
    picks: Object.fromEntries(Object.entries(mythic.picks && typeof mythic.picks === 'object' ? mythic.picks : {})
      .filter(([i, v]) => /^\d+$/.test(i) && typeof v === 'string' && v.length <= 40)),
  };
}

/** The +2 increases to each ability from mythic tiers, like { str: 2, con: 4 }. */
export function mythicBoosts(mythic) {
  const out = Object.fromEntries(ABILITIES.map((ab) => [ab, 0]));
  const tier = mythicTier(mythic);
  for (const ab of (mythic?.boosts || []).slice(0, boostCount(tier))) if (ab in out) out[ab] += 2;
  return out;
}

/** The mythic block of a sheet: tier, path, power, surge die, death threshold and what each tier gives. */
export function mythicSheet(mythic, { conScore }) {
  const tier = Math.min(mythicTier(mythic), MAX_TIER);
  const path = MYTHIC_PATHS[mythic?.path];
  if (!tier || !path) return null;
  const extraPower = (mythic.abilities || []).filter((id) => id === EXTRA_MYTHIC_POWER).length * 2;
  const extraFeats = Math.min(Math.max(1, Math.floor(tier / 2)), (mythic.abilities || []).filter((id) => id === EXTRA_MYTHIC_FEAT).length);
  return {
    tier,
    path: mythic.path,
    pathName: path.name,
    hpFromTiers: path.hp * tier,
    hpMath: shownMath(path.hp * tier, [[`${path.hp} for each tier (${path.name} path, tier ${tier})`, path.hp * tier]]),
    powerMax: 3 + 2 * tier + extraPower,
    powerMath: shownMath(3 + 2 * tier + extraPower, [['Base', 3], [`Twice your tier (${tier})`, 2 * tier], [`Extra Mythic Power${extraPower > 2 ? ` ×${extraPower / 2}` : ''}`, extraPower]]),
    surge: surgeDie(tier),
    initiativeBonus: tier >= 2 ? tier : 0,
    initiativeMath: shownMath(tier >= 2 ? tier : 0, [[`Your tier (${tier}), from 2nd tier`, tier >= 2 ? tier : 0]]),
    featSlots: mythicFeatSlots(tier) + extraFeats,
    featMath: shownMath(mythicFeatSlots(tier) + extraFeats, [[`1 at 1st tier and every odd tier (tier ${tier})`, mythicFeatSlots(tier)], [`Extra Mythic Feat${extraFeats > 1 ? ` ×${extraFeats}` : ''}`, extraFeats]]),
    // Hard to Kill: dies at negative HP equal to double the Con score, instead of the Con score.
    deadAt: -2 * conScore,
    deadMath: shownMath(-2 * conScore, [[`Twice your Constitution score (${conScore}), below 0`, -2 * conScore]], 'Hard to Kill: without it you’d die at your Constitution score below 0.'),
    tierLevels: [...mythic.tierLevels].sort((a, b) => a - b),
    base: BASE_ABILITIES.filter((b) => b.tier <= tier),
    feature: mythic.feature,
    abilities: mythic.abilities || [],
    boosts: (mythic.boosts || []).slice(0, boostCount(tier)),
    capstone: tier >= MAX_TIER ? path.capstone : null,
  };
}

// Path abilities that are always on, by the last part of their rules id: what each does to the sheet at a tier,
// taken n times, with the player's picks. Abilities that spend mythic power stay as their rules text.
const PATH_EFFECTS = {
  'enduring-armor': (t) => ({ bonuses: [{ stat: 'ac', type: 'armor', value: 3 + t }] }),
  'impossible-speed': () => ({ bonuses: [{ stat: 'speed', type: 'untyped', value: 30 }] }),
  'climbing-master': () => ({ bonuses: [{ stat: 'skill:Climb', type: 'racial', value: 8 }], speed: 'climb' }),
  'swimming-master': () => ({ bonuses: [{ stat: 'skill:Swim', type: 'racial', value: 8 }], speed: 'swim' }),
  'eldritch-flight': (t) => ({ bonuses: [{ stat: 'skill:Fly', type: 'untyped', value: t }], ...(t >= 6 && { fly: 60, note: ['speed', 'Fly speed 40 ft. in medium or heavy armor or with a medium or heavy load'] }) }),
  'impervious-body': (t, n) => ({ dr: { type: 'epic', value: 5 * n } }),
  'enhanced-ability': (t, n, picks) => ({ bonuses: [...new Set(picks)].filter((ab) => ABILITIES.includes(ab)).map((ab) => ({ stat: ab, type: 'untyped', value: 2 })) }),
  'armor-master': (t, n) => ({ armorMaster: Math.min(3, n) }),
  'armored-might': (t) => ({ armoredMight: Math.max(1, Math.floor(t / 2)) }),
  'pierce-the-darkness': () => ({ sense: 'darkvision 60 ft. (or 60 ft. more)' }),
  'mythic-sight': (t, n) => ({ sense: n > 1 ? 'blindsense 30 ft., true seeing' : 'blindsense 30 ft.' }),
  'tongues': () => ({ note: ['other', 'Understands and speaks any language, as tongues'] }),
  'adamantine-mind': (t) => ({ note: ['saves', `+${t} on saves against mind-affecting effects`] }),
  'immovable': (t) => ({ note: ['cmd', `+${t} to CMD against bull rush, drag, reposition and trip`] }),
  'impeccable-balance': () => ({ note: ['cmd', '+10 to CMD against trip'] }),
  'knowledgeable-guardian': (t) => ({ note: ['skills', `+${2 * t} on Knowledge checks to identify monsters`] }),
  'ever-ready': (t) => ({ note: ['attack', `+${t} on attack and damage rolls for attacks of opportunity, which it can make while flat-footed`] }),
  'precision': () => ({ note: ['attack', 'Full attack: the extra attacks from a high BAB are 5 higher (no higher than the BAB)'] }),
  'divine-countenance': () => ({ note: ['skills', '+5 on Diplomacy or Intimidate requests to helpful creatures within one step of its alignment'] }),
  'persuasive-countenance': () => ({ note: ['skills', '+5 on Diplomacy or Intimidate requests to helpful creatures'] }),
  'fearless': () => ({ immune: 'non-mythic fear' }),
  'pure-body': () => ({ immune: 'non-mythic disease and poison' }),
  'pure-senses': () => ({ immune: 'non-mythic blindness and deafness' }),
  'sleepless': () => ({ immune: 'sleep effects (needs no sleep)' }),
  'unchanging': () => ({ immune: 'non-mythic polymorph and petrification' }),
  'mythic-sustenance': () => ({ immune: 'inhaled poisons (needs no food, drink or air)' }),
  'sustained-by-faith': () => ({ note: ['other', 'Needs no food, water or sleep'] }),
  'indomitable': (t, n, picks) => ({ immune: picks.length ? picks.join(', ') : 'one condition (pick it in the build)' }),
  'beyond-morality': () => ({ beyondMorality: true, note: ['other', 'Has no alignment: class alignment rules don’t apply'] }),
  'longevity': () => ({ note: ['other', 'Can’t die of old age; no physical penalties from aging'] }),
  'arcane-endurance': () => ({ note: ['other', 'Spell durations use caster level +4'] }),
};
// Path abilities whose pick the build asks for: [what to pick, the choices].
export const PATH_PICKS = {
  'enhanced-ability': ['Ability score', ABILITIES],
  indomitable: ['Condition', ['bleed', 'blinded', 'confused', 'dazed', 'deafened', 'entangled', 'fatigued', 'frightened', 'shaken', 'sickened', 'staggered']],
};
const slugOf = (id) => String(id || '').split('/').pop();
/** The pick a path ability asks for, from its rules id, or null. */
export const pathPickFor = (id) => PATH_PICKS[slugOf(id)] || null;

/**
 * What a mythic character's always-on path abilities do to the sheet:
 * { effects: [{ name, bonuses }], dr: [{ type, value }], notes: [[target, text, name]], immune: [], senses: [],
 *   speeds: [], fly, armorMaster, armoredMight, beyondMorality, unpicked: [names] }.
 * names: rules id -> name, for where each bonus comes from.
 */
export function mythicEffects(mythic, names = {}) {
  const out = { effects: [], dr: [], notes: [], immune: [], senses: [], speeds: [], fly: 0, armorMaster: 0, armoredMight: 0, beyondMorality: false, unpicked: [], repeats: [] };
  const tier = Math.min(mythicTier(mythic), MAX_TIER);
  if (!tier || !MYTHIC_PATHS[mythic?.path]) return out;
  const ids = (mythic.abilities || []).slice(0, tier);
  const done = new Set();
  ids.forEach((id) => {
    const slug = slugOf(id);
    const fn = PATH_EFFECTS[slug];
    if (!fn || done.has(slug)) return;
    done.add(slug);
    const n = ids.filter((x) => slugOf(x) === slug).length;
    const picks = ids.map((x, i) => (slugOf(x) === slug ? mythic.picks?.[i] : null)).filter(Boolean);
    const name = names[id] || slug.replace(/-/g, ' ').replace(/^./, (ch) => ch.toUpperCase());
    if (PATH_PICKS[slug] && picks.length < n) out.unpicked.push(name);
    if (slug === 'enhanced-ability' && new Set(picks).size < picks.length) out.repeats.push(`${name} must raise a different score each time.`);
    const r = fn(tier, n, picks);
    if (r.bonuses?.length) out.effects.push({ name, bonuses: r.bonuses });
    if (r.dr) out.dr.push(r.dr);
    if (r.note) out.notes.push([r.note[0], r.note[1], name]);
    if (r.immune) out.immune.push(r.immune);
    if (r.sense) out.senses.push(r.sense);
    if (r.speed) out.speeds.push(r.speed);
    if (r.fly) out.fly = Math.max(out.fly, r.fly);
    if (r.armorMaster) out.armorMaster = r.armorMaster;
    if (r.armoredMight) out.armoredMight = r.armoredMight;
    if (r.beyondMorality) out.beyondMorality = true;
  });
  return out;
}
