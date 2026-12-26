// A monk's or ninja's ki pool, so the sheet keeps track of it: ki strike works while at least 1 point is left, and what
// ki is spent on (an extra attack, more speed, +4 dodge AC, wholeness of body, ki powers and ninja tricks) are actions
// that spend points and put what they give into the numbers.
import { readPlainBonuses } from './plainBonuses.js';

const b = (stat, type, value) => ({ stat, type, value });
const slug = (s) => String(s).toLowerCase().replace(/[’']/g, '').replace(/\([^)]*\)/g, '').trim().replace(/[^a-z0-9]+/g, '-');
const WORD = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
const KI_CLASSES = { monk: 4, 'monk-unchained': 3, ninja: 2 };

/** The class level a ki class's pool comes at, or null for a class without one. */
export const kiPoolLevel = (cls) => KI_CLASSES[String(cls.id).split('/').pop()] ?? null;

/** What ki strike lets unarmed strikes count as at a monk level, for damage reduction. */
export function kiStrike(lv, first = 4) {
  if (lv < first) return null;
  return ['magic', lv >= 7 && 'cold iron and silver', lv >= 10 && 'lawful', lv >= 16 && 'adamantine'].filter(Boolean);
}

/**
 * The ki uses a class gives by itself. cls: { id, name, levels }; gone: the class features its archetypes replace
 * (base names). Each is an action that spends ki points.
 */
export function kiActions(cls, gone = []) {
  const kind = String(cls.id).split('/').pop();
  const at = KI_CLASSES[kind];
  const lv = cls.levels;
  if (at == null || lv < at || gone.some((g) => g.startsWith('ki pool'))) return [];
  const has = (name, level) => lv >= level && !gone.includes(name);
  const act = (key, name, more) => ({ key: `ki-${key}`, name, from: cls.name, classId: cls.id, daily: 'Ki Pool', cost: 1, ...more });
  const out = [];
  if (kind === 'ninja') {
    out.push(
      act('extra-attack', 'Ki: extra attack', { untilTurn: true, bonuses: [b('extra-attack', 'ki', 1)], note: 'a swift action: one more attack at your best bonus on this full attack' }),
      act('speed', 'Ki: speed', { rounds: 1, bonuses: [b('speed', 'untyped', 20)], note: 'a swift action: +20 feet of speed for 1 round' }),
      act('stealth', 'Ki: stealth', { rounds: 1, bonuses: [b('skill:Stealth', 'insight', 4)], note: 'a swift action: +4 insight on Stealth for 1 round' }),
    );
    return out;
  }
  out.push(act('extra-attack', 'Ki: extra attack', { untilTurn: true, bonuses: [b('flurry-attack', 'ki', 1)], note: 'a swift action: one more attack at your best bonus on this flurry of blows' }));
  if (kind === 'monk-unchained') return out;
  out.push(
    act('speed', 'Ki: speed', { rounds: 1, bonuses: [b('speed', 'untyped', 20)], note: 'a swift action: +20 feet of speed for 1 round' }),
    act('dodge', 'Ki: dodge', { rounds: 1, bonuses: [b('ac', 'dodge', 4)], note: 'a swift action: +4 dodge AC for 1 round' }),
  );
  if (has('high jump', 5)) out.push(act('high-jump', 'High jump', { rounds: 1, situational: [['skills', '+20 Acrobatics to jump', 'High jump']], note: 'a swift action: +20 on Acrobatics checks to jump for 1 round' }));
  if (has('wholeness of body', 7)) out.push(act('wholeness-of-body', 'Wholeness of body', { cost: 2, instant: true, heal: lv, note: `a standard action: heal ${lv} hit points` }));
  if (has('abundant step', 12)) out.push(act('abundant-step', 'Abundant step', { cost: 2, instant: true, note: `a move action: dimension door (caster level ${lv}), alone` }));
  if (has('empty body', 19)) out.push(act('empty-body', 'Empty body', { cost: 3, rounds: 10, note: 'a move action: ethereal for 1 minute, as etherealness, alone' }));
  return out;
}

// "spending 1 point from his ki pool", "consumes 3 points from the monk's ki pool", "spend 1 ki point".
const SPEND = /\b(?:spend(?:s|ing)?|expend(?:s|ing)?|consum(?:e|es|ing)|using)\s+(\d+|one|two|three|four|five|six)\s+(?:points?\s+(?:from|of)\s+(?:his|her|their|its|the\s+[\w’']+)\s+ki(?:\s+pool)?|ki\s+points?)/i;

/**
 * Ki powers and ninja tricks picked that spend ki: each is an action that spends its points; what it gives for a while
 * (a +4 dodge bonus until your next turn, 30 more feet of speed for 1 minute) goes into the numbers, and healing is
 * rolled. picks: [{ name, text }] with each option's worked-out text. taken: action keys already made.
 */
export function kiOptionActions(cls, picks, taken = []) {
  const lv = cls.levels;
  return picks.flatMap((p) => {
    const t = String(p.text || '');
    const m = SPEND.exec(t);
    if (!m) return [];
    const key = `ki-${slug(p.name)}`;
    if (taken.includes(key)) return [];
    const cost = WORD[m[1].toLowerCase()] ?? Number(m[1]);
    // From the sentence that spends the ki on.
    const from = t.slice(t.lastIndexOf('.', m.index) + 1).trim();
    const sentence = (from.match(/^[^.]*\./) || [from])[0].trim();
    const rounds = /until the end of (?:his|her|their) next turn|for 1 round\b/i.test(from) ? 1
      : /for 1 minute|for one minute/i.test(from) ? 10
        : /for a number of rounds equal to (?:his|her|their|the monk['’]s) (?:monk |ninja )?level/i.test(from) ? lv
          : (/\bfor (\d+) rounds\b/i.exec(from) || [])[1] ? Number(/\bfor (\d+) rounds\b/i.exec(from)[1]) : 0;
    const heal = /\bheal (?:an amount of damage|a number of hit points(?: of damage)?|damage) equal to (\d+d\d+)?\s*(?:\+\s*)?(?:his|her|their) (?:monk |ninja )?level/i.exec(from);
    const a = { key, name: p.name, from: cls.name, classId: cls.id, daily: 'Ki Pool', cost, note: sentence };
    if (heal) return [{ ...a, instant: true, heal: heal[1] ? `${heal[1]}+${lv}` : lv }];
    if (!rounds) return [{ ...a, instant: true }];
    const got = readPlainBonuses(from, p.name, lv);
    return [{
      ...a, ...(rounds === 1 && /until the end of/i.test(from) ? { untilTurn: true } : { rounds }),
      bonuses: got.bonuses,
      ...(got.dice.length && { dice: got.dice.join(' + ') }),
      ...((got.senses.length || got.speeds.length || got.situational.length) && { grants: { senses: got.senses, speeds: got.speeds, situational: got.situational, from: p.name } }),
    }];
  });
}
