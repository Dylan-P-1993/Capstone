// How each class casts spells, what casting a spell does to a character, and how magic bonuses add up.
// No database here, so the server and the browser both use it.
import { parseDice, roll } from './dice.js';

// The unchained summoner casts like the summoner, but from its own list.
const SAME_AS = { 'summoner-unchained': 'summoner' };
const slug = (id) => { const s = String(id ?? '').split('/').pop(); return SAME_AS[s] || s; };

// Casters whose library entry leaves out their casting ability.
export const SPELL_STATS = { 'pf1e:pu:classes/summoner-unchained': 'cha' };

// These classes cast any spell they know from an open slot. Every other caster prepares spells each day.
const SPONTANEOUS = new Set([
  'sorcerer', 'bard', 'oracle', 'inquisitor', 'summoner', 'skald', 'hunter', 'bloodrager',
  // The arcanist prepares spells but casts them from slots, so the sheet tracks slots like a sorcerer's.
  'arcanist', 'psychic', 'mesmerist', 'occultist', 'spiritualist', 'medium',
]);
export const castsSpontaneously = (classId) => SPONTANEOUS.has(slug(classId));

/** The spell list a class casts from, like 'wizard'. It's the last part of the class's id. */
export const spellListOf = (classId) => String(classId ?? '').split('/').pop();

// These classes start casting at 4th level, with a caster level 3 lower than their class level. (A bloodrager starts at
// 4th too, but its caster level is its class level.)
const LATE_CASTERS = new Set(['paladin', 'ranger', 'antipaladin']);
// Classes with a key ability in the library that don't cast spells (the kineticist uses Con for burn).
const NOT_CASTERS = new Set(['kineticist']);
export const castsSpells = (c) => Boolean(c.spellStat) && !NOT_CASTERS.has(slug(c.id));

export const casterLevelOf = (classId, levels) => (LATE_CASTERS.has(slug(classId)) ? Math.max(1, levels - 3) : levels);

// Most classes without a stored table have one in their rules page (see spellTable.js).
// These two don't, so they use the same table as an older class.
export const BORROWED_TABLES = {
  'pf1e:apg:rules/core-classes/paladin/antipaladin': 'pf1e:crb:classes/paladin',
  'pf1e:acg:classes/skald': 'pf1e:crb:classes/bard',
  'pf1e:acg:classes/hunter': 'pf1e:apg:classes/inquisitor',
  'pf1e:acg:classes/warpriest': 'pf1e:apg:classes/inquisitor',
  'pf1e:acg:classes/investigator': 'pf1e:apg:classes/alchemist',
  'pf1e:acg:classes/shaman': 'pf1e:apg:classes/witch',
  'pf1e:acg:classes/bloodrager': 'pf1e:crb:classes/paladin',
};

// A round is 6 seconds, so a minute is 10 rounds and an hour is 600.
const ROUNDS_PER = { round: 1, minute: 10, hour: 600 };

/** How many rounds a duration like "3 minutes" lasts, or null if it isn't counted in rounds. */
export function roundsIn(duration) {
  const m = /^(\d+) (round|minute|hour)s?$/.exec(String(duration ?? '').trim());
  return m ? Number(m[1]) * ROUNDS_PER[m[2]] : null;
}

const B = (stat, type, value) => ({ stat, type, value });
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const rounds = (cl) => plural(cl, 'round');
const minutes = (cl) => plural(cl, 'minute');
const tenMinutes = (cl) => plural(cl * 10, 'minute');
const hours = (cl) => plural(cl, 'hour');
const ABILITY_BUFFS = { 'bulls-strength': 'str', 'cats-grace': 'dex', 'bears-endurance': 'con', 'foxs-cunning': 'int', 'owls-wisdom': 'wis', 'eagles-splendor': 'cha' };

/**
 * What casting a spell does, for the spells the sheet can apply by itself.
 * heal: dice + 1 per caster level, up to cap. temp: temporary HP the same way.
 * bonuses: numbers added to the sheet until the effect ends. note: what to remember that isn't a number.
 * self: personal spells, which can only be cast on yourself. sizeStep: grows (1) or shrinks (−1) the target a size.
 */
export const SPELL_EFFECTS = {
  'cure-light-wounds': { heal: { dice: '1d8', cap: 5 } },
  'cure-moderate-wounds': { heal: { dice: '2d8', cap: 10 } },
  'cure-serious-wounds': { heal: { dice: '3d8', cap: 15 } },
  'cure-critical-wounds': { heal: { dice: '4d8', cap: 20 } },
  'breath-of-life': { heal: { dice: '5d8', cap: 25 } },
  heal: { heal: { perLevel: 10, cap: 150 } },
  virtue: { temp: { flat: 1 }, duration: () => '1 minute' },
  'false-life': { self: true, temp: { dice: '1d10', cap: 10 }, duration: hours },
  aid: { temp: { dice: '1d8', cap: 10 }, bonuses: () => [B('attack', 'morale', 1)], note: '+1 on saves against fear', duration: minutes },
  'mage-armor': { bonuses: () => [B('ac', 'armor', 4)], duration: hours },
  shield: { self: true, bonuses: () => [B('ac', 'shield', 4)], note: 'Blocks magic missile', duration: minutes },
  'shield-of-faith': { bonuses: (cl) => [B('ac', 'deflection', 2 + Math.min(3, Math.floor(cl / 6)))], duration: minutes },
  // A size up or down; the size's own changes to AC, attacks, CMB and weapon damage come with it.
  'enlarge-person': { sizeStep: 1, bonuses: () => [B('str', 'size', 2), B('dex', 'size', -2)], note: 'humanoids only; Large: 10-ft. reach', duration: minutes },
  'reduce-person': { sizeStep: -1, bonuses: () => [B('dex', 'size', 2), B('str', 'size', -2)], note: 'humanoids only', duration: minutes },
  barkskin: { bonuses: (cl) => [B('ac', 'natural', Math.min(5, 2 + Math.max(0, Math.floor((cl - 3) / 3))))], duration: tenMinutes },
  ...Object.fromEntries(Object.entries(ABILITY_BUFFS).map(([key, ab]) =>
    [key, { bonuses: () => [B(ab, 'enhancement', 4)], duration: minutes }])),
  bless: { bonuses: () => [B('attack', 'morale', 1)], note: '+1 on saves against fear', duration: minutes },
  heroism: { bonuses: () => [B('attack', 'morale', 2), B('saves', 'morale', 2), B('skills', 'morale', 2)], duration: tenMinutes },
  'good-hope': {
    bonuses: () => [B('attack', 'morale', 2), B('damage', 'morale', 2), B('saves', 'morale', 2), B('skills', 'morale', 2)],
    duration: minutes,
  },
  prayer: { bonuses: () => [B('attack', 'luck', 1), B('damage', 'luck', 1), B('saves', 'luck', 1), B('skills', 'luck', 1)], duration: rounds },
  'divine-favor': {
    self: true,
    bonuses: (cl) => {
      const n = Math.max(1, Math.min(3, Math.floor(cl / 3)));
      return [B('attack', 'luck', n), B('damage', 'luck', n)];
    },
    duration: () => '1 minute',
  },
  haste: {
    bonuses: () => [B('attack', 'untyped', 1), B('ac', 'dodge', 1), B('reflex', 'dodge', 1), B('speed', 'enhancement', 30), B('extra-attack', 'haste', 1)],
    note: 'One extra attack at your full bonus when you make a full attack',
    duration: rounds,
  },
  rage: {
    bonuses: () => [B('str', 'morale', 2), B('con', 'morale', 2), B('will', 'morale', 1), B('ac', 'untyped', -2)],
    note: 'Can’t use skills that need patience or concentration',
    duration: rounds,
  },
  resistance: { bonuses: () => [B('saves', 'resistance', 1)], duration: () => '1 minute' },
  longstrider: { self: true, bonuses: () => [B('speed', 'enhancement', 10)], duration: hours },
  'expeditious-retreat': { self: true, bonuses: () => [B('speed', 'enhancement', 30)], duration: minutes },
  'remove-fear': { note: '+4 on saves against fear; ends fear effects', duration: () => '10 minutes' },
  'delay-poison': { note: 'Poison can’t harm you while this lasts', duration: hours },
  stoneskin: { note: (cl) => `DR 10/adamantine until it stops ${Math.min(150, cl * 10)} damage`, duration: tenMinutes },
  'see-invisibility': { self: true, note: 'You see invisible creatures and objects', duration: tenMinutes },
  guidance: { note: '+1 on your next attack roll, saving throw or skill check', duration: () => '1 minute' },
  // Mass versions do the same to more people.
  ...Object.fromEntries(Object.entries(ABILITY_BUFFS).map(([key, ab]) =>
    [`${key}/mass`, { bonuses: () => [B(ab, 'enhancement', 4)], duration: minutes }])),
  'heroism/greater': {
    temp: { cap: 20 }, bonuses: () => [B('attack', 'morale', 4), B('saves', 'morale', 4), B('skills', 'morale', 4)],
    note: 'Immune to fear', duration: minutes,
  },
  'righteous-might': {
    self: true, sizeStep: 1,
    bonuses: () => [B('str', 'size', 4), B('con', 'size', 4), B('dex', 'size', -2), B('ac', 'natural', 2)],
    note: (cl) => `DR ${cl >= 15 ? 10 : 5}/evil (if you channel positive energy) or good (negative)`, duration: rounds,
  },
  'magic-weapon': { bonuses: () => [B('attack', 'enhancement', 1), B('damage', 'enhancement', 1)], note: 'On one weapon', duration: minutes },
  'magic-weapon/greater': {
    bonuses: (cl) => { const n = Math.max(1, Math.min(5, Math.floor(cl / 4))); return [B('attack', 'enhancement', n), B('damage', 'enhancement', n)]; },
    note: 'On one weapon', duration: hours,
  },
  'magic-fang': { bonuses: () => [B('attack', 'enhancement', 1), B('damage', 'enhancement', 1)], note: 'On one natural attack or unarmed strike', duration: minutes },
  'magic-fang/greater': {
    bonuses: (cl) => { const n = Math.max(1, Math.min(5, Math.floor(cl / 4))); return [B('attack', 'enhancement', n), B('damage', 'enhancement', n)]; },
    note: 'On one natural attack or unarmed strike', duration: hours,
  },
  'magic-vestment': { note: (cl) => `Armor or shield gets +${Math.max(1, Math.min(5, Math.floor(cl / 4)))} enhancement`, duration: hours },
  ...Object.fromEntries(['evil', 'good', 'chaos', 'law'].map((a) => [`protection-from-${a}`, {
    note: `+2 deflection AC and +2 resistance on saves against ${a === 'chaos' ? 'chaotic' : a === 'law' ? 'lawful' : a} creatures; blocks possession and mental control`,
    duration: minutes,
  }])),
  'resist-energy': { note: (cl) => `Resist ${cl >= 11 ? 30 : cl >= 7 ? 20 : 10} against one energy type`, duration: tenMinutes },
  'protection-from-energy': { note: (cl) => `Absorbs ${Math.min(120, cl * 12)} damage of one energy type`, duration: tenMinutes },
  'entropic-shield': { self: true, note: '20% miss chance against ranged attacks', duration: minutes },
  blur: { note: '20% miss chance against attacks', duration: minutes },
  displacement: { note: '50% miss chance against attacks', duration: rounds },
  invisibility: { note: 'Invisible until you attack: +20 Stealth while moving, +40 standing still', duration: minutes },
  'invisibility/greater': { note: 'Invisible, even while attacking', duration: rounds },
  'mirror-image': { self: true, note: (cl) => `1d4+${Math.floor(cl / 3)} images (most 8) take hits meant for you`, duration: minutes },
  fly: { bonuses: (cl) => [B('skill:Fly', 'untyped', Math.floor(cl / 2))], note: 'Fly speed 60 ft. (good)', duration: minutes },
  'spider-climb': { bonuses: () => [B('skill:Climb', 'racial', 8)], note: 'Climb speed 20 ft. on walls and ceilings', duration: tenMinutes },
  'freedom-of-movement': { note: 'Move and attack normally under paralysis, grapple or water', duration: tenMinutes },
  'death-ward': { note: 'Immune to death effects and negative energy; no negative levels', duration: minutes },
  sanctuary: { note: 'Foes must make a Will save to attack you until you attack', duration: rounds },
  'true-strike': { self: true, note: '+20 on your next attack roll, with no concealment miss chance', duration: () => '1 round' },
  'bless-weapon': { note: 'One weapon gets past evil DR, and its critical threats on evil creatures always confirm', duration: minutes },
};

/** What a spell does, from its rules library id, or null if the sheet can't apply it. */
// Greater and mass versions sit under the spell, like "bulls-strength/mass"; a mythic version isn't one the sheet knows.
export const effectOfSpell = (spellId) => {
  const parts = String(spellId ?? '').split('/');
  if (parts.at(-1) === 'mythic') return null;
  return SPELL_EFFECTS[parts.slice(-2).join('/')] || (parts.length > 2 && /^(mass|greater|lesser)$/.test(parts.at(-1)) ? null : SPELL_EFFECTS[slug(spellId)]) || null;
};

/** Dice plus 1 per caster level up to a cap, rolled. Returns { amount, text }. */
function rollAmount({ dice, cap = 0, perLevel = 1, flat }, cl, random) {
  if (flat) return { amount: flat, text: String(flat) };
  const bonus = Math.min(cap, cl * perLevel);
  if (!dice) return { amount: bonus, text: String(bonus) };
  const r = roll({ ...parseDice(dice), modifier: bonus }, random);
  return { amount: r.total, text: `${dice} (${r.rolls.join(' + ')})${bonus ? ` + ${bonus}` : ''}` };
}

/**
 * Works out a spell's effect at a caster level: healing and temporary HP are rolled now.
 * Returns { heal, temp, lasting } where lasting is the effect to put on the character, or null.
 */
export function resolveEffect(effect, cl, random) {
  const out = { heal: null, temp: null, lasting: null };
  if (effect.heal) out.heal = rollAmount(effect.heal, cl, random);
  if (effect.temp) out.temp = rollAmount(effect.temp, cl, random);
  const bonuses = effect.bonuses ? effect.bonuses(cl) : [];
  const note = typeof effect.note === 'function' ? effect.note(cl) : effect.note || null;
  if (bonuses.length || note || out.temp) {
    out.lasting = { bonuses, note, duration: effect.duration ? effect.duration(cl) : null, ...(effect.sizeStep && { sizeStep: effect.sizeStep }) };
  }
  return out;
}

// Bonuses of the same type don't add up: only the biggest counts. Dodge and untyped bonuses, and all penalties, do add up.
const STACKS = new Set(['dodge', 'untyped', 'circumstance']);

/**
 * Adds up the bonuses of every active effect. Returns a function: total(stat) is everything for that stat,
 * and total(stat, types) only counts those bonus types (types starting with ! are left out instead).
 * total.parts(stat, types) lists what made that total: [[name, value]], with only the biggest of a type that doesn't stack.
 */
export function sumEffects(effects = []) {
  const byStat = {};
  const from = {};
  for (const e of effects) {
    for (const b of e.bonuses || []) {
      const types = (byStat[b.stat] ||= {});
      const names = (from[b.stat] ||= {});
      const type = b.value < 0 ? 'penalty' : b.type;
      const label = [e.name || 'Effect', b.value >= 0 && type && type !== 'untyped' ? `(${type})` : ''].filter(Boolean).join(' ');
      if (STACKS.has(type) || type === 'penalty') {
        types[type] = (types[type] || 0) + b.value;
        (names[type] ||= []).push([label, b.value]);
      } else if (!(type in types) || b.value > types[type]) {
        types[type] = Math.max(types[type] || 0, b.value);
        names[type] = [[label, b.value]];
      }
    }
  }
  const counts = (type, only) => {
    if (!only?.length) return true;
    const leaveOut = only.filter((t) => t.startsWith('!')).map((t) => t.slice(1));
    const keep = only.filter((t) => !t.startsWith('!'));
    return !(leaveOut.includes(type) || (keep.length && !keep.includes(type)));
  };
  const total = (stat, only) => Object.entries(byStat[stat] || {}).reduce((s, [type, n]) => (counts(type, only) ? s + n : s), 0);
  total.parts = (stat, only) => Object.entries(from[stat] || {}).filter(([type]) => counts(type, only)).flatMap(([, list]) => list).filter(([, n]) => n);
  return total;
}

/** Bonuses written out, like "+4 armor AC, +1 attack". */
export function describeBonuses(bonuses = []) {
  const names = { ac: 'AC', attack: 'attack', damage: 'damage', saves: 'saves', skills: 'skills', speed: 'ft. speed', fortitude: 'Fort', reflex: 'Ref', will: 'Will',
    'attack:melee': 'melee attack', 'damage:melee': 'melee damage', 'attack:ranged': 'ranged attack', 'damage:ranged': 'ranged damage' };
  // Power Attack and Deadly Aim say what they do in their own note.
  return bonuses.filter((b) => !['power-attack', 'deadly-aim'].includes(b.stat)).map((b) => {
    if (b.stat === 'dr') return `DR ${b.value}/${b.type}`;
    if (b.stat === 'dr+') return `+${b.value} DR/—`;
    if (b.stat === 'extra-attack') return `+${b.value} attack on a full attack`;
    if (b.stat === 'flurry-attack') return `+${b.value} attack on a flurry`;
    if (b.stat.startsWith('resist:')) return `${b.stat.slice(7)} resistance ${b.value}`;
    const sign = b.value >= 0 ? '+' : '−';
    const what = names[b.stat] || (b.stat.startsWith('skill:') ? b.stat.slice(6) : b.stat.toUpperCase());
    const type = b.type === 'untyped' ? '' : `${b.type} `;
    return `${sign}${Math.abs(b.value)} ${type}${what}`;
  }).join(', ');
}
