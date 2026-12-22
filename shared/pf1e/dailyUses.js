// Abilities a character can only use so many times (or rounds, or points) a day, so the sheet can show a box for each
// use. Core Rulebook classes are written out here; every other class, archetype and picked option is read from its
// rules text with the character's numbers already filled in (see featureEffects.js).

const slug = (s) => String(s).toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Core classes: [name, unit, first level, uses at a class level with the character's ability modifiers].
const CORE = {
  barbarian: [['Rage', 'rounds', 1, (lv, m) => 4 + m.con + 2 * (lv - 1)]],
  bard: [['Bardic Performance', 'rounds', 1, (lv, m) => 4 + m.cha + 2 * (lv - 1)]],
  cleric: [['Channel Energy', 'uses', 1, (lv, m) => 3 + m.cha]],
  // At 20th level wild shape is at will, so there's nothing to count.
  druid: [['Wild Shape', 'uses', 4, (lv) => (lv >= 20 ? 0 : 1 + Math.floor((lv - 4) / 2))]],
  monk: [['Stunning Fist', 'uses', 1, (lv) => lv], ['Ki Pool', 'points', 4, (lv, m) => Math.floor(lv / 2) + m.wis]],
  paladin: [['Smite Evil', 'uses', 1, (lv) => 1 + Math.floor((lv - 1) / 3)], ['Lay On Hands', 'uses', 2, (lv, m) => Math.floor(lv / 2) + m.cha]],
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
  ['extra-arcane-pool', /arcane pool/i, 1], ['extra-panache', /panache/i, 2],
];

const ORDINAL = ['0th', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th'];
const WORD = { once: 1, twice: 2, thrice: 3, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const COUNT = '\\d+|one|two|three|four|five|six|seven|eight|nine|ten';

/**
 * How often a worked-out ability can be used, from its text: { max, unit } or null.
 * "5 times per day", "once a day", "a number of rounds per day equal to 9", "a pool of ki points equal to 4".
 */
export function usesInText(text) {
  const t = String(text || '');
  let m;
  if ((m = /\ba (?:total )?number(?: of)? (times|rounds|minutes) (?:per|each) day equal to (\d+)/i.exec(t))) return { max: Number(m[2]), unit: m[1] === 'times' ? 'uses' : m[1] };
  if ((m = /\b(\d+) (rounds|minutes) (?:per|each|a) day\b/i.exec(t))) return { max: Number(m[1]), unit: m[2] };
  if ((m = /\b(?:pool|reservoir) of (?:[\w-]+ ){0,2}points?[^.]{0,80}?equal to (\d+)/i.exec(t))
    || (m = /\bnumber of (?:[\w-]+ ){0,2}points (?:in (?:his|her|its|their) pool )?equal to (\d+)/i.exec(t))) return { max: Number(m[1]), unit: 'points' };
  if ((m = new RegExp(`\\b(once|twice|thrice|(${COUNT}) times)(?: each)? (?:per|each|a) day\\b`, 'i').exec(t))) {
    return { max: m[2] ? WORD[m[2].toLowerCase()] ?? Number(m[2]) : WORD[m[1].toLowerCase()], unit: 'uses' };
  }
  return null;
}

// A power's name in the text: "Fire Ray (Sp)", "Touch of Darkness (Su)".
const POWER = /\b([A-Z][\w’'-]*(?: (?:of|the|and|to|in|a|[A-Z][\w’'-]*)){0,5}) \((?:Ex|Su|Sp)\):?/g;

/**
 * Each power in a feature's text that has daily uses: [{ name, max, unit }]. A bloodline or domain has several
 * powers, each named; a feature with one power keeps the feature's name.
 */
export function usesByPower(name, text) {
  const t = String(text || '');
  // "cast dancing lights, darkness, and faerie fire, once each per day": a row for each spell.
  const list = /\bcast ((?:[a-z][\w' /-]*?,\s*)+(?:and|or) [a-z][\w' /-]*?),?\s+(once|twice|three times) each (?:per|a) day/i.exec(t);
  if (list) {
    const n = WORD[list[2].split(' ')[0].toLowerCase()];
    return list[1].split(/,\s*(?:and |or )?|\s+(?:and|or)\s+/).map((x) => x.trim()).filter(Boolean)
      .map((spell) => ({ name: `${name}: ${spell.charAt(0).toUpperCase()}${spell.slice(1)}`, max: n, unit: 'uses' }));
  }
  const heads = [...t.matchAll(POWER)];
  if (heads.length < 2) {
    const u = usesInText(t);
    return u ? [{ name, ...u }] : [];
  }
  const out = [];
  const before = usesInText(t.slice(0, heads[0].index));
  if (before) out.push({ name, ...before });
  heads.forEach((h, i) => {
    const u = usesInText(t.slice(h.index, heads[i + 1]?.index ?? t.length));
    if (u) out.push({ name: `${name}: ${h[1]}`, ...u });
  });
  return out;
}

/**
 * Every ability with daily uses: [{ key, name, from, max, unit, used }]. key stays the same as the character levels,
 * so uses spent are kept by it. used is how many are spent today (from usedToday, { key: n }).
 */
export function dailyUses({ classes = [], replacedFor = () => [], covers = () => false, m, scores = {}, raceName = '', level = 1,
  raceTraits = [], traitSpells = [], featIds = [], worked = [], spells = [], usedToday = {} }) {
  const out = [];
  const push = (key, name, from, max, unit) => {
    if (!(max > 0)) return;
    out.push({ key, name, from, max, unit });
  };

  for (const cls of classes) {
    const core = /:crb:classes\/([a-z]+)$/.exec(String(cls.id))?.[1];
    const replaced = replacedFor(cls);
    for (const [name, unit, at, uses] of CORE[core] || []) {
      if (cls.levels < at || replaced.some((r) => covers(r, name))) continue;
      let max = uses(cls.levels, m);
      // Monks add a stunning attack for every 4 levels in other classes.
      if (name === 'Stunning Fist') max += Math.floor((level - cls.levels) / 4);
      push(`${cls.id}:${slug(name)}`, name, cls.name, max, unit);
    }
  }

  // Other classes, archetypes and picked options, from their worked-out text.
  for (const f of worked) {
    for (const u of usesByPower(f.name, f.text)) push(`${f.classId}:${slug(f.from)}:${slug(u.name)}`, u.name, f.from, u.max, u.unit);
  }

  // A shaman's spirit magic: one spell a day of each level she can cast, from 1st on up, from her spirits' lists.
  for (const sp of spells.filter((x) => /:classes\/shaman$/.test(x.classId))) {
    for (const l of sp.levels.filter((x) => x.level >= 1 && x.perDay > 0)) {
      push(`${sp.classId}:spirit-magic-${l.level}`, `Spirit magic, ${ORDINAL[l.level]}-level spell`, sp.className, 1, 'uses');
    }
  }

  // Stunning Fist taken as a feat by someone who isn't a monk: once a day for every 4 levels.
  if (featIds.some((id) => id.endsWith('feats/stunning-fist')) && !out.some((a) => a.name === 'Stunning Fist')) {
    push('feat:stunning-fist', 'Stunning Fist', 'Feat', Math.max(1, Math.floor(level / 4)), 'uses');
  }
  for (const [feat, target, by] of EXTRA) {
    const times = featIds.filter((id) => id.endsWith(`feats/${feat}`)).length;
    const a = times && out.find((x) => target.test(x.name));
    if (a) a.max += by * times;
  }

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

  return out.map((a) => ({ ...a, used: Math.min(a.max, Math.max(0, Number(usedToday[a.key]) || 0)) }));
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
    return { key, name: u.name, from: 'Item', max: u.max, unit: u.unit, used: Math.min(u.max, Math.max(0, Number(usedToday[key]) || 0)) };
  }));
}
