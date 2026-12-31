// Reads what an archetype feature does from its rules text, so the sheet can work it out at any level.
// readFeature (run once on the server) turns the text into formulas: bonuses that always apply go straight onto
// the sheet, and the rest of the text is kept with its numbers (dice, DCs, uses per day) filled in for your level.
// featureAt (run with the sheet) works those formulas out for a class level and ability scores.

const ABILITY = { strength: 'str', dexterity: 'dex', constitution: 'con', intelligence: 'int', wisdom: 'wis', charisma: 'cha',
  str: 'str', dex: 'dex', con: 'con', int: 'int', wis: 'wis', cha: 'cha' };
const AB = '(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma|Str|Dex|Con|Int|Wis|Cha)';
const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, once: 1, twice: 2, thrice: 3,
  second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6 };
const num = (s) => (s == null ? null : WORDS[String(s).toLowerCase()] ?? Number(String(s).replace(/[^\d-]/g, '')));
const ORD = '(\\d+)(?:st|nd|rd|th)';
// "his", "her", "the monk’s", "a ranger’s": whose level or score it is.
const WHOSE = "(?:(?:his|her|its|their|your|the|an?) )?(?:[\\w-]+ ){0,2}?(?:[\\w-]+(?:’s|'s) )?";
// "level", "class level", "monk level", "effective druid level".
const LEVEL = `(?:effective )?(?:[\\w-]+ )?(?:class )?level`;

/** A formula: c + level×num/den + an ability modifier, plus steps every so many levels, capped. */
export function valueAt(f, level, mods = {}) {
  if (f == null) return 0;
  if (typeof f === 'number') return f;
  // "+1 for every three levels beyond 3rd": the number is multiplied by how many steps you've reached.
  const base = f.per ? (f.c || 0) * Math.max(0, Math.floor((level - (f.per.from || 0)) / f.per.every)) : f.c || 0;
  let v = base + (f.lv ? Math.floor((level * f.lv[0]) / f.lv[1]) : 0) + (f.ab ? mods[f.ab] || 0 : 0);
  for (const s of f.steps || []) if (level >= s.at) v += s.by * (1 + Math.floor((level - s.at) / s.every));
  for (const t of f.to || []) if (level >= t.at && t.v != null) v = t.v;
  if (f.max != null) v = Math.min(v, f.max);
  if (f.min != null) v = Math.max(v, f.min);
  return v;
}

const AB_NAME = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' };
const FRACTION = { '1/2': 'Half of', '1/3': 'A third of', '1/4': 'A quarter of', '2/1': 'Twice' };
const nth = (n) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`;

/** What makes up a formula's value at a level, as [label, value] lines that add up to valueAt. */
export function valueParts(f, level, mods = {}) {
  if (f == null) return [];
  const v = valueAt(f, level, mods);
  if (typeof f === 'number') return [['From the rules', f]];
  const set = (f.to || []).filter((t) => level >= t.at && t.v != null).at(-1);
  if (set) return [[`Set at ${nth(set.at)} level`, v]];
  const parts = [];
  if (f.per) parts.push([`${f.c} for every ${f.per.every} levels${f.per.from ? ` after ${nth(f.per.from)}` : ''}`, (f.c || 0) * Math.max(0, Math.floor((level - (f.per.from || 0)) / f.per.every))]);
  else if (f.c) parts.push([f.lv || f.ab || f.steps?.length ? 'Base' : 'From the rules', f.c]);
  if (f.lv) parts.push([f.lv[0] === f.lv[1] ? `Class level ${level}` : `${FRACTION[f.lv.join('/')] || `${f.lv[0]}/${f.lv[1]} of`} class level ${level}`, Math.floor((level * f.lv[0]) / f.lv[1])]);
  if (f.ab) parts.push([`${AB_NAME[f.ab]} modifier`, mods[f.ab] || 0]);
  for (const s of f.steps || []) {
    if (level < s.at) continue;
    const n = 1 + Math.floor((level - s.at) / s.every);
    const label = s.every === 1 ? `${s.by} a level after ${nth(s.at - 1)}` : n > 1 ? `${s.by} at ${nth(s.at)} level and every ${s.every} levels after` : `${s.by} more at ${nth(s.at)} level`;
    parts.push([label, s.by * n]);
  }
  const raw = parts.reduce((n, [, x]) => n + x, 0);
  if (v !== raw) parts.push([f.max != null && v < raw ? `Can’t be more than ${f.max}` : `At least ${f.min ?? v}`, v - raw]);
  return parts;
}

const signed = (n) => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`);
/** How a value reads in the text: dice as "3d6", a bonus as "+2", a count as "5". */
function show(f, level, mods) {
  const v = valueAt(f, level, mods);
  if (f.die) {
    // "At 8th level, the bleed damage increases to 1d6": the die can grow too.
    const die = (f.to || []).filter((t) => t.die && level >= t.at).reduce((d, t) => t.die, f.die);
    return `${Math.max(1, v)}d${die}`;
  }
  if (f.sign) return signed(v);
  if (f.times) return v === 1 ? 'once' : v === 2 ? 'twice' : `${v} times`;
  return String(v);
}

/** Terms after "equal to" or "DC 10 +": "1/2 her class level + her Wisdom modifier" -> a formula, or null. */
function readTerms(s) {
  const f = { c: 0 };
  if (/\b(spell|spells|target|creature|eidolon|phantom|companion|familiar|mount|ally|allies|foe|opponent|enemy|summoned|its|their|caster|item|weapon|poison|effect)(?:’s|'s)?\b/i.test(s)) return null;
  const terms = s.split(/\s+(?:\+|plus)\s+/);
  for (const raw of terms) {
    const t = raw.trim().replace(/[.,;)]+$/, '');
    let m;
    if ((m = /^(\d+)$/.exec(t))) f.c += Number(m[1]);
    else if ((m = new RegExp(`^(1/2|half|one-half|1/3|one-third|1/4|one-quarter|twice) (?:of )?${WHOSE}${LEVEL}s?$`, 'i').exec(t))) {
      f.lv = { '1/2': [1, 2], half: [1, 2], 'one-half': [1, 2], '1/3': [1, 3], 'one-third': [1, 3], '1/4': [1, 4], 'one-quarter': [1, 4], twice: [2, 1] }[m[1].toLowerCase()];
    } else if (new RegExp(`^${WHOSE}${LEVEL}s?$`, 'i').test(t)) f.lv = [1, 1];
    else if ((m = new RegExp(`^${WHOSE}${AB}(?: ability)? (?:modifier|bonus|score modifier)$`, 'i').exec(t))) f.ab = ABILITY[m[1].toLowerCase()];
    else return null;
  }
  return f.lv || f.ab || terms.length > 1 ? f : null;
}

/** Splits rules text into sentences, leaving "1/2", "Fort." and "e.g." alone. */
const sentences = (text) => text.split(/(?<=[.!?])\s+(?=[A-Z“"(])/).map((s) => s.trim()).filter(Boolean);

// Sentences that only say what the feature replaces, or where it came from.
const FILLER = /^(?:this (?:ability |class feature |feature )?(?:replaces|alters|modifies|changes)|these (?:abilities )?(?:replace|alter)|source:|this replaces)/i;
// Book citations in the text, like "(Pathfinder RPG Ultimate Magic 23)".
const CITATION = /\s*\((?:see )?(?:Pathfinder (?:RPG|Roleplaying Game|Player Companion|Campaign Setting)[^)]*?|[A-Z][\w’' :-]+ \d+)\)/g;

const SKILL_NAMES = ['Acrobatics', 'Appraise', 'Bluff', 'Climb', 'Craft', 'Diplomacy', 'Disable Device', 'Disguise', 'Escape Artist', 'Fly',
  'Handle Animal', 'Heal', 'Intimidate', 'Knowledge', 'Linguistics', 'Perception', 'Perform', 'Profession', 'Ride', 'Sense Motive',
  'Sleight of Hand', 'Spellcraft', 'Stealth', 'Survival', 'Swim', 'Use Magic Device'];
const SKILL_RE = new RegExp(`(${SKILL_NAMES.join('|')})(?: \\(([^)]+)\\))?`, 'g');
/** Skill names in a phrase: "Knowledge (arcana) and Perform (all)" -> ['Knowledge (arcana)', 'Perform']. */
function skillsIn(phrase) {
  const out = [];
  for (const m of String(phrase).matchAll(SKILL_RE)) {
    // "Appraise (Int)" names the skill's ability, not a kind of skill.
    const kind = /^(str|dex|con|int|wis|cha)$/i.test(m[2] || '') ? undefined : m[2]?.toLowerCase();
    // "Knowledge (any one)" is the player's pick, so it can't be added for them.
    if (kind && /^(any one|one)\b/.test(kind)) continue;
    if (!kind || /^(all|any|each)/.test(kind)) out.push(m[1] === 'Knowledge' && kind?.startsWith('all') ? 'Knowledge (all)' : m[1]);
    else if (/ or |, /.test(kind)) for (const k of kind.split(/,\s*(?:or\s+)?|\s+or\s+/)) out.push(`${m[1]} (${k.trim()})`);
    else out.push(`${m[1]} (${kind})`);
  }
  return out;
}

/** Class skills an archetype adds, takes away, or sets outright. */
function readClassSkills(text) {
  const add = [];
  const remove = [];
  let set = null;
  for (const s of sentences(text)) {
    let m;
    if ((m = /class skills (?:are|is) (.+)$/i.exec(s)) && !/\b(add|gain)/i.test(s.slice(0, m.index))) set = skillsIn(m[1]);
    else if ((m = /\badds? (.+?) to (?:\w+ )?(?:list of )?class skills/i.exec(s))) add.push(...skillsIn(m[1]));
    else if ((m = /\bgains? (.+?) as (?:a )?class skills?(?:,? (?:but|and) (?:does not gain|loses|removes) (.+?) as (?:a )?class skills?)?/i.exec(s))) {
      add.push(...skillsIn(m[1]));
      if (m[2]) remove.push(...skillsIn(m[2]));
    }
    if ((m = /\b(?:instead of|in place of|as a replacement for|replacing) (.+?)(?:\.|,|$)/i.exec(s)) && /class skill/i.test(s)) remove.push(...skillsIn(m[1]));
    if ((m = /\bremoves? (.+?) from (?:\w+ )?(?:list of )?class skills/i.exec(s))) remove.push(...skillsIn(m[1]));
    // "you treat Knowledge (nature) as a class skill"
    if ((m = /\btreats? (.+?) as (?:a )?class skills?/i.exec(s))) add.push(...skillsIn(m[1]));
    if ((m = /\bdoes not (?:gain|have) (.+?) as (?:a )?class skills?/i.exec(s))) remove.push(...skillsIn(m[1]));
  }
  return { add: [...new Set(add)], remove: [...new Set(remove)], set };
}

// Bonuses that always apply: "+2 bonus on Will saves." "+1 dodge bonus to AC." "+2 bonus on Perception and Stealth checks."
const BONUS = /\b(?:gains?|receives?|has|gets?|adds?) (?:an? )?(?:additional )?\{(\d+)\} (?:(dodge|insight|natural armor|deflection|competence|morale|sacred|profane|luck|resistance|enhancement|circumstance|racial|trait|shield|armor|alchemical|size|untyped) )?bonus (on|to) (.+?)\.$/i;
const SAVE_TARGET = /^(?:(?:all|his|her|its|their) )?(?:(fortitude|reflex|will) )?(?:saving throws?|saves?)$|^(?:(?:his|her|its) )?(fortitude|reflex|will)(?: saving throws?| saves?)?$/i;

/** What a bonus applies to, as sheet stats, or null if it only applies sometimes. */
function bonusTarget(target) {
  const whole = oneTarget(target);
  if (whole) return whole;
  // "Perception checks and Will saves": each part on its own.
  const parts = target.split(/,? and |, /);
  if (parts.length < 2) return null;
  const found = parts.map(oneTarget);
  return found.every(Boolean) ? found.flat() : null;
}

function oneTarget(target) {
  const t = target.replace(/^(?:all |his |her |its |their )/i, '').trim();
  let m;
  if ((m = SAVE_TARGET.exec(t))) return [(m[1] || m[2] || 'saves').toLowerCase()];
  if ((m = /^(fortitude|reflex|will)(?:,| and) (fortitude|reflex|will)(?: saving throws?| saves?)$/i.exec(t))) return [m[1].toLowerCase(), m[2].toLowerCase()];
  if (/^(?:armor class|ac)$/i.test(t)) return ['ac'];
  if (/^initiative(?: checks?| rolls?)?$/i.test(t)) return ['initiative'];
  if (/^(?:cmd|combat maneuver defense)$/i.test(t)) return ['cmd'];
  if (/^(?:cmb|combat maneuver checks)$/i.test(t)) return ['cmb'];
  if ((m = /^(.+?) (?:skill )?checks?$/i.exec(t))) {
    const names = skillsIn(m[1]);
    const left = m[1].replace(SKILL_RE, '').replace(/[,\s]|and|or/g, '');
    if (names.length && !left) return names.map((n) => `skill:${n}`);
  }
  return null;
}

/**
 * Reads a feature's rules text into { lines, vals, stats, classSkills, ranks, bonusFeats, featNames, fewerSpells }:
 * lines are its sentences with {0}-style holes for the numbers in vals, and stats are bonuses that always apply.
 */
export function readFeature(text, name = '') {
  const vals = [];
  const add = (f) => (vals.push(f), vals.length - 1);
  const clean = String(text || '').replace(CITATION, '').replace(/\s+/g, ' ').trim();
  const lines = [];
  const stats = [];
  let last = null; // the last value read, so "this bonus increases by 1 every 4 levels" knows what to grow
  let lastDice = null;
  let lastTimes = null;
  let lastResist = null; // the last resistance or damage reduction, and the last +N bonus, for "your cold resistance increases to 10"
  let lastSigned = null;
  let lastBonuses = []; // every bonus in the last sentence that had any, for "these bonuses increase"
  const startOf = (s) => num(new RegExp(`^at ${ORD} level`, 'i').exec(s)?.[1]) || null;
  let featureStart = null;

  for (const raw of sentences(clean)) {
    if (FILLER.test(raw)) continue;
    const at = startOf(raw);
    featureStart ??= at || 1;
    let s = raw;
    let m;
    let pendingTimes = false;
    const firstVal = vals.length;

    // Growth, in any order: "This bonus increases by +1 at 7th level and every 4 levels thereafter (to a maximum of +5)",
    // "At 5th level and every 2 levels thereafter, the damage increases by 1d6", "one additional time per day at 6th level".
    // "At 7th level, and again at 14th level, this bonus increases by +1": a step at each level named.
    const again = new RegExp(`^at ${ORD} level,? and (?:again )?at ${ORD} level,? (?:this|the) (?:bonus|penalty) increases by \\+?(\\d+)`, 'i').exec(s);
    if (again && last != null) {
      (vals[last].steps ||= []).push({ at: Number(again[1]), every: 100, by: Number(again[3]) }, { at: Number(again[2]), every: 100, by: Number(again[3]) });
      continue;
    }
    // "For each skald level beyond 1st, he can manifest his apparition 2 additional rounds per day": uses that grow every level.
    const eachLevel = new RegExp(`\\beach (?:[\\w-]+ )?level (?:beyond|after|above) ${ORD}`, 'i').exec(s);
    const extraUses = /\b(\d+|one|two|three|four) additional (?:rounds?|minutes?|times|uses)\b/i.exec(s);
    if (eachLevel && extraUses && lastTimes != null) {
      (vals[lastTimes].steps ||= []).push({ at: Number(eachLevel[1]) + 1, every: 1, by: num(extraUses[1]) });
      continue;
    }
    // "At 8th and 16th levels, the duration of this hex is extended by 1 round": the rounds said earlier grow at each.
    const longer = new RegExp(`^at ${ORD}(?: level)?,? and ${ORD} levels?,? the duration of (?:this|the) (?:hex|ability|effect) (?:is extended|increases) by (\\d+|one|two) rounds?`, 'i').exec(s);
    if (longer) {
      const k = lines.map((l) => /\b(\d+) rounds?\b/.test(l.text)).lastIndexOf(true);
      if (k >= 0) {
        const by = num(longer[3]);
        lines[k] = { ...lines[k], text: lines[k].text.replace(/\b(\d+) (rounds?)\b(?![\s\S]*\b\d+ rounds?\b)/, (all, n, w) => `{${add({ c: Number(n), steps: [{ at: Number(longer[1]), every: 100, by }, { at: Number(longer[2]), every: 100, by }] })}} ${w}`) };
        continue;
      }
    }
    const every = new RegExp(`every (\\w+) (?:[\\w-]+ )?levels?`, 'i').exec(s);
    const by = /\bincreases? (?:by )?(?:an additional |another |a further )?\+?(\d+d\d+|\d+|one|two)\b/i.exec(s)
      || /\bby (?:an additional |another )?\+?(\d+d\d+|\d+)\b/i.exec(s);
    const moreUses = /\b(?:one |an )?additional (?:time|use)s? (?:per|each) day\b/i.test(s);
    const unit = by && /^\s+(?:spell |caster )?(?:levels?|feet|foot|ft|rounds?|minutes?|hours?|squares?|miles?|steps?|size|categor)/i.test(s.slice(by.index + by[0].length));
    if (every && (by || moreUses) && !unit && /\b(increas\w*|additional|improv\w*|another)\b/i.test(s)) {
      const dice = !moreUses && /d/.test(by[1]);
      const target = moreUses ? lastTimes : dice ? lastDice : last;
      if (target != null) {
        const step = num(every[1]);
        const fromLevel = new RegExp(`at ${ORD} level,? and every`, 'i').exec(s);
        const beyond = new RegExp(`(?:beyond|after|above) ${ORD}`, 'i').exec(s);
        // "for every five wizard levels you possess" counts from the class's first level: +1 at 5th, 10th, 15th and 20th.
        const possess = new RegExp('levels? (?:you|he|she|it|they|the [\\w-]+) (?:possess(?:es)?|has|have)\\b', 'i').test(s) && !/\bthereafter\b/i.test(s);
        const from = fromLevel ? Number(fromLevel[1]) : beyond ? Number(beyond[1]) + step : possess ? step : (at || featureStart) + step;
        const grows = /\b(?:these|both|all|the) (?:bonuses|penalties)\b/i.test(s) && !moreUses && !dice && lastBonuses.length > 1 ? lastBonuses : [target];
        for (const g of grows) if (step) (vals[g].steps ||= []).push({ at: from, every: step, by: moreUses ? 1 : dice ? num(by[1].split('d')[0]) : num(by[1]) });
        const cap = /maximum (?:of |total of )?\+?(\d+)(?:d\d+)?/i.exec(s);
        if (cap) for (const g of grows) vals[g].max = Number(cap[1]);
        continue;
      }
    }
    // "The bonus increases to +3 at 8th level and to +4 at 10th level." / "At 8th level, the bleed damage increases to 1d6;
    // at 12th level, it increases to 1d8." Each clause can name its own level.
    if (/\b(?:increases?|improves?|becomes) (?:to )?[+–−-]?\d/i.test(s) && /\b(bonus|penalty|damage|dc|reduction|resistance|healing|bleed|dice|die|number|amount)\b/i.test(s)
      && !/\bto \+?\d+(?:d\d+)? (?:rounds?|minutes?|hours?|feet|ft|times|creatures|targets|squares)/i.test(s)) {
      const clauses = s.split(/;\s*|,? and (?=at \d)|,? and (?:to )?(?=\+?\d)|,? and (?=[^,;]*\bincreases? to\b)/i);
      const found = [];
      for (const c of clauses) {
        const v = /(?:to |becomes )?([+–−-]?)(\d+)(?:d(\d+))?/.exec(c.replace(new RegExp(`at ${ORD} level`, 'gi'), ''));
        const lv = new RegExp(`at ${ORD} level`, 'i').exec(c);
        if (v) found.push({ v: (/[–−-]/.test(v[1]) ? -1 : 1) * Number(v[2]), die: v[3] ? Number(v[3]) : null, at: lv ? Number(lv[1]) : at, c });
      }
      // Each clause grows what it names: "your cold resistance increases to 10 and natural armor bonus increases to +2".
      const targetOf = (x) => (x.die ? lastDice : /resistance|reduction|\bDR\b/i.test(x.c) && lastResist != null ? lastResist
        : /\b(bonus|penalty|armor)\b/i.test(x.c) && lastSigned != null ? lastSigned : last);
      if (found.length && found.every((x) => x.at && targetOf(x) != null)) {
        for (const x of found) (vals[targetOf(x)].to ||= []).push(x.die ? { at: x.at, v: x.v, die: x.die } : { at: x.at, v: x.v });
        continue;
      }
    }

    // DCs: "DC 10 + 1/2 the monk’s level + the monk’s Wisdom modifier" -> "DC {n}".
    s = s.replace(/\b(DC|difficulty class)( (?:equals?|equal to|of|is)| =|)? ?10 \+ ((?:[^.;,()]+?))(?=\)|\.|;|,| or | to | for |$)/gi, (all, dc, _, terms) => {
      const f = readTerms(terms);
      if (!f) return all;
      f.c += 10;
      return `DC {${add(f)}}`;
    });
    // "equal to 1/2 her class level", "equal to 3 + her Charisma modifier (minimum 1)".
    s = s.replace(/\ba (?:total )?number(?: of)? (?:times|rounds|minutes) (?:per|each) day equal to /gi, (all) => { pendingTimes = true; return all; });
    s = s.replace(new RegExp(`\\bequal (?:to )?((?:(?:\\d+|1/2|half|one-half|1/3|1/4|twice|${WHOSE}[\\w’'-]+)[^.;,()]*?)(?:\\s+(?:\\+|plus)\\s+[^.;,()]+?)*)(\\s*\\(minimum (?:of )?(\\d+)[^)]*\\))?(?=\\.|;|,|\\)| \\(| on | to | for | and | per | when | in | as |$)`, 'gi'), (all, terms, minText, min) => {
      const f = readTerms(terms);
      if (!f) return all;
      if (min) f.min = Number(min);
      const i = add(f);
      last = i;
      if (pendingTimes) { lastTimes = i; pendingTimes = false; }
      return `equal to {${i}}`;
    });
    s = s.replace(/\b(an?) ((?:\w+ )?)bonus equal to \{(\d+)\}/g, (all, a, type, i) => {
      vals[i].sign = true;
      return `a {${i}} ${type}bonus`;
    });
    // Dice: "+1d6 points of damage" grows later, so each gets a hole.
    s = s.replace(/(\+?)\b(\d+)d(\d+)\b/g, (all, plus, n, die) => {
      const i = add({ c: Number(n), die: Number(die) });
      lastDice = i;
      return `${plus}{${i}}`;
    });
    // "The damage is 1d6 at 4th level, and increases by 1d6 for every 2 levels thereafter (to a maximum of 9d6 at 20th
    // level)": a value and how it grows in one sentence.
    s = s.replace(new RegExp(`\\{(\\d+)\\}( at ${ORD} level)?,? and increases by (?:an additional )?\\{(\\d+)\\} (?:for )?every (\\w+) levels? thereafter(?: \\(to a maximum of \\{(\\d+)\\}(?: at ${ORD} level)?\\))?`, 'gi'),
      (all, a, atText, from, b, every, most) => {
        const step = num(every);
        const f = vals[a];
        if (!step || !f) return all;
        (f.steps ||= []).push({ at: Number(from || at || featureStart) + step, every: step, by: vals[b].c });
        if (most) f.max = vals[most].c;
        return `{${a}}`;
      });
    // Bonuses and penalties: "+2", "–1".
    s = s.replace(/(^|[\s(])([+–−-])(\d+)(?![\d/d])/g, (all, pre, sign, n) => {
      const i = add({ c: (sign === '+' ? 1 : -1) * Number(n), sign: true });
      last = i;
      lastSigned = i;
      return `${pre}{${i}}`;
    });
    s = s.replace(/\b(speed (?:increases|is increased) by |damage reduction |DR |resistance |gains? an? )(\d+)(?=[/ .,;-]| feet|$)/gi, (all, pre, n) => {
      const i = add({ c: Number(n) });
      last = i;
      if (/resistance|reduction|DR/i.test(pre)) lastResist = i;
      return `${pre}{${i}}`;
    });
    // "once per day at 1st level, plus one additional time per day for every three levels beyond 1st, to a maximum of
    // seven times per day": the uses and how they grow in one sentence.
    s = s.replace(new RegExp(`\\b(once|twice|three times|(\\d+) times) per day(?: at (?:1st|${ORD}) level)?,? plus (?:one|1) additional (?:time|use)s? per day (?:for every (\\w+) (?:[\\w-]+ )?levels?(?: attained| gained)? (?:beyond|after|above) ${ORD}(?: level)?|at ${ORD} level,? and (?:for )?every (\\w+) levels? thereafter)(?:,? \\(?to a maximum of (\\w+) times per day(?: at ${ORD} level)?\\)?)?(?: \\(\\d/day[^)]*\\))?`, 'gi'),
      (all, word, n, _start, every1, beyond, at2, every2, most) => {
        const step = num(every1 || every2);
        const f = { c: n ? Number(n) : num(word.split(' ')[0]) || 1, times: true, steps: [{ at: every1 ? Number(beyond) + step : Number(at2), every: step, by: 1 }] };
        if (most) f.max = num(most);
        lastTimes = add(f);
        return `{${lastTimes}} per day`;
      });
    // Uses per day: "once per day", "3 times per day".
    s = s.replace(/\b(once|twice|three times|(\d+) times)( per day| each day| a day)/gi, (all, word, n, rest) => {
      const i = add({ c: n ? Number(n) : num(word.split(' ')[0]) || 1, times: true });
      lastTimes = i;
      return `{${i}}${rest}`;
    });

    // "1 additional point of damage for every 2 levels": a plain number that grows gets a hole too.
    s = s.replace(/\b(\d+)(?= (?:additional |extra |more )?(?:points?|rounds?|minutes?|hours?|feet|foot|times|hit points|uses?|targets?|creatures?)\b[^{}.;]{0,60}?\b(?:for every|per) \w+ (?:[\w-]+ )?levels?)/g, (all, n) => `{${add({ c: Number(n) })}}`);
    // The multiplied number stands on its own, so "for every 2 levels" comes out of the text.
    s = s.replace(new RegExp(`(\\{(\\d+)\\}[^{}.;]{0,90}?)\\s*\\b(?:for every|per) (\\w+) ((?:[\\w-]+ )?)levels?(?: attained| gained)?(?: (?:beyond|after|above) ${ORD})?(?: (?:he|she|it|they|the [\\w-]+) (?:has |have )?(?:attained|gained|has|have|possesses|possess))?`, 'gi'), (all, before, i, word, middle, beyond) => {
      const fm = vals[i];
      if (fm.lv || fm.ab || fm.per || fm.die === undefined && fm.sign === undefined && fm.times === undefined && fm.c == null) return all;
      const step = num(word);
      // "10 feet per mesmerist level" multiplies by the level itself.
      const every = step || (/^[a-z-]+$/i.test(word) && !middle ? 1 : null);
      if (!every) return all;
      fm.per = { every, from: beyond ? Number(beyond) : 0 };
      return before;
    });
    // A bonus that always applies goes on the sheet as well as in the text.
    if ((m = BONUS.exec(s)) && !/\b(when|while|against|if|during|whenever|as long as|within|after|until|made to|that|who|whose|per)\b/i.test(m[4])
      && !/\b(when|while|if|whenever|as long as|with at least|during|each time|once per|as a (?:swift|move|standard|free|full-round|immediate) action|allies|ally|creatures?|targets?|foes?)\b/i.test(s.slice(0, m.index))) {
      const where = bonusTarget(m[4]);
      if (where) for (const stat of where) stats.push({ stat, type: (m[2] || 'untyped').toLowerCase().replace('natural armor', 'natural'), v: Number(m[1]), at });
    }
    // Speed, damage reduction and energy resistance that always apply.
    const sometimes = /\b(when|while|if|whenever|as long as|during|against|in (?:a|an|the) |for \d+ rounds?|for 1 (?:round|minute)|allies|ally|mount|companion|familiar|phantom|eidolon|creature's|summoned)\b/i;
    if (!sometimes.test(s)) {
      if ((m = /\b(?:base |land )?speed (?:increases|is increased) by \{(\d+)\}/i.exec(s)) || (m = /\bgains? an? \{(\d+)\}[- ]f(?:oo|ee)t (?:enhancement )?bonus to (?:his |her |its )?(?:base |land )?speed/i.exec(s))) {
        stats.push({ stat: 'speed', type: 'untyped', v: Number(m[1]), at });
      }
      if ((m = /\b(?:gains?|has) (?:damage reduction|DR) \{(\d+)\}\/(—|-|cold iron|[a-z]+)/i.exec(s))) stats.push({ stat: 'dr', type: m[2].replace('-', '—'), v: Number(m[1]), at });
      // "resistance 5 to cold, electricity, or fire" is the player's pick, so none is added.
      const pick = /\b(?:to|against) (?:acid|cold|electricity|fire|sonic),? (?:(?:acid|cold|electricity|fire|sonic),? )*or\b/i.test(s);
      if (!pick) for (const r of s.matchAll(/\b(acid|cold|electricity|fire|sonic) resistance \{(\d+)\}|\bresistance \{(\d+)\} (?:to|against) (acid|cold|electricity|fire|sonic)/gi)) {
        stats.push({ stat: `resist:${(r[1] || r[4]).toLowerCase()}`, type: 'untyped', v: Number(r[2] || r[3]), at });
      }
    }
    // Growth the reader didn't follow would leave wrong numbers, so that sentence keeps the book's words.
    if (/\{\d+\}/.test(s) && /\bthereafter\b|\b(?:beyond|after) \d+(?:st|nd|rd|th)\b|\bfor every \w+ (?:[\w-]+ )?levels?\b/i.test(s)) s = raw;
    const signedHere = vals.slice(firstVal).flatMap((v, k) => (v.sign ? [firstVal + k] : []));
    if (signedHere.length) lastBonuses = signedHere;
    lines.push(at ? { at, text: s } : { text: s });
  }

  // Lists of options (talents, hexes, revelations) and abilities you switch on don't give their bonuses all the time.
  const chosen = /(talents?|hexes|revelations?|deeds|discoveries|exploits|arcanas?|tricks|powers|mercies|stunts|options|spells|mysteries|bloodlines?|curses?|insights|graces|domains?|order|patron|spirits?)$/i.test(name.replace(/\s*\((Ex|Su|Sp)\)$/, ''));
  const switchedOn = /\bas an? (?:swift|move|standard|free|full-round|immediate) action\b|\btimes? per day\b|\brounds? per day\b|\bspends? (?:\d+|a|one) (?:point|use)|\bfor a number of rounds\b/i.test(clean);
  const out = { lines, vals, stats: chosen || switchedOn ? [] : stats };
  const skills = readClassSkills(clean);
  if (skills.add.length || skills.remove.length || skills.set) out.classSkills = skills;
  let m;
  if ((m = /(?:skill ranks? (?:per level|at each level)[^.]*?|number of skill ranks equal to )(\d+) \+ (?:his |her )?Int/i.exec(clean))) out.ranks = Number(m[1]);
  if (/\b(?:one|1) fewer spells? (?:slot )?(?:per day )?(?:of|at|for) each (?:spell )?level|one fewer spell per day of each level/i.test(clean)) out.fewerSpells = true;
  // Bonus feats: "gains a bonus feat at 1st level and every 6 levels thereafter", or named ones.
  const feats = [];
  for (const s of sentences(clean)) {
    if (!/\bbonus (?:combat |teamwork |metamagic |item creation |style )?feats?\b/i.test(s) || /\b(?:does not|doesn’t|instead of|replaces?|loses?)\b/i.test(s)) continue;
    if ((m = new RegExp(`at ${ORD} level,? and every (\\w+) levels? thereafter`, 'i').exec(s))) feats.push({ at: Number(m[1]), every: num(m[2]) });
    else if ((m = new RegExp(`at ${ORD}(?: level)?(?:,| and) ((?:${ORD}(?: level)?,? (?:and )?)+)`, 'i').exec(s))) {
      for (const l of [m[1], ...[...m[2].matchAll(/(\d+)(?:st|nd|rd|th)/g)].map((x) => x[1])]) feats.push({ at: Number(l) });
    } else if (/\bgains? (?:a|one|an additional) bonus (?:combat |teamwork |metamagic |item creation |style )?feat\b/i.test(s) || /\bas a bonus feat\b/i.test(s)) feats.push({ at: startOf(s) || featureStart || 1 });
  }
  if (feats.length) out.bonusFeats = feats;
  const named = [...clean.matchAll(/\bgains? ([A-Z][\w’'-]*(?: [A-Z(][\w’'()-]*)*) as a bonus feat/g)].map((x) => x[1]);
  if (named.length) out.featNames = named;
  return out;
}

const countAt = (list, level) => (list || []).reduce((n, b) => n + (level < b.at ? 0 : b.every ? 1 + Math.floor((level - b.at) / b.every) : 1), 0);

/**
 * A feature worked out for a class level: { text, numbers, bonuses, classSkills, ranks, bonusFeats, fewerSpells }.
 * text is its rules with the numbers filled in, leaving out the parts that come at higher levels; numbers says where
 * each filled-in number sits in text and what makes it up ({ at, value, parts }).
 */
export function featureAt(fx, level, mods = {}) {
  if (!fx) return null;
  const numbers = [];
  let length = 0;
  const fill = (t) => {
    let shift = 0;
    const out = t.replace(/\{(\d+)\}/g, (all, i, at) => {
      const v = show(fx.vals[i], level, mods);
      numbers.push({ at: length + at + shift, len: v.length, value: valueAt(fx.vals[i], level, mods), parts: valueParts(fx.vals[i], level, mods),
        ...(fx.vals[i]?.sign && { sign: true }), ...(fx.vals[i]?.die && { die: true }) });
      shift += v.length - all.length;
      return at === 0 ? v.charAt(0).toUpperCase() + v.slice(1) : v;
    });
    length += out.length + 1;
    return out;
  };
  // "5 round" reads "5 rounds" once a number has grown; each added s moves the numbers after it along.
  const added = [];
  const text = (fx.lines || []).filter((l) => !l.at || l.at <= level).map((l) => fill(l.text)).join(' ')
    .replace(/\b([2-9]|\d{2,}) (round|minute|hour|point|creature|target|use)\b(?!s)/g, (all, n, w, at) => {
      added.push(at + all.length);
      return `${n} ${w}s`;
    });
  for (const n of numbers) n.at += added.filter((p) => p <= n.at).length;
  const bonuses = (fx.stats || []).filter((b) => !b.at || b.at <= level)
    .map((b) => ({ stat: b.stat, type: b.type, value: valueAt(fx.vals[b.v], level, mods) }));
  return {
    text,
    numbers,
    bonuses,
    classSkills: fx.classSkills || null,
    ranks: fx.ranks ?? null,
    bonusFeats: countAt(fx.bonusFeats, level),
    featNames: fx.featNames || [],
    fewerSpells: Boolean(fx.fewerSpells),
  };
}

/** A feature's effects without its text, for the character creator: just what changes the numbers. Null if nothing does. */
export function numbersOnly(fx) {
  if (!fx || !(fx.stats?.length || fx.classSkills || fx.ranks != null || fx.bonusFeats || fx.featNames || fx.fewerSpells)) return null;
  const { lines, ...rest } = fx;
  return rest;
}
