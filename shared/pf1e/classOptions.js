// Choices a class makes as it levels: a bloodline, an order, two domains, rage powers, hexes. The server reads each
// class's options from the rules library (server/src/lib/classOptions.js) and sends them as cls.optionGroups:
// [{ key, label, path, slots: [{ level, feature }], options: [{ id, name, summary, minLevel?, features, sub? }], sub? }].
// The picks are saved as choices.classOptions: { classId: { groupKey: [optionId, ...] } }, one id per slot in order.
import { covers, pickedArchetypes, replacedBy } from './archetypes.js';
import { raiseGroups } from './prestigeCasting.js';
import { aOrAn } from './words.js';

const nameKey = (n) => String(n).toLowerCase().replace(/[’']/g, '').replace(/\s*\([^)]*\)/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();

/**
 * A group's options when some are tied to another pick, like a shaman's spirit hexes: an option one of the listing
 * options names (in their field, like hexes) is only offered if a picked one names it. With only, nothing else is offered.
 */
function limited(cls, g, picks) {
  const parents = cls.optionGroups.filter((x) => g.limit.groups.includes(x.key));
  const listed = new Set(parents.flatMap((x) => x.options.flatMap((o) => o[g.limit.field] || [])).map(nameKey));
  const picked = new Set(g.limit.groups.flatMap((k) => picks[k] || []));
  const mine = new Set(parents.flatMap((x) => x.options.filter((o) => picked.has(o.id)).flatMap((o) => o[g.limit.field] || [])).map(nameKey));
  return g.options.filter((o) => (listed.has(nameKey(o.name)) ? mine.has(nameKey(o.name)) : !g.limit.only));
}

// Feats that give one more pick of a class's choice each time they're taken: feat -> [[class, group, limits?], ...].
// A feat goes to the first class the character has that offers the choice. limits: needs (a class level first),
// cap(cls) (the highest level an option picked with it can need) and why (said when a pick goes past the cap).
export const FEAT_PICKS = {
  'extra-hex': [['witch', 'hex'], ['shaman', 'hex']],
  'extra-rage-power': [['barbarian', 'ragePower'], ['barbarian-unchained', 'ragePower'], ['skald', 'ragePower']],
  'extra-rogue-talent': [['rogue', 'talent'], ['rogue-unchained', 'talent'], ['shadowdancer', 'talent']],
  'extra-unchained-rogue-talent': [['rogue-unchained', 'talent']],
  'extra-ninja-trick': [['ninja', 'trick']],
  'extra-discovery': [['alchemist', 'discovery']],
  'extra-revelation': [['oracle', 'revelation']],
  'extra-arcana': [['magus', 'arcana']],
  'extra-mercy': [['paladin', 'mercy']],
  'extra-investigator-talent': [['investigator', 'talent']],
  'extra-slayer-talent': [['slayer', 'talent']],
  'extra-arcanist-exploit': [['arcanist', 'exploit']],
  'extra-amplification': [['psychic', 'amplification', { cap: () => 10, why: 'can’t be a major amplification' }]],
  'extra-focus-power': [['occultist', 'focusPower']],
  // An infusion or a utility wild talent, so it gets its own list of both.
  // A wild talent's level is half the kineticist level it needs: this one must be 2 levels below the best she can use.
  'extra-wild-talent': [['kineticist', 'wildTalent', { needs: 6, cap: (cls) => 2 * (Math.floor(cls.levels / 2) - 2), why: 'must be at least 2 levels lower than the best wild talent you can use' }]],
};
// Picks a feat gives that can come from more than one of the class's lists.
const MIXED = { wildTalent: { label: 'Extra wild talents', from: ['infusion', 'utility'] } };

const slugOf = (id) => String(id || '').split('/').pop();
const featName = (slug) => slug.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

/** Whether a class offers a choice at its level, counting an oracle's revelations under its mystery. */
function offers(cls, key) {
  if (MIXED[key]) return MIXED[key].from.some((k) => offers(cls, k));
  return (cls.optionGroups || []).some((g) => (g.key === key ? g.slots : g.sub?.key === key ? g.sub.slots : []).some((s) => s.level <= cls.levels));
}

/**
 * The classes with the picks their feats add: each gets extraPicks { groupKey: [{ feat, cap?, why? }, ...] }. feats are ids or
 * { id }, like a build's feats.
 */
export function withFeatPicks(classes = [], feats = []) {
  const extra = new Map();
  for (const f of feats) {
    const slug = slugOf(typeof f === 'string' ? f : f?.id);
    if (!String(typeof f === 'string' ? f : f?.id).includes('feats/') || !FEAT_PICKS[slug]) continue;
    for (const [name, key, rule = {}] of FEAT_PICKS[slug]) {
      const cls = classes.find((k) => slugOf(k?.id) === name && offers(k, key) && k.levels >= (rule.needs || 0));
      if (!cls) continue;
      const mine = extra.get(cls.id) || {};
      const pick = { feat: featName(slug), ...(rule.cap && { cap: rule.cap(cls), why: rule.why }) };
      mine[key] = [...(mine[key] || []), pick];
      extra.set(cls.id, mine);
      break;
    }
  }
  // A prestige class's spellcasting choice is between the character's other classes.
  const others = classes.filter((k) => k?.id).map((k) => ({ id: k.id, name: k.name }));
  return classes.map((k) => (k ? { ...k, others, ...(extra.has(k.id) && { extraPicks: extra.get(k.id) }) } : k));
}

/** One slot per feat, after the class's own: { level, feat, cap?, why? }, at the level the choice first came. */
const featSlots = (cls, key, slots) => (cls.extraPicks?.[key] || []).map((p) => ({ level: slots[0]?.level || 1, ...p }));

/** Whether an option can go in a slot: a feat's slot can cap how high a level the option needs. */
export const fitsSlot = (option, slot) => slot?.cap == null || (option?.minLevel || 0) <= slot.cap;

// Archetypes that change when a class's choices come: archetype id ending -> { groupKey: slots }. No slots takes the choice
// away; a slot's shift moves the levels of the abilities its pick gives. A group marked with an archetype only comes with it.
const ARCHETYPE_SLOTS = {
  // Its wandering spirit comes at 2nd level (greater at 10th, true at 18th) and a second at 6th (greater at 14th, true at
  // 20th), in place of the wandering hex.
  // Its domain works as a cleric's 2 levels lower.
  'divine-hunter': { domain: [{ level: 3, shift: 2 }] },
  'sacred-servant': { domain: [{ level: 4, shift: 3 }] },
  // A theologian has one domain, and a sin specialist's prohibited schools come with the school.
  theologian: { domain: [{ level: 1 }] },
  'thassilonian-specialist': { opposition: [] },
  'unsworn-shaman': { wanderingSpirit: [{ level: 2, shift: -2 }, { level: 6, shift: 2 }], wanderingHex: [] },
};

/** The picks saved for one class: { groupKey: [ids] }. */
const picksFor = (cls, choices = {}) => choices.classOptions?.[cls?.id] || {};

/**
 * A class's choices at its level: [{ key, label, path, slots, options }], each with only the slots reached.
 * A choice an archetype takes away (a sorcerer archetype that replaces the bloodline) is left out. Sub-choices,
 * like an oracle's revelations, follow the option picked for their group.
 */
export function classChoices(cls, choices = {}) {
  if (!cls) return [];
  if (!cls.optionGroups) return raiseGroups(cls);
  const archetypes = pickedArchetypes(cls, choices);
  const replaced = replacedBy(archetypes);
  const mine = archetypes.map((a) => slugOf(a.id));
  const picks = picksFor(cls, choices);
  const out = [];
  for (const g of cls.optionGroups) {
    if (g.archetype && !mine.includes(g.archetype)) continue;
    const moved = mine.map((a) => ARCHETYPE_SLOTS[a]?.[g.key]).find(Boolean);
    const slots = moved ? moved.map((s) => ({ ...s, feature: g.slots[0]?.feature })).filter((s) => s.level <= cls.levels)
      : g.slots.filter((s) => s.level <= cls.levels && !(g.path && replaced.some((r) => covers(r, s.feature))));
    if (!slots.length) continue;
    const options = g.limit ? limited(cls, g, picks) : g.options;
    // A choice only some picks open, like a specialist's opposition schools, stays out of the way until then.
    if (g.hide && !options.length) continue;
    out.push({ key: g.key, label: g.label, path: g.path, ...(g.ask && { ask: g.ask }), slots: [...slots, ...(g.path ? [] : featSlots(cls, g.key, slots))], options });
    if (!g.sub) continue;
    // The sub-choice's options are the picked option's own list, like the revelations of the mystery picked.
    const parent = g.options.find((o) => o.id === picks[g.key]?.[0]);
    const subSlots = g.sub.slots.filter((s) => s.level <= cls.levels);
    if (parent?.sub?.[g.sub.key]?.length && subSlots.length) {
      out.push({ key: g.sub.key, label: g.sub.label, path: false, slots: [...subSlots, ...featSlots(cls, g.sub.key, subSlots)], options: parent.sub[g.sub.key], of: parent.name });
    }
  }
  // A feat's pick from more than one list, like Extra Wild Talent's infusion or utility talent.
  for (const [key, mix] of Object.entries(MIXED)) {
    const lists = out.filter((g) => mix.from.includes(g.key));
    const slots = featSlots(cls, key, lists[0]?.slots || []);
    if (lists.length && slots.length) out.push({ key, label: mix.label, path: false, slots, options: lists.flatMap((g) => g.options), mixed: true });
  }
  return [...out, ...raiseGroups(cls)];
}

/**
 * The options picked for a class, reached at its level: [{ group, option, level }]. level is the class level the pick
 * came at; a pick that needs a higher level than the class has is left out.
 */
export function pickedOptions(cls, choices = {}) {
  const picks = picksFor(cls, choices);
  return classChoices(cls, choices).flatMap((g) => (picks[g.key] || []).slice(0, g.slots.length).flatMap((id, i) => {
    const found = g.options.find((o) => o.id === id);
    if (!found || (found.minLevel || 0) > cls.levels || !fitsSlot(found, g.slots[i])) return [];
    // A slot an archetype moved moves the levels of what its pick gives too.
    const shift = g.slots[i].shift || 0;
    const option = shift ? { ...found, features: found.features.map((x) => ({ ...x, level: Math.min(20, (x.level || 1) + shift) })) } : found;
    return [{ group: g, option, level: g.slots[i].level }];
  }));
}

/**
 * The features the picked options give at the class's level, the same shape as archetype features:
 * [{ name, level, fx, from }]. A talent's one feature comes at the level it was picked; an order's or bloodline's
 * features come at their own levels.
 */
export function optionFeatures(cls, choices = {}) {
  return pickedOptions(cls, choices).flatMap(({ group, option, level }) => (group.path
    ? option.features.filter((f) => (f.level || 1) <= cls.levels).map((f) => ({ ...f, from: option.name }))
    : option.features.map((f) => ({ ...f, level, from: group.label }))));
}

/** One of a kind of choice: "Hexes" -> "hex", "Mercies" -> "mercy", "Rogue talents" -> "rogue talent". */
const one = (label) => label.toLowerCase().replace(/ies$/, 'y').replace(/(sh|ch|x)es$/, '$1').replace(/s$/, '');

/** The picks a class still needs: one line per choice with empty slots, like "Sorcerer: choose a bloodline." */
export function missingChoices(cls, choices = {}) {
  const picks = picksFor(cls, choices);
  return classChoices(cls, choices).flatMap((g) => {
    const made = (picks[g.key] || []).slice(0, g.slots.length).filter(Boolean).length;
    const left = g.slots.length - made;
    if (left <= 0 || g.optional || (g.follows && made > 0)) return [];
    if (g.ask) return [`${cls.name}: choose ${g.ask}.`];
    const what = g.path ? `${aOrAn(g.label)} ${g.label.toLowerCase()}` : `${left} more ${left === 1 ? one(g.label) : g.label.toLowerCase()}`;
    return [`${cls.name}: choose ${g.slots.length === 2 && made === 0 && g.path ? `2 ${g.label.toLowerCase()}` : what}.`];
  });
}

/**
 * Problems with the class choices: picks that aren't options of the class, the same option twice, and options picked
 * before the level they need. Classes the server sent no options for are skipped, so the browser can check builds
 * before they load.
 */
export function classOptionProblems(classes, choices = {}) {
  const all = choices.classOptions;
  if (all == null) return [];
  if (typeof all !== 'object' || Array.isArray(all)) return ['The class choices aren’t valid.'];
  const problems = [];
  for (const [classId, groups] of Object.entries(all)) {
    const cls = classes.find((c) => c.id === classId);
    if (!groups || typeof groups !== 'object' || Array.isArray(groups)) { problems.push('The class choices aren’t valid.'); continue; }
    // Picks for a class that was taken off are left behind and ignored, like archetypes.
    if (!cls) continue;
    const open = classChoices(cls, choices);
    for (const [key, ids] of Object.entries(groups)) {
      if (!Array.isArray(ids) || ids.some((id) => id !== '' && typeof id !== 'string')) { problems.push('The class choices aren’t valid.'); continue; }
      const g = open.find((x) => x.key === key);
      if (!g) continue;
      const chosen = ids.slice(0, g.slots.length).filter(Boolean);
      if (chosen.some((id) => !g.options.some((o) => o.id === id))) problems.push(`${cls.name}: one of the ${g.label.toLowerCase()} isn’t an option for this class.`);
      if (!g.repeat && new Set(chosen).size !== chosen.length) problems.push(`${cls.name}: each of the ${g.label.toLowerCase()} can only be picked once.`);
      ids.slice(0, g.slots.length).forEach((id, i) => {
        const o = g.options.find((x) => x.id === id);
        if (o?.minLevel && o.minLevel > Math.max(g.slots[i].level, cls.levels)) problems.push(`${cls.name}: ${o.name} needs level ${o.minLevel}.`);
        else if (o && !fitsSlot(o, g.slots[i])) problems.push(`${cls.name}: ${o.name} can’t be picked with ${g.slots[i].feat}, which ${g.slots[i].why}.`);
      });
    }
  }
  return problems;
}
