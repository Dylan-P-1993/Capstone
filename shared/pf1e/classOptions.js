// Choices a class makes as it levels: a bloodline, an order, two domains, rage powers, hexes. The server reads each
// class's options from the rules library (server/src/lib/classOptions.js) and sends them as cls.optionGroups:
// [{ key, label, path, slots: [{ level, feature }], options: [{ id, name, summary, minLevel?, features, sub? }], sub? }].
// The picks are saved as choices.classOptions: { classId: { groupKey: [optionId, ...] } }, one id per slot in order.
import { covers, pickedArchetypes, replacedBy } from './archetypes.js';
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

/** The picks saved for one class: { groupKey: [ids] }. */
const picksFor = (cls, choices = {}) => choices.classOptions?.[cls?.id] || {};

/**
 * A class's choices at its level: [{ key, label, path, slots, options }], each with only the slots reached.
 * A choice an archetype takes away (a sorcerer archetype that replaces the bloodline) is left out. Sub-choices,
 * like an oracle's revelations, follow the option picked for their group.
 */
export function classChoices(cls, choices = {}) {
  if (!cls?.optionGroups) return [];
  const replaced = replacedBy(pickedArchetypes(cls, choices));
  const picks = picksFor(cls, choices);
  const out = [];
  for (const g of cls.optionGroups) {
    const slots = g.slots.filter((s) => s.level <= cls.levels && !(g.path && replaced.some((r) => covers(r, s.feature))));
    if (!slots.length) continue;
    out.push({ key: g.key, label: g.label, path: g.path, slots, options: g.limit ? limited(cls, g, picks) : g.options });
    if (!g.sub) continue;
    // The sub-choice's options are the picked option's own list, like the revelations of the mystery picked.
    const parent = g.options.find((o) => o.id === picks[g.key]?.[0]);
    const subSlots = g.sub.slots.filter((s) => s.level <= cls.levels);
    if (parent?.sub?.[g.sub.key]?.length && subSlots.length) {
      out.push({ key: g.sub.key, label: g.sub.label, path: false, slots: subSlots, options: parent.sub[g.sub.key], of: parent.name });
    }
  }
  return out;
}

/**
 * The options picked for a class, reached at its level: [{ group, option, level }]. level is the class level the pick
 * came at; a pick that needs a higher level than the class has is left out.
 */
export function pickedOptions(cls, choices = {}) {
  const picks = picksFor(cls, choices);
  return classChoices(cls, choices).flatMap((g) => (picks[g.key] || []).slice(0, g.slots.length).flatMap((id, i) => {
    const option = g.options.find((o) => o.id === id);
    if (!option || (option.minLevel || 0) > cls.levels) return [];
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
    if (left <= 0) return [];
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
    if (!cls?.optionGroups) continue;
    const open = classChoices(cls, choices);
    for (const [key, ids] of Object.entries(groups)) {
      if (!Array.isArray(ids) || ids.some((id) => id !== '' && typeof id !== 'string')) { problems.push('The class choices aren’t valid.'); continue; }
      const g = open.find((x) => x.key === key);
      if (!g) continue;
      const chosen = ids.slice(0, g.slots.length).filter(Boolean);
      if (chosen.some((id) => !g.options.some((o) => o.id === id))) problems.push(`${cls.name}: one of the ${g.label.toLowerCase()} isn’t an option for this class.`);
      if (new Set(chosen).size !== chosen.length) problems.push(`${cls.name}: each of the ${g.label.toLowerCase()} can only be picked once.`);
      ids.slice(0, g.slots.length).forEach((id, i) => {
        const o = g.options.find((x) => x.id === id);
        if (o?.minLevel && o.minLevel > Math.max(g.slots[i].level, cls.levels)) problems.push(`${cls.name}: ${o.name} needs level ${o.minLevel}.`);
      });
    }
  }
  return problems;
}
