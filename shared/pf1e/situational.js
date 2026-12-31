// Bonuses that only apply sometimes ("+3 on Will saves against fear", "+6 Survival to follow tracks") worked out into
// rolls and totals, so the sheet can show "Will save against fear +7" and roll it, instead of leaving the math to the
// player. Immunities in the same notes ("immune to all poisons") go on the sheet's defenses.

import { shownMath } from './sheetMath.js';

const SAVES = { Fortitude: 'fortitude', Reflex: 'reflex', Will: 'will' };
const SAVE_NAMES = { fortitude: 'Fort save', reflex: 'Ref save', will: 'Will save' };
const ABILITY = { Str: 'str', Dex: 'dex', Con: 'con', Int: 'int', Wis: 'wis', Cha: 'cha' };
const num = (s) => Number(String(s).replace('−', '-'));
// "fear (on top of halfling luck)" -> "fear"; "death effects, and Fortitude saves to …" -> "death effects".
const cleanWhat = (s) => s.replace(/\s*\([^)]*\)/g, '').split(/, and |; /)[0].replace(/\.$/, '').trim();
const words = (list) => list.split(/,\s*|\s+and\s+/).map((x) => x.trim()).filter(Boolean);

/** What a single note means as rolls, totals and immunities, given the sheet's numbers. */
export function workNote(text, s, source) {
  const rolls = [];
  const totals = [];
  const immune = [];
  // The base number's own math with this bonus on the end, for right-clicking the roll.
  const sm = s.math || {};
  const math = (base, baseLabel, total, n, when) => {
    const label = source ? `${source} (${when})` : when;
    return base ? shownMath(total, [...base.parts, [label, n]], base.note) : shownMath(total, [[baseLabel, total - n], [label, n]]);
  };
  const skillTotal = (name) => s.skills.find((k) => k.name === name && k.usable);
  // Saves: "+3 on Will saves against fear", "+2 racial bonus on saving throws against enchantment", "+4 Reflex and AC against traps".
  let m = /([+−-]\d+)(?: [a-z]+)?(?: bonus)? on (?:all )?(?:(Fortitude|Reflex|Will) )?(?:saves|saving throws) against ([^;]+)/i.exec(text);
  const trap = /([+−-]\d+) (Fortitude|Reflex|Will)( and AC)? against ([^;,]+)/.exec(text);
  if (m) {
    const n = num(m[1]);
    const what = cleanWhat(m[3]);
    for (const save of m[2] ? [SAVES[m[2]]] : ['fortitude', 'reflex', 'will']) {
      rolls.push({ label: `${SAVE_NAMES[save]} against ${what}`, total: s.saves[save] + n, math: math(sm.saves?.[save], SAVE_NAMES[save], s.saves[save] + n, n, `against ${what}`) });
    }
  } else if (trap) {
    const n = num(trap[1]);
    const what = cleanWhat(trap[4]);
    const save = SAVES[trap[2]];
    rolls.push({ label: `${SAVE_NAMES[save]} against ${what}`, total: s.saves[save] + n, math: math(sm.saves?.[save], SAVE_NAMES[save], s.saves[save] + n, n, `against ${what}`) });
    if (trap[3]) totals.push({ label: `AC against ${what}`, value: s.ac.total + n, math: math(sm.ac?.total, 'AC', s.ac.total + n, n, `against ${what}`) });
  }
  // Skills: "+6 Survival to follow tracks", "+2 Perception and Stealth in dim light", "+ Wis on Knowledge checks to identify creatures".
  m = /([+−-]\s?(?:\d+|Str|Dex|Con|Int|Wis|Cha)) (?:on )?([A-Z][A-Za-z]+(?: [A-Z][a-z]+)?(?: \([a-z ]+\))?(?: and [A-Z][a-z]+(?: [A-Z][a-z]+)?)?)(?: checks)? (to|with|in|while|when) ([^;]+)/.exec(text);
  if (m) {
    const ab = ABILITY[m[1].replace(/[+\s]/g, '')];
    const n = ab ? Math.max(0, s.abilities[ab].mod) : num(m[1].replace(/\s/g, ''));
    for (const name of words(m[2])) {
      const matches = name === 'Knowledge' ? s.skills.filter((k) => k.name.startsWith('Knowledge (') && k.usable) : [skillTotal(name)].filter(Boolean);
      const when = `${m[3]} ${cleanWhat(m[4])}`;
      for (const k of matches) rolls.push({ label: `${k.name} ${when}`, total: k.total + n, math: math(k.math, k.name, k.total + n, n, when) });
    }
  }
  // Attacks: "+1 on attack rolls against orcs and goblinoids".
  m = /([+−-]\d+) on attack rolls against ([^;]+)/.exec(text);
  if (m) {
    for (const a of s.attacks) {
      const n = num(m[1]);
      rolls.push({ label: `${a.name} against ${cleanWhat(m[2])}`, total: a.bonus + n, math: math(a.math?.attack, `${a.name} attack`, a.bonus + n, n, `against ${cleanWhat(m[2])}`) });
    }
  }
  // AC and CMD: "+4 dodge bonus to AC against giants", "+4 CMD against bull rush and trip".
  m = /([+−-]\d+) (?:[a-z]+ )?(?:bonus )?to AC against ([^;]+)/.exec(text);
  if (m) totals.push({ label: `AC against ${cleanWhat(m[2])}`, value: s.ac.total + num(m[1]), math: math(sm.ac?.total, 'AC', s.ac.total + num(m[1]), num(m[1]), `against ${cleanWhat(m[2])}`) });
  m = /([+−-]\d+) CMD against ([^;]+)/.exec(text);
  if (m) totals.push({ label: `CMD against ${cleanWhat(m[2])}`, value: s.cmd + num(m[1]), math: math(sm.cmd, 'CMD', s.cmd + num(m[1]), num(m[1]), `against ${cleanWhat(m[2])}`) });
  // Initiative: a ranger's favored terrain.
  m = /([+−-]\d+) initiative(?:, (.+?) there)?/.exec(text);
  if (m) {
    const where = /terrain/i.test(text) ? 'in favored terrain' : 'when it applies';
    rolls.push({ label: `Initiative ${where}`, total: s.initiative + num(m[1]), math: math(sm.initiative, 'Initiative', s.initiative + num(m[1]), num(m[1]), where) });
    // "+2 initiative, Knowledge (geography), Perception, Stealth and Survival there"
    for (const name of words(m[2] || '')) {
      const k = skillTotal(name);
      if (k) rolls.push({ label: `${k.name} ${where}`, total: k.total + num(m[1]), math: math(k.math, k.name, k.total + num(m[1]), num(m[1]), where) });
    }
  }
  // Immunities: "immune to all poisons", "immune to paralysis, phantasms and poison", "Immune to poison".
  for (const hit of text.matchAll(/immune to ([^;.]+)/gi)) {
    for (const w of words(hit[1].replace(/^all /, ''))) immune.push(w.replace(/^all /, '').replace(/^(poison|disease)s$/, '$1'));
  }
  return { rolls, totals, immune };
}

/** Every note worked out: the notes with their rolls and totals, and the immunities they give. */
export function workSituational(notes, s) {
  const immune = new Set();
  const worked = notes.map((n) => {
    const w = workNote(n.text, s, n.source);
    for (const i of w.immune) immune.add(i);
    return { ...n, ...(w.rolls.length && { rolls: w.rolls }), ...(w.totals.length && { totals: w.totals }) };
  });
  return { notes: worked, immune: [...immune] };
}
