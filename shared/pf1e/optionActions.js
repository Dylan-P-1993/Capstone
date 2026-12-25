// Picked class options you switch on in play, as actions: a warpriest's blessings and a shifter's minor forms. What
// their text gives (bonuses, extra damage, senses, notes) goes into the numbers while they're on (see plainBonuses.js).
import { readPlainBonuses } from './plainBonuses.js';

const slug = (s) => String(s).toLowerCase().replace(/[’']/g, '').replace(/\([^)]*\)/g, '').trim().replace(/[^a-z0-9]+/g, '-');
const sentence = (t) => (String(t).replace(/^At \d+\w* level,\s*/i, '').match(/^[^.]*\./) || [String(t)])[0].trim();

/** What a text gives, as an action's bonuses, dice and grants. */
function fromText(text, from, lv) {
  const r = readPlainBonuses(text, from, lv);
  return {
    bonuses: r.bonuses,
    ...(r.dice.length && { dice: r.dice.join(' + ') }),
    ...((r.senses.length || r.speeds.length || r.situational.length) && { grants: { senses: r.senses, speeds: r.speeds, situational: r.situational, from } }),
  };
}

/**
 * A warpriest's blessings: each minor (and from 10th level, major) blessing is an action that spends a use of
 * Blessings and lasts 1 minute when its text says so; one given to an ally can be shared. picks: [{ name, text }].
 */
export function blessingActions(cls, picks) {
  return picks.map((p) => {
    const name = p.name.replace(/\s*\((minor|major)\)\s*$/i, '');
    const minute = /\b(?:for (?:the next )?1 minute|for 1 minute|lasts? 1 minute)\b/i.test(p.text);
    return {
      key: `bl-${slug(name)}`, name, from: cls.name, classId: cls.id, daily: 'Blessings',
      ...(minute ? { rounds: 10 } : { instant: true }),
      ...(/\ban ally\b|\bone ally\b|\btouch an ally\b/i.test(p.text) && { party: true }),
      ...fromText(p.text, name, cls.levels),
      note: sentence(p.text),
    };
  });
}

/**
 * A shifter's minor forms: one action, pick the aspect; it spends a minute of Shifter Aspect and lasts 1 minute.
 * picks: [{ name, text }] with each aspect's worked-out text.
 */
export function aspectActions(cls, picks) {
  const options = picks.map((p) => {
    const minor = (/Minor Form\s*:\s*(.*?)(?:Major Form\s*:|$)/i.exec(p.text)?.[1] || '').trim();
    const got = fromText(minor, `${p.name} minor form`, cls.levels);
    return { value: slug(p.name), label: p.name, bonuses: got.bonuses, ...(got.grants && { grants: got.grants }), ...(got.dice && { dice: got.dice }), note: sentence(minor) };
  }).filter((o) => o.note);
  if (!options.length) return [];
  return [{ key: 'minor-form', name: 'Minor form', from: cls.name, classId: cls.id, daily: 'Shifter Aspect', rounds: 10, options,
    note: 'each start is 1 minute (10 rounds) of shifter aspect' }];
}
