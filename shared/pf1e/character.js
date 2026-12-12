// Works out the numbers on a Pathfinder character sheet. It doesn't use the database,
// so both the server and the browser can run it.
import { CORE_RACES, SIZE, applyRace } from './races.js';
import { sumConditions } from './conditions.js';
import { smallDamage } from './equipment.js';

export const ABILITIES = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

// The 26 Core Rulebook skills: key ability, trained only, armor check penalty applies.
export const SKILLS = [
  ['Acrobatics', 'Dex', false, true], ['Appraise', 'Int', false, false],
  ['Bluff', 'Cha', false, false], ['Climb', 'Str', false, true],
  ['Craft', 'Int', false, false], ['Diplomacy', 'Cha', false, false],
  ['Disable Device', 'Dex', true, true], ['Disguise', 'Cha', false, false],
  ['Escape Artist', 'Dex', false, true], ['Fly', 'Dex', false, true],
  ['Handle Animal', 'Cha', true, false], ['Heal', 'Wis', false, false],
  ['Intimidate', 'Cha', false, false], ['Knowledge', 'Int', true, false],
  ['Linguistics', 'Int', true, false], ['Perception', 'Wis', false, false],
  ['Perform', 'Cha', false, false], ['Profession', 'Wis', true, false],
  ['Ride', 'Dex', false, true], ['Sense Motive', 'Wis', false, false],
  ['Sleight of Hand', 'Dex', true, true], ['Spellcraft', 'Int', true, false],
  ['Stealth', 'Dex', false, true], ['Survival', 'Wis', false, false],
  ['Swim', 'Str', false, true], ['Use Magic Device', 'Cha', true, false],
].map(([name, ability, trainedOnly, armorCheck]) => ({ name, ability, trainedOnly, armorCheck }));

export const KNOWLEDGES = ['arcana', 'dungeoneering', 'engineering', 'geography', 'history',
  'local', 'nature', 'nobility', 'planes', 'religion'];

export const mod = (score) => Math.floor((score - 10) / 2);
const dieSize = (d) => Number(String(d ?? 'd8').replace(/^d/i, '')) || 8;
const signed = (n) => (n >= 0 ? `+${n}` : `${n}`);

export function babFor(progression, levels) {
  if (progression === 'full') return levels;
  if (progression === '3/4') return Math.floor((levels * 3) / 4);
  return Math.floor(levels / 2);
}
/** Base save. Prestige classes use a different good-save track: +1 at 1st level, +5 at 10th. */
export function saveFor(kind, levels, prestige = false) {
  if (kind !== 'good') return Math.floor(levels / 3);
  return prestige ? Math.floor((levels + 1) / 2) : 2 + Math.floor(levels / 2);
}

/** "Craft (alchemy)" -> "Craft" */
const baseSkill = (name) => name.replace(/\s*\(.*\)\s*$/, '');

export function isClassSkill(skillName, classSkills = []) {
  const base = baseSkill(skillName);
  return classSkills.some((cs) =>
    cs === skillName || cs === base || (base === 'Knowledge' && cs === 'Knowledge (all)'));
}

/** The feats that change numbers on the sheet, matched by the last part of their id. */
function featEffects(featIds = [], level) {
  const has = (slug) => featIds.some((id) => id === slug || id.endsWith(`feats/${slug}`));
  return {
    hp: has('toughness') ? Math.max(3, level) : 0,
    initiative: has('improved-initiative') ? 4 : 0,
    fortitude: has('great-fortitude') ? 2 : 0,
    reflex: has('lightning-reflexes') ? 2 : 0,
    will: has('iron-will') ? 2 : 0,
  };
}

/** Adds up the class numbers. A gestalt character has two sets of classes and uses the better number from each. */
function trackTotals(classes) {
  const t = { levels: 0, bab: 0, fortitude: 0, reflex: 0, will: 0, bonusFeats: 0, hitDice: [], ranks: [], classSkills: [] };
  for (const c of classes) {
    t.levels += c.levels;
    t.bonusFeats += (c.bonusFeatLevels || []).filter((l) => l <= c.levels).length;
    t.bab += babFor(c.bab, c.levels);
    for (const s of ['fortitude', 'reflex', 'will']) t[s] += saveFor(c.saves?.[s], c.levels, c.prestige);
    for (let i = 0; i < c.levels; i++) { t.hitDice.push(dieSize(c.hitDie)); t.ranks.push(c.skillRanksPerLevel ?? 2); }
    t.classSkills.push(...(c.classSkills || []));
  }
  return t;
}

/**
 * Works out every number on the character sheet from the character's choices.
 *
 * @param {object} c
 * @param {string} c.raceId          rules library id of the race
 * @param {object} [c.race]          the race's numbers, needed for races other than the core seven
 * @param {string} [c.racialBonus]   ability that gets +2 for half-elves, half-orcs and humans
 * @param {object} c.abilities       base scores before racial adjustments { str, dex, ... }
 * @param {Array}  c.classes         [{ name, levels, hitDie, bab, saves, classSkills, skillRanksPerLevel,
 *                                      bonusFeatLevels, prestige, track }]
 * @param {boolean} [c.gestalt]      classes on track 1 and track 2 run in parallel
 * @param {object} [c.skills]        { 'Knowledge (arcana)': 5, ... } ranks by skill name
 * @param {string[]} [c.feats]       rules library ids of the chosen feats
 * @param {Array}  [c.items]         [{ name, category, armorBonus, maxDex, armorCheck, enhancement,
 *                                      damageDice (Medium size), crit, attackAbility, ranged,
 *                                      twoHanded, equipped }]
 * @param {string[]} [c.conditions]  active condition names (see conditions.js)
 */
export function computeCharacter(c) {
  // Core races can be looked up by id; any other race passes its numbers in.
  const race = c.race || CORE_RACES[c.raceId] || { name: 'Unknown', size: 'Medium', speed: 30 };
  const size = SIZE[race.size] || SIZE.Medium;
  const cond = sumConditions(c.conditions);
  const warnings = [];

  // Ability scores: base, then race, then conditions such as fatigued.
  const racial = applyRace(race, c.abilities, c.racialBonus);
  if (race.chooseBonus && !c.racialBonus) warnings.push(`${race.name}: choose an ability for the +2 racial bonus.`);
  const abilities = {};
  for (const ab of ABILITIES) {
    // Helpless and paralyzed drop some scores to 0, whatever they were before.
    const score = cond.zeroScores.includes(ab) ? 0 : Math.max(0, racial[ab] + (cond[ab] || 0));
    abilities[ab] = { base: c.abilities[ab], score, mod: mod(score) };
  }
  const m = Object.fromEntries(ABILITIES.map((ab) => [ab, abilities[ab].mod]));

  // Classes (one track, or two for gestalt).
  const tracks = c.gestalt
    ? [1, 2].map((n) => trackTotals(c.classes.filter((k) => (k.track ?? 1) === n)))
    : [trackTotals(c.classes)];
  const best = (key) => Math.max(...tracks.map((t) => t[key]));
  const level = best('levels');
  const bab = best('bab');
  const perLevel = (key) => Array.from({ length: level }, (_, i) => Math.max(...tracks.map((t) => t[key][i] ?? 0)));
  const hitDice = perLevel('hitDice');
  const ranksPerLevel = perLevel('ranks');
  const classSkills = [...new Set(tracks.flatMap((t) => t.classSkills))];
  const feats = featEffects(c.feats, level);

  // Feats: one at 1st level and every odd level, plus human and class bonus feats.
  const featSlots = Math.ceil(level / 2) + (race.bonusFeat ? 1 : 0) + best('bonusFeats');
  const featsChosen = (c.feats || []).length;
  if (featsChosen > featSlots) warnings.push(`${featsChosen} feats chosen, but only ${featSlots} available.`);

  // Hit points: max die at 1st level, average (rounded up) after that, plus Con each level.
  const dieHp = hitDice.reduce((sum, d, i) => sum + (i === 0 ? d : d / 2 + 1), 0);
  const hpMax = Math.max(level, dieHp + m.con * level + feats.hp);

  // Armor and shield.
  const worn = (c.items || []).filter((i) => i.equipped !== false);
  const armorPieces = worn.filter((i) => i.category === 'armor' || i.category === 'shield');
  const armorBonus = armorPieces.reduce((s, i) => s + (i.armorBonus || 0) + (i.enhancement || 0), 0);
  const maxDex = armorPieces.reduce((lim, i) => (i.maxDex == null ? lim : Math.min(lim, i.maxDex)), Infinity);
  const armorCheck = armorPieces.reduce((s, i) => s + Math.min(0, i.armorCheck || 0), 0);
  let dexToAc = Math.min(m.dex, maxDex);
  if (cond.loseDexToAc) dexToAc = Math.min(0, dexToAc);
  const ac = {
    total: 10 + armorBonus + dexToAc + size.acAttack + cond.ac,
    touch: 10 + dexToAc + size.acAttack + cond.ac,
    flatFooted: 10 + armorBonus + Math.min(0, dexToAc) + size.acAttack + cond.ac,
  };

  // Saves, initiative, combat maneuvers.
  const raceSaves = race.saves || {};
  const saves = {
    fortitude: best('fortitude') + m.con + feats.fortitude + (raceSaves.fortitude || 0) + cond.saves,
    reflex: best('reflex') + m.dex + feats.reflex + (raceSaves.reflex || 0) + cond.saves,
    will: best('will') + m.wis + feats.will + (raceSaves.will || 0) + cond.saves,
  };
  const initiative = m.dex + feats.initiative + cond.initiative;
  const cmb = bab + m.str + size.cmb + cond.attack;
  // Armor limits Dex to AC but not to CMD.
  const cmdDex = cond.loseDexToAc ? Math.min(0, m.dex) : m.dex;
  const cmd = 10 + bab + m.str + cmdDex + size.cmb + cond.ac;

  // Weapon attacks.
  const attacks = worn.filter((i) => i.category === 'weapon').map((w) => {
    const ability = w.attackAbility || (w.ranged ? 'dex' : 'str');
    const bonus = bab + m[ability] + size.acAttack + (w.enhancement || 0) + cond.attack + (w.ranged ? 0 : cond.meleeAttack);
    // Two-handed weapons add 1½ × a Strength bonus (a penalty still counts once).
    const strDmg = w.ranged ? 0 : (w.twoHanded && m.str > 0 ? Math.floor(m.str * 1.5) : m.str);
    const dmgMod = strDmg + (w.enhancement || 0) + cond.damage;
    const dice = race.size === 'Small' ? smallDamage(w.damageDice) : w.damageDice;
    return {
      name: w.name,
      bonus,
      damage: dice ? `${dice}${dmgMod ? signed(dmgMod) : ''}` : null,
      crit: w.crit || null,
    };
  });

  // Skills.
  const ranksSpent = Object.values(c.skills || {}).reduce((s, n) => s + n, 0);
  const ranksAvailable = ranksPerLevel.reduce((s, r) => s + Math.max(1, r + m.int), 0)
    + (race.bonusSkillRanksPerLevel || 0) * level;
  if (ranksSpent > ranksAvailable) warnings.push(`${ranksSpent} skill ranks spent, but only ${ranksAvailable} available.`);
  const skillNames = SKILLS.flatMap((s) => {
    if (s.name === 'Knowledge') return KNOWLEDGES.map((k) => `Knowledge (${k})`);
    const specific = Object.keys(c.skills || {}).filter((n) => baseSkill(n) === s.name && n !== s.name);
    return specific.length ? specific : [s.name];
  });
  const skills = skillNames.map((name) => {
    const def = SKILLS.find((s) => s.name === baseSkill(name));
    const ranks = c.skills?.[name] || 0;
    if (ranks > level) warnings.push(`${name}: ${ranks} ranks is more than your level (${level}).`);
    const classSkill = isClassSkill(name, classSkills);
    const total = ranks + m[def.ability.toLowerCase()]
      + (classSkill && ranks > 0 ? 3 : 0)
      + (race.skills?.[name] || 0)
      + (name === 'Stealth' ? size.stealth : 0)
      + (def.armorCheck ? armorCheck : 0)
      + cond.skillsAll + (cond.skillsByAbility[def.ability] || 0) + (cond.skillsNamed[name] || 0);
    return { name, ability: def.ability, ranks, classSkill, total, usable: !(def.trainedOnly && ranks === 0) };
  });

  return {
    race: race.name,
    size: race.size,
    speed: race.speed,
    level,
    abilities,
    hp: { max: hpMax, current: c.hpCurrent ?? hpMax, temp: c.hpTemp || 0 },
    ac,
    bab,
    saves,
    initiative,
    cmb,
    cmd,
    attacks,
    armorCheck,
    skills,
    skillRanks: { available: ranksAvailable, spent: ranksSpent },
    featSlots: { available: featSlots, chosen: featsChosen },
    conditions: c.conditions || [],
    warnings,
  };
}
