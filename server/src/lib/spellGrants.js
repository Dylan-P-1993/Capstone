// The spells a character is given or can add besides the ones on the class's list: a bloodline's, a domain's, a
// patron's, a curse's, an archetype's, a feat's. The rules are written in shared/pf1e/archetypeSpells.js and
// optionSpells.js, and each option's bonus spells are in data/pf1e-option-spells.json.
import { pickedOptions } from '../../../shared/pf1e/classOptions.js';
import { readSpellList, spellRules, withArchetypeCasting } from '../../../shared/pf1e/archetypeSpells.js';
import { ANY_LIST, CURE, CURSE_SPELLS, ELEMENT_CURSE, FEAT_SPELLS, INFLICT, NATURE_ALLIES, OPTION_SPELLS, SIN_SCHOOLS, TRAIT_SPELLS } from '../../../shared/pf1e/optionSpells.js';
import { prestigeRaises } from '../../../shared/pf1e/prestigeCasting.js';
import { grantLevel } from '../../../shared/pf1e/bonusSpells.js';
import { castsSpells, castsSpontaneously, effectOfSpell, spellListOf } from '../../../shared/pf1e/magic.js';
import { nameSlug, OPTION_DATA, optionSpells, slug, writtenSpells as written } from './optionSpellData.js';
import { saveAgainst, spellIndex, spellKey } from './spiritMagic.js';

const ELEMENTS = ['air', 'earth', 'fire', 'water', 'metal', 'wood', 'void', 'aether'];
// The element each elemental school opposes. Void and aether pick theirs.
const OPPOSED = { air: 'earth', earth: 'air', fire: 'water', water: 'fire', metal: 'fire', wood: 'metal' };
// Groups whose picks give bonus spells known, for the class they belong to.
const KNOWN_GROUPS = { bloodline: ['sorcerer', 'bloodrager'], mystery: ['oracle'], patron: ['witch'], patronTheme: ['witch'], discipline: ['psychic'] };
const DOMAIN_GROUPS = { domain: ['cleric'], natureBond: ['druid'] };
// Which archetype rule covers an option group another class lends.
const GIVEN_AS = { bloodline: 'bloodline', domain: 'domain', natureDomain: 'natureDomain', patron: 'patron', curse: 'curse', spirit: 'spirit' };

/** Which of a library spell's levels a pick takes, for the lists it's picked from. */
function levelOn(spell, lists) {
  const on = Object.entries(spell.levels).filter(([list]) => lists.includes('any') || lists.includes(list)).map(([, n]) => n);
  return on.length ? Math.min(...on) : null;
}

/** Whether a library spell fits a pick from another list, and the spell level it goes in at: a number or null. */
export function borrowLevel(rule, spell) {
  const { own } = rule;
  if (own) return own.get(spell.id) ?? null;
  let level = levelOn(spell, rule.lists.filter((l) => l !== 'own'));
  const named = rule.orKeys?.has(spell.key);
  if (rule.word && !new RegExp(`\\b${rule.word}\\b`, 'i').test(spell.name)) return null;
  const ofKind = (!rule.schools && !rule.subs && !rule.desc && !rule.orDesc)
    || rule.schools?.includes(spell.school) || rule.subs?.some((s) => spell.subschool.includes(s))
    || rule.desc?.some((d) => spell.descriptors.includes(d)) || rule.orDesc?.some((d) => spell.descriptors.includes(d));
  if (level === null || !(ofKind || named)) return null;
  // A list that only lends some of its spells, like a cleric's good ones.
  for (const [list, d] of Object.entries(rule.must || {})) {
    const others = rule.lists.filter((l) => l !== list);
    if (levelOn(spell, others) === null && !spell.descriptors.includes(d)) return null;
  }
  if (rule.levels && !rule.levels.includes(level)) return null;
  if (level === 0 && !rule.zero && !rule.levels && rule.key !== 'any') return null;
  level += rule.up || 0;
  return level <= 9 ? level : null;
}

/**
 * Everything each casting class is given: { classId: { spells, extra, borrow, swaps, slots } }.
 * spells: [{ level, spellId, name, summary, save, effect, from, note?, slot? }], extra: spells added to the class's list,
 * borrow: picks from other lists, swaps: what a prepared spell can be lost for, slots: { domain, word, each, top }.
 * It also marks each spell in the book with the slots it can use (slot) and how many it takes (cost).
 */
export async function spellGrants(db, classes, choices = {}, { feats = [], spellbook = [], scores = {} } = {}) {
  const out = {};
  const index = await spellIndex(db);
  const find = (name) => index.byKey.get(spellKey(name));
  // A few prestige classes raise every feature of a class, bonus spells included. The rest raise only its spells per day.
  const raises = prestigeRaises(classes, choices, feats);
  const casters = classes.map((c) => ({ base: c, cls: withArchetypeCasting({ ...c, levels: c.levels + (raises[c.id]?.full || 0) }, choices, c.castingTables, scores) })).filter(({ cls }) => castsSpells(cls));
  const featSlugs = new Set(feats.map((f) => slug(f?.id ?? f)));
  const traits = new Set((choices.altTraits || []).map(String));

  for (const { base, cls } of casters) {
    const name = slug(base.id);
    const list = cls.castList || spellListOf(base.id);
    const rules = spellRules(base, choices);
    const picks = pickedOptions(base, choices);
    const g = { spells: [], extra: [], borrow: [], swaps: [], slots: {}, list };
    out[base.id] = g;

    const give = (s, from, slot, at = 1) => {
      if ((s.at ?? at) > cls.levels) return;
      const spell = find(s.name);
      if (!spell) return;
      const effect = effectOfSpell(spell.id);
      const normal = spell.levels[list] === s.level;
      g.spells.push({ level: s.level, spellId: spell.id, name: spell.name, summary: spell.summary, save: saveAgainst(spell.save), effect: effect ? { self: Boolean(effect.self) } : null,
        from, ...(s.note && { note: s.note }), ...(slot === 'domain' && { slot: normal ? 'any' : 'domain' }), ...(slot === 'any' && { slot: 'any' }) });
    };
    const extend = (s, from) => {
      const spell = (s.at ?? 1) <= cls.levels && find(s.name);
      if (spell && spell.levels[list] !== s.level) g.extra.push({ level: s.level, spellId: spell.id, from, ...(s.note && { note: s.note }) });
    };
    const borrow = (b, from) => {
      if ((b.from || 1) > cls.levels) return;
      const same = g.borrow.find((x) => x.key === b.key);
      if (same) { same.times = (same.times || 1) + 1; return; }
      const names = b.names === 'cure' ? CURE : b.names;
      g.borrow.push({ ...b, source: from,
        ...(names && { own: new Map(written(names).map((s) => [find(s.name)?.id, s.level])) }),
        ...(b.orNames && { orKeys: new Set(b.orNames.split(',').map(spellKey)) }) });
    };
    const apply = (rule, from) => {
      for (const s of written(rule.known)) give(s, from);
      for (const s of written(rule.list)) extend(s, from);
      for (const b of rule.borrow || []) borrow(b, from);
    };

    // The option picks: a bloodline, mystery, patron, discipline, domain, curse, hex or revelation.
    const none = rules.some(({ rule }) => rule.none || rule.only !== undefined);
    const swapped = rules.flatMap(({ name: from, rule }) => (rule.swap === undefined ? [] : [{ from, spells: written(rule.swap), levels: [...rule.swap.matchAll(/(\d):/g)].map((m) => Number(m[1])) }]));
    const replaced = new Set(swapped.flatMap((s) => s.levels));
    const firstDomain = picks.find((p) => p.group.key === 'domain')?.option.id;
    for (const { group, option } of picks) {
      const key = group.key;
      const spells = optionSpells(option.id);
      const lent = rules.map(({ rule }) => rule.give?.[GIVEN_AS[key]]).find(Boolean);
      if (lent) {
        for (const s of key === 'curse' ? written(CURSE_SPELLS[slug(option.id)]) : key === 'spirit' ? (option.magic || []) : spells) {
          if (s.level > (lent.top || 9) || cls.levels < (lent.from || 1) || (lent.at && lent.at(s.level) > cls.levels)) continue;
          if (lent.how === 'list') extend(s, option.name);
          else give(s, option.name, lent.how === 'domain' ? 'domain' : undefined);
        }
      } else if (KNOWN_GROUPS[key]?.includes(name)) {
        const mongrel = rules.some(({ rule }) => rule.mongrel);
        // A mongrel mage has three levels of bloodline spells at 7th, 13th and 19th level.
        const at = (n) => (mongrel ? 1 + 6 * Math.ceil(n / 3) : grantLevel(base.id, n));
        if (!none) for (const s of spells) if (!replaced.has(s.level)) give(s, option.name, undefined, at(s.level));
      } else if (DOMAIN_GROUPS[key]?.includes(name)) {
        const anywhere = rules.some(({ rule }) => rule.domainAnywhere) && (key !== 'domain' || option.id === firstDomain);
        if (!none) for (const s of spells) give(s, option.name, anywhere ? 'any' : 'domain');
        if (key === 'natureBond' && spells.length) g.slots.domain = 1;
      } else if (key === 'curse') {
        for (const s of written(CURSE_SPELLS[slug(option.id)])) give(s, `${option.name} curse`);
      } else if (key === 'curseElement') {
        for (const s of written(ELEMENT_CURSE[nameSlug(option.name)])) give(s, `${option.name} curse`);
      } else if (key === 'energy' && (name === 'oracle' || name === 'psychic')) {
        // An oracle knows them all. A psychic of the Faith discipline turns one spell of each level a day into one.
        for (const s of readSpellList(/^cure/i.test(option.name) ? CURE : INFLICT)) give(name === 'psychic' ? { ...s, note: 'once a day for each spell level' } : s, name === 'oracle' ? 'oracle' : 'Divine Energy');
      }
      const rule = OPTION_SPELLS[`${name}/${nameSlug(option.name)}`];
      if (rule) apply(rule, option.name);
    }
    if (name === 'hunter' && list === 'hunter') for (const s of readSpellList(NATURE_ALLIES)) if (s.level <= 6) give(s, 'hunter');

    // The archetypes' own changes.
    for (const { name: from, rule } of rules) {
      apply(rule, from);
      for (const s of written(rule.only)) give(s, from, undefined, grantLevel(base.id, s.level));
      if (rule.slots?.domain === true) g.slots.domain = 1;
      if (rule.slots?.domain === false) g.slots.noDomain = true;
      if (rule.slots?.each) g.slots.each = 1;
      if (Array.isArray(rule.slots?.top)) g.slots.top = rule.slots.top.filter((n) => n <= cls.levels).length;
    }
    for (const s of swapped) for (const x of s.spells) give(x, s.from, undefined, grantLevel(base.id, x.level));

    // Feats and racial traits go to the first class they work for.
    const first = (only) => casters.find((k) => !only || only.includes(slug(k.base.id)))?.base.id === base.id;
    for (const [feat, rule] of Object.entries(FEAT_SPELLS)) {
      if (!featSlugs.has(feat) || !first(rule.classes)) continue;
      apply(rule, feat === 'shade-of-the-uskwood' ? 'a feat' : feat.replace(/-/g, ' '));
      const focus = rule.byFocus && picks.find((p) => p.group.key === 'focus');
      if (focus) for (const s of written(rule.byFocus[nameSlug(focus.option.name).split('-')[0]])) give(s, 'emotional conduit');
    }
    for (const [trait, rule] of Object.entries(TRAIT_SPELLS)) if ([...traits].some((t) => t.startsWith(trait)) && first()) apply(rule, 'mystic past life');
    borrow(ANY_LIST, 'any');

    // What a prepared spell can be lost for.
    const style = cls.castStyle || (castsSpontaneously(base.id) ? 'known' : 'prepared');
    const converts = rules.map(({ rule }) => rule.convert).filter(Boolean);
    const ways = converts.length ? converts.flat() : name === 'cleric' || name === 'warpriest' ? ['energy'] : name === 'druid' ? [NATURE_ALLIES] : [];
    const energy = picks.find((p) => p.group.key === 'energy')?.option.name;
    for (const way of style === 'prepared' ? ways : []) {
      const text = way === 'energy' ? (energy ? (/^cure/i.test(energy) ? CURE : INFLICT) : '') : way === 'cure' ? CURE : way === 'inflict' ? INFLICT : way;
      const spells = way === 'domain' || way === 'patron' ? g.spells.filter((s) => picks.some((p) => p.option.name === s.from))
        : way === 'borrow' ? spellbook.filter((s) => s.classId === base.id && s.source?.startsWith('borrow:') && s.source !== 'borrow:any') : written(text);
      for (const s of spells) {
        const spell = s.spellId ? index.byId.get(s.spellId) : (s.at ?? 1) <= cls.levels && find(s.name);
        if (!spell) continue;
        // A witch casts cure serious wounds as a 4th-level spell, so the class's own level counts.
        const level = s.spellId ? s.level : spell.levels[list] ?? s.level;
        if (g.swaps.some((x) => x.spellId === spell.id)) continue;
        const effect = effectOfSpell(spell.id);
        g.swaps.push({ level, spellId: spell.id, name: spell.name, save: saveAgainst(spell.save), effect: effect ? { self: Boolean(effect.self) } : null, ...(s.note && { note: s.note }) });
      }
    }
    g.swaps.sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));

    if (name === 'wizard') wizardSchool(g, { picks, rules, spellbook: spellbook.filter((s) => s.classId === base.id), index, extend });
    for (const b of g.borrow) if (b.needs) for (const s of spellbook) if (s.classId === base.id && s.source === `borrow:${b.key}`) s.needs = b.needs;
  }
  return out;
}

/** A specialist wizard's extra slot, the spells it takes, and the schools that cost two slots. */
function wizardSchool(g, { picks, rules, spellbook, index, extend }) {
  const school = picks.find((p) => p.group.key === 'school')?.option;
  if (!school || /^universalist/i.test(school.name)) return;
  const element = ELEMENTS.find((e) => new RegExp(`^${e}\\b`, 'i').test(school.name));
  const own = element ? null : school.school;
  const against = picks.filter((p) => p.group.key === 'opposition').map((p) => p.option.name.toLowerCase());
  const opposedElement = element && (OPPOSED[element] || picks.find((p) => p.group.key === 'opposedElement')?.option.name.toLowerCase());
  const keysOf = (e) => new Set(Object.values(OPTION_DATA.elements[e] || {}).flat().map(spellKey));
  const mine = element ? keysOf(element) : null;
  const theirs = opposedElement ? keysOf(opposedElement) : new Set();
  const sin = rules.some(({ rule }) => rule.school === 'runic') ? SIN_SCHOOLS[own] || [] : null;
  g.slots = { ...g.slots, domain: sin ? 2 : 1, word: 'school' };
  if (element) for (const [level, names] of Object.entries(OPTION_DATA.elements[element])) for (const name of names) extend({ level: Number(level), name }, school.name);
  for (const s of [...spellbook, ...g.spells]) {
    const spell = index.byId.get(s.spellId);
    if (!spell || s.level === 0) continue;
    if (mine ? mine.has(spell.key) : spell.school === own) s.slot = 'any';
    else if (sin?.includes(spell.school)) s.banned = `${spell.school} is prohibited to this specialist`;
    else if (!sin && (against.includes(spell.school) || theirs.has(spell.key))) s.cost = 2;
  }
}
