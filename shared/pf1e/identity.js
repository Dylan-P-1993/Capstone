// A vigilante's Dual Identity: a social identity (the character's own name and alignment) and a vigilante identity
// with its own name, alignment and look. Which one they're in changes the name others see, the alignment spells and
// items go by, which talents work, and the bonuses social talents give.
import { pickedOptions } from './classOptions.js';
import { pickedArchetypes, replacedBy } from './archetypes.js';

export const IDENTITY_NAMES = { social: 'Social', vigilante: 'Vigilante', mundane: 'Mundane' };
// Social Grace works on one Int, Wis or Cha skill other than Perception and Use Magic Device.
export const GRACE_SKILLS = ['Appraise', 'Bluff', 'Craft', 'Diplomacy', 'Disguise', 'Handle Animal', 'Heal', 'Intimidate',
  'Knowledge (arcana)', 'Knowledge (dungeoneering)', 'Knowledge (engineering)', 'Knowledge (geography)', 'Knowledge (history)',
  'Knowledge (local)', 'Knowledge (nature)', 'Knowledge (nobility)', 'Knowledge (planes)', 'Knowledge (religion)',
  'Linguistics', 'Perform', 'Profession', 'Sense Motive', 'Spellcraft', 'Survival'];

const LAW = { L: 0, N: 1, C: 2 };
const GOOD = { G: 0, N: 1, E: 2 };
const axes = (a) => (a === 'N' ? [1, 1] : [LAW[a[0]], GOOD[a[1]]]);
/** Whether two alignments are no more than one step apart on each axis (LN and NG are; LN and CN aren't). */
export function closeAlignments(a, b) {
  if (!a || !b) return true;
  const [x, y] = [axes(a), axes(b)];
  return Math.abs(x[0] - y[0]) <= 1 && Math.abs(x[1] - y[1]) <= 1;
}

const slug = (id) => String(id).split('/').pop();

/**
 * The identities of a character with Dual Identity, or null without it.
 * c: { classes, choices, identity (stored: { now, vigilante: { name, alignment, look }, social: { look }, grace: [] }),
 * name, alignment }
 */
export function identityOf(c) {
  const cls = (c.classes || []).find((k) => /classes\/vigilante$/.test(k.id));
  if (!cls || replacedBy(pickedArchetypes(cls, c.choices || {})).some((r) => r.base === 'dual identity')) return null;
  const stored = c.identity || {};
  const talents = pickedOptions(cls, c.choices || {}).filter((o) => o.group.key === 'social').map((o) => slug(o.option.id));
  const has = (t) => talents.includes(t);
  const mundane = has('many-guises');
  const now = stored.now === 'vigilante' || (stored.now === 'mundane' && mundane) ? stored.now : 'social';
  const social = { name: c.name, alignment: c.alignment || null, look: stored.social?.look || '' };
  const vigilante = { name: stored.vigilante?.name || '', alignment: stored.vigilante?.alignment || c.alignment || null, look: stored.vigilante?.look || '' };
  // Changing takes 1 minute, out of sight; quick change makes it a full-round action, immediate change a move action.
  const change = has('immediate-change') ? { label: 'a move action', rounds: 0 }
    : has('quick-change') ? { label: 'a full-round action', rounds: 0, check: true }
      : { label: '1 minute, out of sight', rounds: 10 };
  // Social Grace: one skill, and another at 5th level and every 4 levels after.
  const graceSlots = has('social-grace') ? 1 + Math.floor(Math.max(0, cls.levels - 1) / 4) : 0;
  const grace = (stored.grace || []).filter((s) => GRACE_SKILLS.some((g) => s === g || s.startsWith(`${g} (`))).slice(0, graceSlots);
  const renown = has('incredible-renown') ? 8 : has('great-renown') ? 6 : has('renown') ? 4 : 0;
  const shown = now === 'vigilante' ? vigilante : now === 'social' ? social : null;
  return {
    now,
    // The name others see: the vigilante name in the vigilante identity, nobody in particular in a mundane one.
    name: now === 'mundane' ? 'A stranger' : (shown.name || (now === 'vigilante' ? 'The Vigilante' : social.name)),
    alignment: now === 'mundane' ? 'N' : shown.alignment,
    social, vigilante, mundane, change, grace, graceSlots, renown,
    level: cls.levels,
    talents,
    farApart: !closeAlignments(social.alignment, vigilante.alignment),
  };
}

/**
 * What the identity they're in does on the sheet: skill bonuses ({ skill: bonus }), notes ([target, text, source])
 * and warnings.
 */
export function identityEffects(id, { race = 'member of your race' } = {}) {
  if (!id) return { skills: {}, notes: [], warnings: [] };
  const skills = {};
  const notes = [];
  const warnings = [];
  if (id.now === 'social') for (const s of id.grace) skills[s] = (skills[s] || 0) + 4;
  if (id.now === 'mundane') {
    notes.push(['skills', `Many Guises: +20 Disguise to pass as an ordinary ${race.toLowerCase()}`, 'Mundane identity']);
    notes.push(['other', 'Mundane identity: neither identity’s talents work, your alignment counts as neutral, and spells looking for either identity fail', 'Dual Identity']);
  } else {
    notes.push(['skills', `Seamless Guise: +20 Disguise to pass as ${id.name}`, 'Seamless Guise']);
  }
  if (id.renown && id.now === 'vigilante') notes.push(['skills', `Renown: +${id.renown} Intimidate while near a community where you have renown`, 'Renown']);
  if (id.renown && id.now === 'social') notes.push(['other', 'Renown: people in a community where you have renown start one attitude friendlier (if they’d be indifferent or better)', 'Renown']);
  if (id.now === 'social') notes.push(['other', 'Vigilante talents: using one now risks giving you away (Disguise against onlookers’ Perception, without the +20)', 'Social identity']);
  if (id.farApart) warnings.push(`The vigilante identity’s alignment (${id.vigilante.alignment}) is more than one step from the social identity’s (${id.social.alignment}) on an axis.`);
  if (id.graceSlots > id.grace.length) {
    const n = id.graceSlots - id.grace.length;
    const what = n === 1 ? (id.grace.length ? 'another skill' : 'a skill') : `${n}${id.grace.length ? ' more' : ''} skills`;
    warnings.push(`Social Grace: choose ${what} in the identity panel.`);
  }
  return { skills, notes, warnings };
}
