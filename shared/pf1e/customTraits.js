// Traits added by hand, by the GM or the player: a campaign trait, a boon from the story, a house rule. Each can give
// bonuses (the same kinds worn gear gives), class skills and bonus feats, and the sheet counts them like anything else.
import { cleanBonuses, BONUS_STATS } from './homebrew.js';
import { describeBonuses } from './magic.js';
import { SKILLS } from './skillNames.js';
import { andList } from './words.js';

export const MAX_TRAITS = 20;
const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** Checks a list of traits. Returns { traits } or { problem }. */
export function cleanCustomTraits(raw) {
  if (raw == null) return { traits: [] };
  if (!Array.isArray(raw)) return { problem: 'The traits aren’t valid.' };
  if (raw.length > MAX_TRAITS) return { problem: `A character can have up to ${MAX_TRAITS} custom traits.` };
  const traits = [];
  for (const t of raw) {
    const name = text(t?.name, 60);
    if (!name) return { problem: 'Give each trait a name.' };
    const { bonuses, problem } = cleanBonuses(t.bonuses);
    if (problem) return { problem: `${name}: ${problem.replace('An item', 'A trait')}` };
    const classSkills = Array.isArray(t.classSkills) ? [...new Set(t.classSkills)] : [];
    if (classSkills.length > 6 || classSkills.some((s) => !SKILLS.includes(s))) return { problem: `${name}: pick up to 6 skills from the list.` };
    const bonusFeats = Number(t.bonusFeats || 0);
    if (!Number.isInteger(bonusFeats) || bonusFeats < 0 || bonusFeats > 5) return { problem: `${name}: bonus feats must be from 0 to 5.` };
    traits.push({ name, note: text(t.note, 300), bonuses, classSkills, bonusFeats });
  }
  return { traits };
}

/** What a trait gives, in a few words: "+2 Will, Intimidate and Perception as class skills, 1 bonus feat". */
export function describeTrait(t) {
  return [
    describeBonuses(t.bonuses || []),
    t.classSkills?.length ? `${andList(t.classSkills)} as class skill${t.classSkills.length === 1 ? '' : 's'}` : '',
    t.bonusFeats ? `${t.bonusFeats} bonus feat${t.bonusFeats === 1 ? '' : 's'}` : '',
  ].filter(Boolean).join(', ');
}

export { BONUS_STATS };
