// A build is everything the player picks in the creator.
// The server and the browser both check builds here, so the preview and the server always agree.
import { ABILITIES, KNOWLEDGES, SKILLS, computeCharacter } from './character.js';
import { CORE_RACES } from './races.js';

export const ALIGNMENTS = ['LG', 'NG', 'CG', 'LN', 'N', 'CN', 'LE', 'NE', 'CE'];
export const ITEM_CATEGORIES = ['weapon', 'armor', 'shield', 'gear'];
// Skills that come in kinds, like "Craft (alchemy)".
const SKILLS_WITH_KINDS = ['Craft', 'Perform', 'Profession'];

/** The levels where a class gets a bonus feat. */
export const bonusFeatLevels = (data) => (data.progression?.features || [])
  .filter((f) => /bonus feat/i.test(f.name)).map((f) => Number(f.level)).filter(Boolean);

/** Turns a class from the rules library into the numbers the character math needs. */
export function classFromEntry({ id, name, data = {} }) {
  return {
    id,
    name,
    hitDie: data.hitDie,
    bab: data.progression?.babProgression,
    saves: data.progression?.saves,
    classSkills: data.classSkills || [],
    skillRanksPerLevel: data.skillRanksPerLevel,
    prestige: data.category === 'prestige',
    bonusFeatLevels: bonusFeatLevels(data),
  };
}

/** Checks that a skill name is one the sheet knows, like "Stealth" or "Knowledge (arcana)". */
export function isKnownSkill(name) {
  const m = /^(.+?) \((.+)\)$/.exec(name);
  if (!m) return SKILLS.some((s) => s.name === name && s.name !== 'Knowledge');
  if (m[1] === 'Knowledge') return KNOWLEDGES.includes(m[2]);
  return SKILLS_WITH_KINDS.includes(m[1]) && m[2].trim().length > 0 && m[2].length <= 30;
}

const whole = (v) => Number.isInteger(v);
const totalLevels = (classes, track) =>
  classes.filter((c) => (c.track ?? 1) === track).reduce((s, c) => s + (Number(c.levels) || 0), 0);

/** Checks a gear item and returns a problem, or null if it's fine. */
function itemProblem(item, i) {
  const label = item?.name ? `“${item.name}”` : `Item ${i + 1}`;
  if (!item || typeof item.name !== 'string' || !item.name.trim()) return `Item ${i + 1} needs a name.`;
  if (item.name.length > 100) return `${label}: the name is too long.`;
  if (!ITEM_CATEGORIES.includes(item.category)) return `${label}: unknown kind of item.`;
  for (const key of ['armorBonus', 'armorCheck', 'enhancement']) {
    if (item[key] != null && (!whole(item[key]) || Math.abs(item[key]) > 20)) return `${label}: ${key} is out of range.`;
  }
  if (item.maxDex != null && (!whole(item.maxDex) || item.maxDex < 0 || item.maxDex > 20)) return `${label}: max Dex is out of range.`;
  if (item.damageDice != null && !/^\d{1,2}(d\d{1,3})?$/.test(item.damageDice)) return `${label}: damage should look like 1d8.`;
  if (item.crit != null && (typeof item.crit !== 'string' || item.crit.length > 12)) return `${label}: the critical is too long.`;
  if (item.attackAbility != null && !['str', 'dex'].includes(item.attackAbility)) return `${label}: attacks use Str or Dex.`;
  return null;
}

/** Checks a build and works out its sheet. Returns the problems found, which is empty if it can be saved. */
export function checkBuild(build, classesById, racesById = CORE_RACES) {
  const problems = [];
  const b = build || {};

  if (typeof b.name !== 'string' || !b.name.trim()) problems.push('Give your character a name.');
  else if (b.name.trim().length > 80) problems.push('The name must be 80 characters or fewer.');
  if (b.alignment && !ALIGNMENTS.includes(b.alignment)) problems.push('Unknown alignment.');

  const race = racesById[b.raceId];
  if (!race) problems.push('Choose a race.');
  else if (race.chooseBonus && !ABILITIES.includes(b.racialBonus)) problems.push(`${race.name}: choose an ability for the +2 racial bonus.`);

  const abilities = b.abilities || {};
  if (ABILITIES.some((ab) => !whole(abilities[ab]) || abilities[ab] < 1 || abilities[ab] > 40)) {
    problems.push('Every ability score must be a whole number from 1 to 40.');
  }

  const classes = Array.isArray(b.classes) ? b.classes : [];
  if (!classes.length) problems.push('Choose at least one class.');
  const seen = new Set();
  for (const c of classes) {
    const known = classesById[c?.id];
    if (!known) problems.push('One of the classes isn’t in the rules library.');
    else if (seen.has(c.id)) problems.push(`${known.name} is chosen twice.`);
    seen.add(c?.id);
    if (!whole(c?.levels) || c.levels < 1 || c.levels > 20) problems.push(`${known?.name || 'Each class'} needs 1 to 20 levels.`);
    if (![1, 2].includes(c?.track ?? 1) || (!b.gestalt && (c?.track ?? 1) !== 1)) problems.push('Only gestalt characters have a second set of classes.');
  }
  for (const track of [1, 2]) {
    if (totalLevels(classes, track) > 20) problems.push('A character can’t be higher than level 20.');
  }
  if (b.gestalt && classes.length && totalLevels(classes, 1) !== totalLevels(classes, 2)) {
    problems.push('Both sets of gestalt classes need the same total level.');
  }

  const skills = b.skills && typeof b.skills === 'object' ? b.skills : {};
  for (const [name, ranks] of Object.entries(skills)) {
    if (!isKnownSkill(name)) problems.push(`Unknown skill: ${name}.`);
    if (!whole(ranks) || ranks < 0) problems.push(`${name}: ranks must be a whole number.`);
  }

  const feats = Array.isArray(b.feats) ? b.feats : [];
  if (feats.some((f) => typeof f !== 'string') || new Set(feats).size !== feats.length) problems.push('Each feat can only be chosen once.');

  const items = Array.isArray(b.items) ? b.items : [];
  if (items.length > 50) problems.push('That’s too much gear (50 items at most).');
  items.forEach((item, i) => {
    const p = itemProblem(item, i);
    if (p) problems.push(p);
  });

  // Only work out the sheet once the basics are sound, so the math never sees bad data.
  if (problems.length) return { problems, sheet: null };

  const input = {
    raceId: b.raceId,
    race,
    racialBonus: race.chooseBonus ? b.racialBonus : null,
    abilities: Object.fromEntries(ABILITIES.map((ab) => [ab, abilities[ab]])),
    gestalt: Boolean(b.gestalt),
    classes: classes.map((c) => ({ ...classesById[c.id], levels: c.levels, track: c.track ?? 1 })),
    skills: Object.fromEntries(Object.entries(skills).filter(([, r]) => r > 0)),
    feats,
    items,
  };
  const sheet = computeCharacter(input);

  // The server won't save a build that spends more than it has.
  if (sheet.skillRanks.spent > sheet.skillRanks.available) {
    problems.push(`${sheet.skillRanks.spent} skill ranks spent, but only ${sheet.skillRanks.available} available.`);
  }
  for (const [name, ranks] of Object.entries(input.skills)) {
    if (ranks > sheet.level) problems.push(`${name}: ${ranks} ranks is more than your level (${sheet.level}).`);
  }
  if (sheet.featSlots.chosen > sheet.featSlots.available) {
    problems.push(`${sheet.featSlots.chosen} feats chosen, but only ${sheet.featSlots.available} available.`);
  }
  return { problems, sheet, input };
}
