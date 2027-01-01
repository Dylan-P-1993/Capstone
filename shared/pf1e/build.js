// A build is everything the player picks in the creator.
// The server and the browser both check builds here, so the preview and the server always agree.
import { SPELL_STATS } from './magic.js';
import { WEAPONS } from './equipment.js';
import { ABILITIES, KNOWLEDGES, SKILLS, computeCharacter } from './character.js';
import { RACES } from './races.js';
import { raceOptionProblems, raceWithOptions } from './racialTraits.js';
import { isMaterialFor } from './materials.js';
import { READY, SLOT_KINDS, spotsFor } from './slots.js';
import { archetypeProblems } from './archetypes.js';
import { classOptionProblems, withFeatPicks } from './classOptions.js';
import { featChoice, featLimitProblems, repeatable, SPELL_SCHOOLS } from './feats.js';
import { WEAPON_GROUP_NAMES } from './equipment.js';
import { cleanMythic, mythicProblems } from './mythic.js';
import { USABLE_ITEMS } from './items.js';
import { cleanBonuses, cleanUse } from './homebrew.js';
import { aOrAn, countOf, featLabel } from './words.js';
import { cleanCustomTraits } from './customTraits.js';

export const ALIGNMENTS = ['LG', 'NG', 'CG', 'LN', 'N', 'CN', 'LE', 'NE', 'CE'];
export const ITEM_CATEGORIES = ['weapon', 'armor', 'shield', 'gear'];
// Skills that come in kinds, like "Craft (alchemy)".
const SKILLS_WITH_KINDS = ['Craft', 'Perform', 'Profession'];

// Classes whose table lists their bonus feats only the first time, with every level they really come at.
const FEAT_LEVELS = {
  // The cavalier’s tactician is a teamwork feat at 1st.
  cavalier: [1, 6, 12, 18], brawler: [2, 5, 8, 11, 14, 17, 20], hunter: [3, 6, 9, 12, 15, 18], swashbuckler: [4, 8, 12, 16, 20], warpriest: [3, 6, 9, 12, 15, 18],
};

/** The levels where a class gets a bonus feat, teamwork and bloodline feats included. */
export const bonusFeatLevels = (data, id = '') => FEAT_LEVELS[id.split('/').pop()] || (data.progression?.features || [])
  .filter((f) => /bonus (?:combat )?feat|combat style feat|teamwork feat|bloodline feat/i.test(f.name)).map((f) => Number(f.level)).filter(Boolean);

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
    bonusFeatLevels: bonusFeatLevels(data, id),
    spellStat: data.progression?.spellStat?.toLowerCase() || SPELL_STATS[id] || null,
    spellsPerDay: data.progression?.spellsPerDay && Object.keys(data.progression.spellsPerDay).length
      ? data.progression.spellsPerDay : null,
  };
}

const cleanDeity = (d) => {
  if (!d || typeof d !== 'object') return null;
  const name = typeof d.name === 'string' ? d.name.trim().slice(0, 60) : '';
  const weapon = WEAPONS.some((w) => w.name === d.weapon) ? d.weapon : null;
  return name || weapon ? { name, weapon } : null;
};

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
  if (item.quantity != null && (!whole(item.quantity) || item.quantity < 1 || item.quantity > 9999)) return `${label}: carry from 1 to 9,999.`;
  if (item.charges != null && (!whole(item.charges) || item.charges < 0 || item.charges > 50)) return `${label}: charges must be from 0 to 50.`;
  if (item.useId != null && !(item.useId in USABLE_ITEMS)) return `${label}: unknown usable item.`;
  if (item.description != null && (typeof item.description !== 'string' || item.description.length > 2000)) return `${label}: the description is too long.`;
  if (!isMaterialFor(item.material, item.category)) return `${label}: it can’t be made of that.`;
  if (item.slot != null && !(item.slot in SLOT_KINDS) && item.slot !== 'armor' && item.slot !== 'shield') return `${label}: unknown slot.`;
  if (item.wornAt != null && !spotsFor(item).includes(item.wornAt) && !(item.wornAt === READY && item.category === 'weapon')) return `${label}: it can’t be worn there.`;
  const bonuses = cleanBonuses(item.bonuses);
  if (bonuses.problem) return `${label}: ${bonuses.problem}`;
  const use = cleanUse(item.customUse);
  if (use.problem) return `${label}: ${use.problem}`;
  return null;
}

/** Checks a build and works out its sheet. Returns the problems found, which is empty if it can be saved. */
export function checkBuild(build, classesById, racesById = RACES) {
  const problems = [];
  const b = build || {};

  if (typeof b.name !== 'string' || !b.name.trim()) problems.push('Give your character a name.');
  else if (b.name.trim().length > 80) problems.push('The name must be 80 characters or fewer.');
  if (b.alignment && !ALIGNMENTS.includes(b.alignment)) problems.push('Unknown alignment.');

  const raceChoices = b.choices && typeof b.choices === 'object' ? b.choices : {};
  // The race as it is after alternate racial traits, which can take away picks like Obsessive or Multitalented.
  const race = racesById[b.raceId] && raceWithOptions(racesById[b.raceId], b.raceId, raceChoices);
  if (!race) problems.push('Choose a race.');
  else {
    if (race.chooseBonus && !ABILITIES.includes(b.racialBonus)) problems.push(`${race.name}: choose an ability for the +2 racial bonus.`);
    problems.push(...raceOptionProblems(b.raceId, raceChoices));
    if (race.secondBonus && raceChoices.racialBonus2 === b.racialBonus) problems.push('Dual Talent: pick two different abilities.');
  }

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

  // Feats are ids, or { id, choice } for feats like Skill Focus that can be taken again with a different choice.
  const feats = (Array.isArray(b.feats) ? b.feats : []).map((f) => (typeof f === 'string' ? { id: f, choice: '' } : f));
  if (feats.some((f) => !f || typeof f.id !== 'string' || typeof (f.choice ?? '') !== 'string')) problems.push('A feat is missing its id.');
  else {
    // Feats the rules let you take again, like Extra Hex, can be in the list more than once.
    const keys = feats.filter((f) => !(repeatable(f.id) && !featChoice(f.id))).map((f) => `${f.id}|${f.choice || ''}`);
    if (new Set(keys).size !== keys.length) problems.push('Each feat can only be chosen once (or once per choice).');
    // Some can be taken again only so often, like Extra Summons once every 5 summoner levels.
    problems.push(...featLimitProblems(feats, classes));
    for (const f of feats) {
      const kind = featChoice(f.id);
      const choice = f.choice || '';
      if (kind && !choice) problems.push(`${featLabel(f.id)}: choose ${aOrAn(kind)} ${kind}.`);
      if (kind === 'skill' && choice && !isKnownSkill(choice)) problems.push(`${featLabel(f.id)}: unknown skill ${choice}.`);
      if (kind === 'weapon' && choice.length > 60) problems.push(`${featLabel(f.id)}: that weapon name is too long.`);
      if (kind === 'school' && choice && !SPELL_SCHOOLS.includes(choice)) problems.push(`${featLabel(f.id)}: unknown school.`);
      if (kind === 'spell' && choice.length > 60) problems.push(`${featLabel(f.id)}: that spell name is too long.`);
      if (!kind && choice) problems.push(`${featLabel(f.id)} doesn’t take a choice.`);
    }
  }

  // Choices: favored classes, race skill picks and fighter weapon training groups.
  const choices = b.choices && typeof b.choices === 'object' && !Array.isArray(b.choices) ? b.choices : {};
  const favored = Array.isArray(choices.favored) ? choices.favored : [];
  if (race && favored.length > (race.favoredClasses || 1)) problems.push(`${aOrAn(race.name) === 'an' ? 'An' : 'A'} ${race.name} has ${race.favoredClasses || 1} favored class${race.favoredClasses > 1 ? 'es' : ''}.`);
  for (const f of favored) {
    if (!classes.some((c) => c?.id === f?.classId)) problems.push('A favored class must be one of your classes.');
    if (!['hp', 'skill'].includes(f?.bonus)) problems.push('A favored class gives +1 HP or +1 skill rank each level.');
  }
  if (new Set(favored.map((f) => f?.classId)).size !== favored.length) problems.push('Each favored class can only be chosen once.');
  const raceSkills = Array.isArray(choices.raceSkills) ? choices.raceSkills : [];
  const pick = race?.skillChoices;
  if (raceSkills.length > (pick?.count || 0)) problems.push(`${race?.name || 'This race'} doesn’t get that many skill picks.`);
  for (const name of raceSkills) {
    if (typeof name !== 'string' || !isKnownSkill(name)) problems.push(`Unknown skill: ${name}.`);
    else if (pick?.kinds && !pick.kinds.some((k) => name.startsWith(`${k} (`))) problems.push(`${pick.label} must be a ${pick.kinds.join(' or ')} skill.`);
  }
  if (new Set(raceSkills).size !== raceSkills.length) problems.push('Pick different skills.');
  if (choices.raceSkillFocus != null && (!race?.skillFocusChoice || !isKnownSkill(choices.raceSkillFocus))) problems.push('That racial Skill Focus choice isn’t valid.');
  // Archetypes: { classId: [archetype ids] }, checked against each class's list (see archetypes.js).
  problems.push(...archetypeProblems(classes.map((c) => ({ ...classesById[c?.id], id: c?.id })).filter((c) => c.name), choices));
  // Class choices: { classId: { groupKey: [option ids] } }, checked against each class's options (see classOptions.js).
  problems.push(...classOptionProblems(withFeatPicks(classes.map((c) => ({ ...classesById[c?.id], id: c?.id, levels: c?.levels })).filter((c) => c.name), feats), choices));
  const groups = Array.isArray(choices.weaponTraining) ? choices.weaponTraining : [];
  if (groups.some((g) => !(g in WEAPON_GROUP_NAMES)) || new Set(groups).size !== groups.length) problems.push('Weapon training groups must be different known groups.');

  const items = Array.isArray(b.items) ? b.items : [];
  if (items.length > 100) problems.push('That’s too much gear (100 items at most).');
  items.forEach((item, i) => {
    const p = itemProblem(item, i);
    if (p) problems.push(p);
  });

  // Only work out the sheet once the basics are sound, so the math never sees bad data.
  if (problems.length) return { problems, sheet: null };

  const input = {
    raceId: b.raceId,
    race: racesById[b.raceId],
    racialBonus: race.chooseBonus ? b.racialBonus : null,
    abilities: Object.fromEntries(ABILITIES.map((ab) => [ab, abilities[ab]])),
    gestalt: Boolean(b.gestalt),
    classes: classes.map((c) => ({ ...classesById[c.id], levels: c.levels, track: c.track ?? 1 })),
    skills: Object.fromEntries(Object.entries(skills).filter(([, r]) => r > 0)),
    feats: feats.map((f) => ({ id: f.id, choice: f.choice || '' })),
    choices: {
      favored: favored.map((f) => ({ classId: f.classId, bonus: f.bonus })),
      raceSkills,
      raceSkillFocus: race.skillFocusChoice ? choices.raceSkillFocus || null : null,
      altTraits: Array.isArray(choices.altTraits) ? choices.altTraits : [],
      // Bonus languages picked, as names; the sheet keeps only the ones the character can learn.
      languages: Array.isArray(choices.languages) ? choices.languages.filter((l) => typeof l === 'string' && l.length <= 30).slice(0, 30) : [],
      // Picks only for traits taken, as lists of words.
      altTraitPicks: Object.fromEntries(Object.entries(choices.altTraitPicks && typeof choices.altTraitPicks === 'object' ? choices.altTraitPicks : {})
        .filter(([slug, list]) => (choices.altTraits || []).includes(slug) && Array.isArray(list)).map(([slug, list]) => [slug, list.filter((p) => typeof p === 'string').slice(0, 4)])),
      // The terrain a trait like Fey Magic is tied to, by trait.
      altTraitTerrain: Object.fromEntries(Object.entries(choices.altTraitTerrain && typeof choices.altTraitTerrain === 'object' ? choices.altTraitTerrain : {})
        .filter(([slug, t]) => (choices.altTraits || []).includes(slug) && typeof t === 'string' && t.length <= 20)),
      // Only archetypes for classes the character has.
      archetypes: Object.fromEntries(Object.entries(choices.archetypes || {}).filter(([id, list]) => classes.some((c) => c.id === id) && list?.length)),
      // Only choices for classes the character has.
      classOptions: Object.fromEntries(Object.entries(choices.classOptions || {}).filter(([id]) => classes.some((c) => c.id === id))),
      heritage: choices.heritage || null,
      // A deity or ideal, typed by the player, and its favored weapon (clerics and warpriests are proficient with it).
      deity: cleanDeity(choices.deity),
      racialBonus2: race.secondBonus ? choices.racialBonus2 : null,
      weaponTraining: groups,
      // Mythic picks still being made show in the preview; their problems are added below.
      mythic: cleanMythic(choices.mythic, totalLevels(classes, 1)),
      // The ability raised at 4th, 8th, 12th, 16th and 20th level, in order; 'base' if it's already in the scores.
      levelBoosts: (Array.isArray(choices.levelBoosts) ? choices.levelBoosts : []).slice(0, Math.floor(totalLevels(classes, 1) / 4))
        .map((x) => ([...ABILITIES, 'base'].includes(x) ? x : '')),
      // Hit points each level after 1st: the average (rounded up), or the full die if the table plays that way.
      hpMethod: choices.hpMethod === 'max' ? 'max' : 'average',
    },
    items,
    // Traits added by hand on the sheet; saved on their own, but they count toward feats and class skills here too.
    customTraits: cleanCustomTraits(b.customTraits).traits || [],
  };
  const sheet = computeCharacter(input);

  // The server won't save a build that spends more than it has.
  if (sheet.skillRanks.spent > sheet.skillRanks.available) {
    problems.push(`${countOf(sheet.skillRanks.spent, 'skill ranks')} spent, but only ${sheet.skillRanks.available} available.`);
  }
  for (const [name, ranks] of Object.entries(input.skills)) {
    if (ranks > sheet.level) problems.push(`${name}: ${ranks} ranks is more than your level (${sheet.level}).`);
  }
  if (sheet.featSlots.chosen > sheet.featSlots.available) {
    problems.push(`${countOf(sheet.featSlots.chosen, 'feats')} chosen, but only ${sheet.featSlots.available} available.`);
  }
  if (race.skillChoices && raceSkills.length < race.skillChoices.count) {
    problems.push(`${race.skillChoices.label}: pick ${race.skillChoices.count === 1 ? 'a skill' : `${race.skillChoices.count} skills`}.`);
  }
  if (race.skillFocusChoice && !choices.raceSkillFocus) problems.push(`${race.name}: pick a skill for your bonus Skill Focus.`);
  // Mythic: tiers gained at chosen levels, a path, and the picks each tier gives (see mythic.js).
  problems.push(...mythicProblems(choices.mythic, sheet.level));
  return { problems, sheet, input };
}


