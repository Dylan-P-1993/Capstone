// Numbers fixed by hand from the Show math popup, for when the app works one out wrong. Saved as
// { [key]: { by, why } }: how much to add and the reason. Each shows as a line in its number's math, so it's never hidden.
// A fixed ability score changes everything that uses it; any other fix changes only that one number.
import { workSituational } from './situational.js';

export const FIX_WORD = 'Fixed by hand';
/** The math line for a fix: "Fixed by hand: Belt counted twice". */
export const fixLabel = (why) => (why ? `${FIX_WORD}: ${why}` : FIX_WORD);
/** How much a key is fixed by: 0 if it isn't. */
export const fixBy = (fixes, key) => Number(fixes?.[key]?.by) || 0;

const signed = (n) => (n >= 0 ? `+${n}` : `${n}`);
// "+8/+3" moves every attack in the list; "1d8+4" gets a new number after its dice.
const shiftAttacks = (text, by) => String(text).replace(/([+-]\d+)/g, (n) => signed(Number(n) + by));
const shiftDamage = (text, total) => (text ? String(text).replace(/^(\d*d\d+)([+-]\d+)?/, (all, dice) => `${dice}${total ? signed(total) : ''}`) : text);
// Swim, climb and fly speeds, damage reduction and resistances live in text like "fly 60 ft.", "5/—" and "fire 10".
const listed = (text, find, total) => String(text || '').split(', ').map((p) => (find(p) ? p.replace(/\d+/, String(Math.max(0, total))) : p)).join(', ');

/**
 * Marks each target's math with its key, and applies the fix saved for it. A target is { key, holder, prop, add, pre }:
 * its math is holder[prop], add(by) changes the number itself, and pre means the fix was already worked in (ability scores).
 */
function fixNumbers(targets, fixes = {}) {
  for (const t of targets) {
    const mm = t.holder?.[t.prop];
    if (!mm) continue;
    const by = fixBy(fixes, t.key);
    // A copy, since two numbers can share one math (an unarmed strike and a flurry's damage).
    const next = { ...mm, parts: [...mm.parts], key: t.key };
    if (by) {
      next.fix = { by, why: fixes[t.key].why || '' };
      if (!t.pre) {
        next.total += by;
        next.parts.push([fixLabel(fixes[t.key].why), by]);
        t.add?.(by, next.total);
      }
    }
    t.holder[t.prop] = next;
  }
}

/** Every number on a character's sheet that can be fixed by hand. */
function sheetTargets(s) {
  const m = s.math || (s.math = {});
  const t = [];
  const add = (key, holder, prop, fn, pre) => t.push({ key, holder, prop, add: fn, pre });
  for (const ab of Object.keys(s.abilities || {})) add(`ability:${ab}`, s.abilities[ab], 'math', null, true);
  add('hp.max', m, 'hp', (by) => {
    if (s.hp.current === s.hp.max) s.hp.current += by;
    s.hp.max += by;
    s.hp.current = Math.min(s.hp.current, s.hp.max);
  });
  for (const k of ['total', 'touch', 'flatFooted']) add(`ac.${k}`, m.ac, k, (by) => { s.ac[k] += by; });
  for (const k of ['initiative', 'bab', 'cmb', 'cmd', 'speed']) add(k, m, k, (by) => { s[k] += by; });
  for (const sv of ['fortitude', 'reflex', 'will']) add(`saves.${sv}`, m.saves, sv, (by) => { s.saves[sv] += by; });
  add('skillRanks', m, 'skillRanks', (by) => { s.skillRanks.available += by; });
  add('featSlots', m, 'featSlots', (by) => { s.featSlots.available += by; });
  add('spellResistance', m, 'spellResistance', (by) => { s.defenses.spellResistance = Math.max(0, (s.defenses.spellResistance || 0) + by) || null; });
  for (const k of s.skills || []) add(`skill:${k.name}`, k, 'math', (by) => { k.total += by; });
  for (const kind of Object.keys(m.otherSpeeds || {})) {
    add(`speed:${kind}`, m.otherSpeeds, kind, (by, total) => {
      s.otherSpeeds = s.otherSpeeds.map((x) => (x.split(' ')[0] === kind ? x.replace(/\d+/, String(Math.max(0, total))) : x));
    });
  }
  for (const type of Object.keys(m.dr || {})) add(`dr:${type}`, m.dr, type, (by, total) => { s.defenses.dr = listed(s.defenses.dr, (p) => p.endsWith(`/${type}`), total); });
  for (const type of Object.keys(m.resist || {})) add(`resist:${type}`, m.resist, type, (by, total) => { s.defenses.resist = listed(s.defenses.resist, (p) => p.startsWith(`${type} `), total); });
  for (const a of s.attacks || []) {
    const name = a.label || a.name;
    add(`attack:${name}:attack`, a.math, 'attack', (by) => { a.bonus += by; a.attacks = shiftAttacks(a.attacks, by); });
    add(`attack:${name}:damage`, a.math, 'damage', (by, total) => { a.damage = shiftDamage(a.damage, total); });
  }
  for (const sp of s.spells || []) {
    const id = sp.classId;
    add(`spell:${id}:casterLevel`, sp.math, 'casterLevel', (by) => { sp.casterLevel += by; });
    add(`spell:${id}:concentration`, sp.math, 'concentration', (by) => { sp.concentration += by; });
    add(`spell:${id}:dc`, sp.math, 'dc', (by) => { sp.dcBase += by; });
    for (const lvl of sp.levels || []) {
      add(`spell:${id}:${lvl.level}:dc`, lvl, 'dcMath', (by) => { lvl.dc += by; });
      add(`spell:${id}:${lvl.level}:slots`, lvl, 'slotsMath', (by) => {
        lvl.slots = Math.max(0, lvl.slots + by);
        lvl.left = Math.max(0, (sp.spontaneous ? lvl.slots : lvl.prepared) - lvl.used);
      });
    }
  }
  for (const d of s.daily || []) {
    add(`daily:${d.key}`, d, 'math', (by) => {
      d.max = Math.max(0, d.max + by);
      d.used = Math.min(d.used, d.max);
    });
  }
  if (s.mythic) add('mythic.power', s.mythic, 'powerMath', (by) => { s.mythic.powerMax = Math.max(0, s.mythic.powerMax + by); });
  return t;
}

/**
 * Puts the hand fixes on a finished character sheet, and marks every number that can be fixed with its key. Ability
 * score fixes are worked in by computeCharacter, so they change everything that uses the score.
 */
export function applyFixes(s, fixes = {}) {
  // The base of a spell DC moves every level's DC with it.
  for (const sp of s.spells || []) {
    const by = fixBy(fixes, `spell:${sp.classId}:dc`);
    if (!by) continue;
    for (const lvl of sp.levels || []) {
      lvl.dc += by;
      lvl.dcMath = { ...lvl.dcMath, total: lvl.dcMath.total + by, parts: [...lvl.dcMath.parts, [fixLabel(fixes[`spell:${sp.classId}:dc`].why), by]] };
    }
  }
  fixNumbers(sheetTargets(s), fixes);
  // What's worked out from these numbers follows them: hit points now, picks left, daily uses on actions, situational rolls.
  if (s.math?.hpCurrent) s.math.hpCurrent = { ...s.math.hpCurrent, total: s.hp.current, parts: [['Maximum hit points', s.hp.max], ...(s.hp.current !== s.hp.max ? [['Damage taken', s.hp.current - s.hp.max]] : [])] };
  if (s.math?.featsLeft) s.math.featsLeft = { total: s.featSlots.available - s.featSlots.chosen, parts: [['Feats available', s.featSlots.available], ['Feats chosen', -s.featSlots.chosen]].filter(([, v]) => v) };
  if (s.math?.skillRanksLeft) s.math.skillRanksLeft = { total: s.skillRanks.available - s.skillRanks.spent, parts: [['Ranks available', s.skillRanks.available], ['Ranks spent', -s.skillRanks.spent]].filter(([, v]) => v) };
  for (const a of s.actions || []) {
    const d = a.daily && (s.daily || []).find((x) => x.key === a.daily.key);
    if (d) a.daily = { ...a.daily, max: d.max, left: d.max - d.used };
  }
  if (s.situational?.length) s.situational = workSituational(s.situational, s).notes;
  return s;
}

/** The same for a companion's sheet. */
export function applyCompanionFixes(c, fixes = {}) {
  const m = c.math || (c.math = {});
  const t = [];
  const add = (key, holder, prop, fn, pre) => t.push({ key, holder, prop, add: fn, pre });
  for (const ab of Object.keys(m.abilities || {})) add(`ability:${ab}`, m.abilities, ab, null, true);
  add('hp.max', m, 'hp', (by) => {
    if (c.hp.current === c.hp.max) c.hp.current += by;
    c.hp.max += by;
    c.hp.current = Math.min(c.hp.current, c.hp.max);
  });
  for (const k of ['total', 'touch', 'flatFooted']) add(`ac.${k}`, m.ac, k, (by) => { c.ac[k] += by; });
  for (const k of ['initiative', 'bab', 'cmb', 'cmd']) add(k, m, k, (by) => { c[k] += by; });
  for (const sv of ['fortitude', 'reflex', 'will']) add(`saves.${sv}`, m.saves, sv, (by) => { c.saves[sv] += by; });
  add('skillRanks', m, 'skillRanks', (by) => { c.skillRanks.available += by; });
  add('sr', m, 'sr', (by) => { c.defenses.sr = Math.max(0, (c.defenses.sr || 0) + by) || null; });
  for (const k of c.skills || []) add(`skill:${k.name}`, k, 'math', (by) => { k.total += by; });
  // Its land speed is the bare "30 ft." at the front of its speed line.
  for (const kind of Object.keys(m.speeds || {})) {
    add(`speed:${kind}`, m.speeds, kind, (by, total) => { c.speed = listed(c.speed, (p) => (kind === 'land' ? /^\d/.test(p) : p.split(' ')[0] === kind), total); });
  }
  for (const type of Object.keys(m.dr || {})) add(`dr:${type}`, m.dr, type, (by, total) => { c.defenses.dr = listed(c.defenses.dr, (p) => p.endsWith(`/${type}`), total); });
  for (const type of Object.keys(m.resist || {})) add(`resist:${type}`, m.resist, type, (by, total) => { c.defenses.resist = listed(c.defenses.resist, (p) => p.startsWith(`${type} `), total); });
  for (const a of c.attacks || []) {
    add(`attack:${a.name}:attack`, a.math, 'attack', (by) => { a.bonus += by; a.text = a.text.replace(/ ([+-]\d+)/, (all, n) => ` ${signed(Number(n) + by)}`); });
    add(`attack:${a.name}:damage`, a.math, 'damage', (by, total) => {
      const was = a.damage;
      a.damage = shiftDamage(a.damage, total);
      a.text = a.text.replace(was, a.damage);
    });
  }
  fixNumbers(t, fixes);
  return c;
}

/** The math on a sheet with this key, or null: the numbers a fix can be saved for. */
export function fixableMath(o, key) {
  if (!o || typeof o !== 'object') return null;
  if (o.key === key && Array.isArray(o.parts)) return o;
  for (const v of Object.values(o)) {
    const hit = fixableMath(v, key);
    if (hit) return hit;
  }
  return null;
}

/**
 * The fixes after setting one number to total, given its math as the sheet shows it now: { fixes, problem }.
 * A total that matches the app's own number takes the fix away.
 */
export function setFix(fixes = {}, math, total, why = '') {
  const n = Number(total);
  if (!Number.isInteger(n) || Math.abs(n) > 100000) return { problem: 'The number must be a whole number' };
  const reason = String(why || '').trim().slice(0, 80);
  const worked = math.total - (math.fix?.by || 0);
  const next = { ...fixes };
  if (n === worked) delete next[math.key];
  else next[math.key] = { by: n - worked, ...(reason && { why: reason }) };
  return { fixes: next };
}
