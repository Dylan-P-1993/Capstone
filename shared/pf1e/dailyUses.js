// Abilities a character can only use so many times (or rounds, or points) a day, so the sheet can show a box for each
// use. Core Rulebook classes are written out here; every other class, archetype and picked option is read from its
// rules text with the character's numbers already filled in (see featureEffects.js).

import { shownMath } from './sheetMath.js';

const slug = (s) => String(s).toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const sum = (parts) => parts.reduce((n, [, v]) => n + v, 0);
const title = (s) => s.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

// Core classes: [name, unit, first level, what the uses are made of at a class level, with the ability modifiers].
const CORE = {
  barbarian: [['Rage', 'rounds', 1, (lv, m) => [['Base', 4], ['Constitution modifier', m.con], ['2 a level after 1st', 2 * (lv - 1)]]]],
  bard: [['Bardic Performance', 'rounds', 1, (lv, m) => [['Base', 4], ['Charisma modifier', m.cha], ['2 a level after 1st', 2 * (lv - 1)]]]],
  cleric: [['Channel Energy', 'uses', 1, (lv, m) => [['Base', 3], ['Charisma modifier', m.cha]]]],
  // At 20th level wild shape is at will, so there's nothing to count.
  druid: [['Wild Shape', 'uses', 4, (lv) => (lv >= 20 ? [] : [['At 4th level', 1], ['1 more every 2 levels after 4th', Math.floor((lv - 4) / 2)]])]],
  monk: [['Stunning Fist', 'uses', 1, (lv) => [[`Monk level ${lv}`, lv]]], ['Ki Pool', 'points', 4, (lv, m) => [[`Half of monk level ${lv}`, Math.floor(lv / 2)], ['Wisdom modifier', m.wis]]]],
  paladin: [['Smite Evil', 'uses', 1, (lv) => [['At 1st level', 1], ['1 more every 3 levels after 1st', Math.floor((lv - 1) / 3)]]],
    ['Lay On Hands', 'uses', 2, (lv, m) => [[`Half of paladin level ${lv}`, Math.floor(lv / 2)], ['Charisma modifier', m.cha]]]],
};

// Races' spell-like and once-a-day abilities: [name, uses, needs Cha 11+, from level].
const RACE = {
  Gnome: [['Dancing lights', 1, true], ['Ghost sound', 1, true], ['Prestidigitation', 1, true], ['Speak with animals', 1, true]],
  Aasimar: [['Daylight', 1]],
  Tiefling: [['Darkness', 1]],
  Drow: [['Dancing lights', 1], ['Darkness', 1], ['Faerie fire', 1]],
  Duergar: [['Enlarge person', 1], ['Invisibility', 1]],
  Fetchling: [['Disguise self', 1], ['Shadow walk (self only)', 1, false, 9], ['Plane shift (self only)', 1, false, 13]],
  Ifrit: [['Burning hands', 1]],
  Oread: [['Magic stone', 1]],
  Sylph: [['Feather fall', 1]],
  Undine: [['Hydraulic push', 1]],
  Kitsune: [['Dancing lights', 3, true]],
  Samsaran: [['Comprehend languages', 1, true], ['Deathwatch', 1, true], ['Stabilize', 1, true]],
  Svirfneblin: [['Blindness/deafness', 1], ['Blur', 1], ['Disguise self', 1]],
  Wayang: [['Ghost sound', 1, true], ['Pass without trace', 1, true], ['Ventriloquism', 1, true]],
  'Half-Orc': [['Orc ferocity', 1]],
  Orc: [['Ferocity', 1]],
  Catfolk: [['Cat’s luck', 1]],
};

// Feats that add uses to a class ability, each time they're taken: [feat, what it adds to, how many].
const EXTRA = [
  ['extra-rage', /\brage\b/i, 6], ['extra-performance', /performance/i, 6], ['extra-channel', /channel/i, 2],
  ['extra-lay-on-hands', /lay on hands/i, 2], ['extra-ki', /\bki\b/i, 2], ['extra-grit', /\bgrit\b/i, 2],
  ['extra-arcane-pool', /arcane pool/i, 1], ['extra-summons', /summon monster/i, 1], ['extra-panache', /panache/i, 2], ['extra-bombs', /^bomb/i, 2], ['extra-inspiration', /^inspiration/i, 3],
];

// Classes whose daily uses aren't written in a way the text reader can count: [name, unit, first level, uses].
const MORE = {
  antipaladin: [['Smite Good', 'uses', 1, (lv) => [['At 1st level', 1], ['1 more every 3 levels after 1st', Math.floor((lv - 1) / 3)]]],
    ['Touch of Corruption', 'uses', 2, (lv, m) => [[`Half of antipaladin level ${lv}`, Math.floor(lv / 2)], ['Charisma modifier', m.cha]]]],
};
// Features that list talents or options to pick from: a "once per day" in them belongs to an option, not the feature.
const MENU = /^(social|vigilante|rogue|slayer|investigator|ninja) talents?$|^(discovery|discoveries|magus arcana|rage powers?|ninja tricks?|arcanist exploits?|exploits?)$/i;
const ABILITY_WORDS = { strength: 'str', dexterity: 'dex', constitution: 'con', intelligence: 'int', wisdom: 'wis', charisma: 'cha' };
const AB_NAME = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' };

const ORDINAL = ['0th', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th'];
const WORD = { once: 1, twice: 2, thrice: 3, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const COUNT = '\\d+|one|two|three|four|five|six|seven|eight|nine|ten';

/**
 * How often a worked-out ability can be used, from its text: { max, unit, parts } or null, parts being what makes max.
 * "5 times per day", "once a day", "a number of rounds per day equal to 9", "a pool of ki points equal to 4".
 * x.numbers (from featureAt) says what each filled-in number is made of; x.offset is where text starts in that.
 */
export function usesInText(text, x = {}) {
  const t = String(text || '');
  // A number the sheet filled in is shown by its formula; one written in the rules is as written.
  const madeOf = (pos, n) => x.numbers?.find((v) => v.at === (x.offset || 0) + pos && v.value === Number(n))?.parts || [['From the rules', Number(n)]];
  // "6 (minimum 1) + his Intelligence modifier": the modifier the worked text left as words; and "for each level
  // thereafter, 2 additional rounds per day" when the worked text didn't fold it in.
  const plus = (after) => {
    const ab = /^(?: \(minimum 1\))? (?:\+|plus) (?:his|her|its|their) (strength|dexterity|constitution|intelligence|wisdom|charisma) (modifier|bonus)/i.exec(after);
    const key = ab && ABILITY_WORDS[ab[1].toLowerCase()];
    const mod = ab && x.m ? x.m[key] || 0 : 0;
    const perLevel = /for each (?:level thereafter|(?:additional )?level (?:after|beyond) 1st)[^.]*?(\d+) additional (?:rounds|times|uses)/i.exec(after);
    return [
      ...(ab ? [[`${AB_NAME[key]} ${ab[2].toLowerCase()}`, ab[2].toLowerCase() === 'bonus' ? Math.max(0, mod) : mod]] : []),
      ...(perLevel && x.level ? [[`${perLevel[1]} a level after 1st`, Number(perLevel[1]) * (x.level - 1)]] : []),
    ];
  };
  // At least 1, whatever the modifier.
  const at = (match, n) => {
    const parts = [...madeOf(match.index + match[0].lastIndexOf(n), n), ...plus(t.slice(match.index + match[0].length))];
    const total = sum(parts);
    return { max: Math.max(1, total), parts: total < 1 ? [...parts, ['At least 1', 1 - total]] : parts };
  };
  let m;
  if ((m = /\ba (?:total )?number(?: of)? (times|rounds|minutes) (?:per|each) day(?: \([^)]*\))? equal to (\d+)/i.exec(t))) return { ...at(m, m[2]), unit: m[1] === 'times' ? 'uses' : m[1] };
  // "Each day he can use this ability a number of times equal to 8", "implant a number of these tricks equal to 6".
  if ((m = /\beach day,? [^.]{0,40}?a number of (times|rounds|minutes|hours|[a-z ]{1,25}?) equal to (\d+)(?![/\d])/i.exec(t))) return { ...at(m, m[2]), unit: /^(rounds|minutes|hours)$/.test(m[1]) ? m[1] : 'uses' };
  // "use a number of bombs each day equal to 14".
  if ((m = /\bnumber of ([a-z]+) each day equal to (\d+)(?![/\d])/i.exec(t))) return { ...at(m, m[2]), unit: /^(rounds|minutes|hours)$/.test(m[1]) ? m[1] : 'uses' };
  // "an inspiration pool equal to 8", "points in the ninja's ki pool is equal to 8", "points of mental focus equal to 14".
  if ((m = /\b(?:an? )?[a-z]+ pool (?:is )?equal to (\d+)(?![/\d])/i.exec(t)) || (m = /\bpoints in (?:the |a )?[\w’' -]{0,30}?pool (?:is )?equal to (\d+)(?![/\d])/i.exec(t))
    || (m = /\bnumber of points of [a-z ]{1,20}? equal to (\d+)(?![/\d])/i.exec(t))) return { ...at(m, m[1]), unit: 'points' };
  if ((m = /\b(\d+) (rounds|minutes) (?:per|each|a) day\b/i.exec(t))) return { max: Number(m[1]), unit: m[2], parts: madeOf(m.index, m[1]) };
  if ((m = /\b(?:pool|reservoir) of (?:[\w-]+ ){0,2}points?[^.]{0,80}?equal to (\d+)/i.exec(t))
    || (m = /\bnumber of (?:[\w-]+ ){0,2}points (?:in (?:his|her|its|their) pool )?equal to (\d+)/i.exec(t))) return { ...at(m, m[1]), unit: 'points' };
  if ((m = new RegExp(`\\b(once|twice|thrice|(${COUNT}) times)(?: each)? (?:per|each|a) day\\b`, 'i').exec(t))) {
    const max = m[2] ? WORD[m[2].toLowerCase()] ?? Number(m[2]) : WORD[m[1].toLowerCase()];
    return { max, unit: 'uses', parts: madeOf(m.index, max) };
  }
  return null;
}

// A power's name in the text: "Fire Ray (Sp)", "Touch of Darkness (Su)".
const POWER = /\b([A-Z][\w’'-]*(?: (?:of|the|and|to|in|a|[A-Z][\w’'-]*)){0,5}) \((?:Ex|Su|Sp)\):?/g;

/**
 * Each power in a feature's text that has daily uses: [{ name, max, unit }]. A bloodline or domain has several
 * powers, each named; a feature with one power keeps the feature's name.
 */
export function usesByPower(name, text, x = {}) {
  const t = String(text || '');
  // "cast dancing lights, darkness, and faerie fire, once each per day": a row for each spell.
  const list = /\bcast ((?:[a-z][\w' /-]*?,\s*)+(?:and|or) [a-z][\w' /-]*?),?\s+(once|twice|three times) each (?:per|a) day/i.exec(t);
  if (list) {
    const n = WORD[list[2].split(' ')[0].toLowerCase()];
    return list[1].split(/,\s*(?:and |or )?|\s+(?:and|or)\s+/).map((x) => x.trim()).filter(Boolean)
      .map((spell) => ({ name: `${name}: ${spell.charAt(0).toUpperCase()}${spell.slice(1)}`, max: n, unit: 'uses', parts: [['From the rules', n]] }));
  }
  const heads = [...t.matchAll(POWER)];
  if (heads.length < 2) {
    const u = usesInText(t, x);
    return u ? [{ name, ...u }] : [];
  }
  const out = [];
  const before = usesInText(t.slice(0, heads[0].index), x);
  if (before) out.push({ name, ...before });
  heads.forEach((h, i) => {
    const u = usesInText(t.slice(h.index, heads[i + 1]?.index ?? t.length), { ...x, offset: (x.offset || 0) + h.index });
    if (u) out.push({ name: `${name}: ${h[1]}`, ...u });
  });
  return out;
}

/** The daily use key of a shaman's spirit magic at one spell level. */
export const spiritMagicKey = (classId, level) => `${classId}:spirit-magic-${level}`;

/**
 * Every ability with daily uses: [{ key, name, from, max, unit, used, math }]. key stays the same as the character levels,
 * so uses spent are kept by it. used is how many are spent today (from usedToday, { key: n }); math is what makes max.
 */
export function dailyUses({ classes = [], replacedFor = () => [], noSpiritMagic = [], covers = () => false, m, scores = {}, raceName = '', level = 1,
  raceTraits = [], traitSpells = [], featIds = [], featSpells = [], worked = [], spells = [], usedToday = {}, buffer = null }) {
  const out = [];
  const push = (key, name, from, max, unit, parts = [[from, max]]) => {
    if (!(max > 0)) return;
    out.push({ key, name, from, max, unit, parts });
  };

  for (const cls of classes) {
    const core = /:crb:classes\/([a-z]+)$/.exec(String(cls.id))?.[1];
    const replaced = replacedFor(cls);
    for (const [name, unit, at, uses] of CORE[core] || []) {
      if (cls.levels < at || replaced.some((r) => covers(r, name))) continue;
      const parts = uses(cls.levels, m);
      // Monks add a stunning attack for every 4 levels in other classes.
      if (name === 'Stunning Fist') parts.push(['1 for every 4 levels in other classes', Math.floor((level - cls.levels) / 4)]);
      push(`${cls.id}:${slug(name)}`, name, cls.name, sum(parts), unit, parts);
    }
  }

  // Other classes, archetypes and picked options, from their worked-out text.
  const levelsOf = Object.fromEntries(classes.map((k) => [k.id, k.levels]));
  for (const f of worked) {
    if (MENU.test(f.name)) continue;
    for (const u of usesByPower(f.name, f.text, { m, level: levelsOf[f.classId], numbers: f.numbers })) push(`${f.classId}:${slug(f.from)}:${slug(u.name)}`, u.name, f.from, u.max, u.unit, u.parts);
  }
  for (const cls of classes) {
    const key = String(cls.id).split('/').pop();
    const replaced = replacedFor(cls);
    for (const [name, unit, at, uses] of MORE[key] || []) {
      if (cls.levels < at || replaced.some((r) => covers(r, name)) || out.some((a) => a.name === name && a.from === cls.name)) continue;
      const parts = uses(cls.levels, m);
      push(`${cls.id}:${slug(name)}`, name, cls.name, sum(parts), unit, parts);
    }
    // A kineticist's burn: up to 3 + Con points, each 1 nonlethal damage per character level until a night's rest.
    if (key === 'kineticist' && !out.some((a) => a.name === 'Burn')) {
      push(`${cls.id}:burn`, 'Burn', cls.name, 3 + m.con, 'points of burn', [['Base', 3], ['Constitution modifier', m.con]]);
      const burn = out.find((a) => a.name === 'Burn');
      if (burn) burn.nonlethalEach = level;
    }
  }
  // A kineticist's internal buffer: a filled box is a point stored, kept through rest unless it's sunlight's (see kineticist.js).
  if (buffer) {
    push(`${buffer.classId}:internal-buffer`, 'Internal Buffer', buffer.from, buffer.max, 'points', buffer.sun ? [['Photosynthetic buffer', 1]] : [['At 6th level', 1], ['1 more at 11th level', buffer.max > 1 ? 1 : 0], ['1 more at 16th level', buffer.max > 2 ? 1 : 0]]);
    Object.assign(out.at(-1), { stored: true, lasting: !buffer.sun });
    if (buffer.sun && !out.some((a) => a.name === 'Photosynthetic Buffer')) push(`${buffer.classId}:photosynthetic-buffer`, 'Photosynthetic Buffer', buffer.from, 1, 'uses');
  }

  // A shaman's spirit magic: one spell a day of each level she can cast, from 1st on up, from her spirits' lists.
  // (noSpiritMagic says which shamans don't have it yet.)
  for (const sp of spells.filter((x) => /:classes\/shaman$/.test(x.classId) && !noSpiritMagic.includes(x.classId))) {
    for (const l of sp.levels.filter((x) => x.level >= 1 && x.perDay > 0)) {
      push(spiritMagicKey(sp.classId, l.level), `Spirit magic, ${ORDINAL[l.level]}-level spell`, sp.className, 1, 'uses', [['One a day of each level', 1]]);
    }
  }

  // Stunning Fist taken as a feat by someone who isn't a monk: once a day for every 4 levels.
  if (featIds.some((id) => id.endsWith('feats/stunning-fist')) && !out.some((a) => a.name === 'Stunning Fist')) {
    const n = Math.floor(level / 4);
    push('feat:stunning-fist', 'Stunning Fist', 'Feat', Math.max(1, n), 'uses', [[`1 for every 4 levels (level ${level})`, n], ...(n < 1 ? [['At least 1', 1]] : [])]);
  }
  for (const [feat, target, by] of EXTRA) {
    const times = featIds.filter((id) => id.endsWith(`feats/${feat}`)).length;
    // Extra Lay On Hands works on an antipaladin's touch of corruption too.
    const a = times && (out.find((x) => target.test(x.name)) || (feat === 'extra-lay-on-hands' && out.find((x) => /touch of corruption/i.test(x.name))));
    if (a) {
      a.max += by * times;
      a.parts.push([`${title(feat)}${times > 1 ? ` ×${times}` : ''}`, by * times]);
    }
  }

  // A spell a feat lets the character cast so many times a day, like Psychic Adept's knack.
  for (const s of featSpells) push(`feat:${slug(s.feat)}:${slug(s.name)}`, s.name, `${s.from}, DC ${s.dc}, caster level ${level}`, s.perDay, 'uses', [[s.from, s.perDay]]);

  // An alternate racial trait or heritage can replace the race's spell-like abilities, ferocity or luck.
  const gone = raceTraits.flatMap((t) => t.replaces || []).join('|').toLowerCase();
  const replacedTrait = (name) => (/ferocity/i.test(name) ? /ferocity/.test(gone) : /luck/i.test(name) ? /cat.s luck/.test(gone) : /spell-like|magic\b/.test(gone));
  const base = raceName.replace(/\s*\(.*$/, '');
  for (const [name, uses, needsCha, from = 1] of RACE[base] || []) {
    if ((needsCha && (scores.cha ?? 10) < 11) || level < from || replacedTrait(name)) continue;
    push(`race:${slug(name)}`, name, base, uses, 'uses');
  }
  // Spells a racial trait lets the character cast once a day, like Fey Magic's.
  for (const s of traitSpells) push(`race:${slug(s.name)}`, s.name.charAt(0).toUpperCase() + s.name.slice(1), s.where ? `${s.from}, ${s.where.toLowerCase()} only` : s.from, 1, 'uses');
  // A heritage's own spell-like ability, once a day.
  for (const t of raceTraits) {
    const sla = /Uses (.+?) once a day as a spell-like ability/.exec(t.description || '')?.[1];
    if (sla) push(`race:${slug(sla)}`, sla.charAt(0).toUpperCase() + sla.slice(1), t.name, 1, 'uses');
  }

  // A stored row keeps the points held, so what's "used" is the room left.
  return out.map(({ parts, ...a }) => {
    const n = Math.min(a.max, Math.max(0, Number(usedToday[a.key]) || 0));
    return { ...a, used: a.stored ? a.max - n : n, math: shownMath(a.max, parts) };
  });
}

/** An item's daily uses from its rules text: "3/day", "once per day", "10 rounds per day", "3 charges per day". */
export function itemUsesInText(name, text) {
  const t = String(text || '').replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ');
  const found = usesByPower(name, t);
  if (found.length) return found;
  const m = /\b(\d+)\/day\b/i.exec(t) || /\b(\d+) charges? (?:per|each|a) day\b/i.exec(t);
  return m ? [{ name, max: Number(m[1]), unit: 'uses' }] : [];
}

/**
 * Rows for the character's magic items that work so many times a day: items are [{ id, name, text }], each kept by
 * its own id so two of the same item count apart.
 */
export function itemDailyUses(items, usedToday = {}) {
  return items.flatMap((i) => itemUsesInText(i.name, i.text).map((u, n) => {
    const key = `item:${i.id}${n ? `:${n}` : ''}`;
    return { key, name: u.name, from: 'Item', max: u.max, unit: u.unit, used: Math.min(u.max, Math.max(0, Number(usedToday[key]) || 0)),
      math: shownMath(u.max, u.parts || [['From the item', u.max]]) };
  }));
}
