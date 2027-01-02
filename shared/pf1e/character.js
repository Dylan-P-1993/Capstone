// Works out the numbers on a Pathfinder character sheet. It doesn't use the database,
// so both the server and the browser can run it.
import { RACES, SIZE, applyRace } from './races.js';
import { picksWanted, raceWithOptions } from './racialTraits.js';
import { covers, pickedArchetypes, replacedBy } from './archetypes.js';
import { classChoices, missingChoices, optionFeatures, pickedOptions, withFeatPicks } from './classOptions.js';
import { materialArmor, materialName, materialWeapon } from './materials.js';
import { CONDITIONS, sumConditions } from './conditions.js';
import { nonlethalCondition } from './nonlethal.js';
import { WEAPONS, armorWeight, slowedSpeed, damageForSize, weaponGroups } from './equipment.js';
import { bodySize } from './forms.js';
import { featInfo, featLimitProblems } from './feats.js';
import { classFeatures, PIERCING } from './classFeatures.js';
import { deedsOf } from './deeds.js';
import { blastsOf, blastDamage, overflowOf, infusionOptions, gatherOptions, internalBuffer } from './kineticist.js';
import { kiActions, kiOptionActions, kiPoolLevel, kiStrike } from './ki.js';
import { inspirationAction } from './inspiration.js';
import { blessingActions, aspectActions } from './optionActions.js';
import { mythicBoosts, mythicSheet, mythicEffects } from './mythic.js';
import { castsSpontaneously, casterLevelOf, spellListOf, sumEffects, castsSpells } from './magic.js';
import { withArchetypeCasting } from './archetypeSpells.js';
import { prestigeRaises } from './prestigeCasting.js';
import { borrowCount, prepareProblem, slotsFilled, spellsAt } from './bonusSpells.js';
import { featureAt } from './featureEffects.js';
import { dailyUses, spiritMagicKey } from './dailyUses.js';
import { shownMath, textMath } from './sheetMath.js';
import { fixBy, fixLabel } from './handFixes.js';
import { classActions, generalActions } from './actions.js';
import { workSituational } from './situational.js';
import { abilityBonuses, itemAbilities } from './specialAbilities.js';
import { CLASS_ALIGNMENT, CLASS_PROFICIENCY, LANGUAGES, SECRET_LANGUAGES } from './proficiencies.js';
import { aOrAn, countOf, featLabel } from './words.js';
import { identityOf, identityEffects } from './identity.js';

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
const sum = (list) => list.reduce((s, n) => s + n, 0);
const ABILITY_WORDS = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' };

export { shownMath };
const minus = (n) => signed(n).replace('-', '−');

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

/** Feats come as ids, or as { id, choice } for feats like Skill Focus. */
const normalFeat = (f) => (typeof f === 'string' ? { id: f, choice: '' } : { id: f.id, choice: f.choice || '' });

/** "19–20/×2" with Improved Critical -> "17–20/×2". The threat range doubles. */
export function improvedCrit(crit) {
  if (!crit) return crit;
  const m = /^(?:(\d+)[–-]20\/)?(×\d)$/.exec(crit);
  if (!m) return crit;
  const width = 21 - Number(m[1] || 20);
  return `${21 - width * 2}–20/${m[2]}`;
}

/** Iterative attacks: an extra attack at −5 for every 5 points of base attack past +1, up to four. */
export function iteratives(bonus, bab) {
  const list = [bonus];
  for (let k = 1; k < 4 && bab - 5 * k >= 1; k++) list.push(bonus - 5 * k);
  return list.map(signed).join('/');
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
 * The archetype features each class has reached, and the features of its picked options (a bloodline, rage powers):
 * [{ cls, archetype, feature }], archetype naming where each comes from. Features carry fx, what the server read
 * from their rules text (see featureEffects.js).
 */
function archetypeFeatures(classes, choices) {
  return classes.flatMap((cls) => [
    ...pickedArchetypes(cls, choices).flatMap((a) => a.features
      .filter((f) => (f.level || 1) <= cls.levels)
      .map((feature) => ({ cls, archetype: a.name, feature }))),
    ...optionFeatures(cls, choices).map((feature) => ({ cls, archetype: feature.from, feature, choice: true })),
  ]);
}

/** A class with its archetypes' class skills and skill ranks worked in. */
function shapeClass(cls, parts) {
  let skills = [...(cls.classSkills || [])];
  let ranks = cls.skillRanksPerLevel;
  for (const p of parts.filter((x) => x.cls === cls)) {
    const r = featureAt(p.feature.fx, cls.levels);
    if (!r) continue;
    if (r.classSkills?.set) skills = [...r.classSkills.set];
    skills = skills.filter((n) => !r.classSkills?.remove.includes(n)).concat(r.classSkills?.add || []);
    if (r.ranks != null) ranks = r.ranks;
  }
  return { ...cls, classSkills: [...new Set(skills)], skillRanksPerLevel: ranks };
}

// Unarmed strike dice from smallest to biggest, so the best of two classes is kept.
const UNARMED = [null, '1d6', '1d8', '1d10', '2d6', '2d8', '2d10'];

/**
 * Each class's own features that the server sent text for (classes outside the Core Rulebook), worked out for its level
 * and the character's scores, leaving out any an archetype replaced: [{ classId, className, name, level, text }].
 */
function classAbilities(classes, choices, m) {
  return classes.flatMap((cls) => {
    const replaced = replacedBy(pickedArchetypes(cls, choices));
    return (cls.features || [])
      .filter((f) => f.level <= cls.levels && f.fx && !replaced.some((r) => covers(r, f.name)))
      .map((f) => {
        const r = featureAt(f.fx, cls.levels, m);
        return { classId: cls.id, className: cls.name, name: f.name, level: f.level, text: r.text, numbers: r.numbers };
      })
      .filter((f) => f.text);
  });
}

/** Every class's features added up. choices.archetypes says which archetypes each class took (see archetypes.js). */
function allClassFeatures(classes, choices = {}) {
  const f = {
    skills: {}, knowledgeBonus: 0, knowledgeUntrained: false, allUntrained: false, allClassSkills: false,
    fastMovement: 0, monkSpeed: 0, monkAc: null, monkLevels: 0, armorTraining: 0, weaponTraining: 0,
    uncannyDodge: false, divineGrace: false, maneuverTraining: false, unarmed: null, notes: [],
    bonuses: [], dr: [], naturalAttacks: [], weaponBonus: [], abilities: {}, naturalArmor: 0, fly: 0,
  };
  for (const c of classes) {
    const e = classFeatures(c.id, c.levels, replacedBy(pickedArchetypes(c, choices)));
    if (!e) continue;
    for (const [name, n] of Object.entries(e.skills || {})) f.skills[name] = (f.skills[name] || 0) + n;
    f.knowledgeBonus += e.knowledgeBonus || 0;
    for (const key of ['knowledgeUntrained', 'allUntrained', 'allClassSkills', 'uncannyDodge', 'divineGrace', 'maneuverTraining']) {
      f[key] = f[key] || Boolean(e[key]);
    }
    f.fastMovement = Math.max(f.fastMovement, e.fastMovement || 0);
    f.armorTraining += e.armorTraining || 0;
    f.weaponTraining += e.weaponTraining || 0;
    // A Wisdom bonus to AC (monk, unchained monk, shifter) only counts once, so the best one is kept.
    if (e.monkAc != null) f.monkAc = Math.max(f.monkAc ?? 0, e.monkAc);
    f.monkSpeed = Math.max(f.monkSpeed, e.monkSpeed || 0);
    if (e.name === 'monk') f.monkLevels = c.levels;
    if (e.unarmed && UNARMED.indexOf(e.unarmed) > UNARMED.indexOf(f.unarmed)) f.unarmed = e.unarmed;
    f.naturalArmor += e.naturalArmor || 0;
    f.fly = Math.max(f.fly, e.fly || 0);
    for (const [ab, n] of Object.entries(e.abilities || {})) f.abilities[ab] = (f.abilities[ab] || 0) + n;
    f.bonuses.push(...(e.bonuses || []).map((b) => ({ ...b, source: c.name })));
    f.dr.push(...(e.dr || []).map((d) => ({ ...d, from: d.from || c.name })));
    for (const key of ['naturalAttacks', 'weaponBonus']) f[key].push(...(e[key] || []));
    f.notes.push(...(e.notes || []).map(([target, text]) => [target, text, c.name]));
  }
  return f;
}

/**
 * Spells per day, bonus spells, save DCs and concentration for each spellcasting class,
 * with the spells the character has at each level and how many they can still cast today.
 */
function spellcasting(classes, m, scores, { spellbook = [], slotsUsed = {}, fewer = new Set(), choices = {}, grants = {}, feats = [] } = {}) {
  const raises = prestigeRaises(classes, choices, feats);
  return classes.map((k) => withArchetypeCasting(k, choices, k.castingTables, scores)).filter(castsSpells).map((c) => {
    // A scarred witch doctor casts as if her Intelligence were 2 higher.
    const score = scores[c.spellStat] + (c.castPlus || 0);
    const abMod = m[c.spellStat] + Math.floor((c.castPlus || 0) / 2);
    const mine = grants[c.id];
    const slotWord = mine?.slots?.word || 'domain';
    // A prestige class can raise the class's spellcasting, like an eldritch knight's.
    const raise = raises[c.id] || { levels: 0, caster: 0, from: [] };
    const castLevels = Math.min(20, c.levels + raise.levels);
    const table = c.spellsPerDay?.[castLevels];
    const casterAt = (n) => Math.min(casterLevelOf(c.id, n), c.castTable ? casterLevelOf(c.castTable, n) : 99);
    const cl = casterAt(Math.min(20, c.levels + raise.caster));
    const fromRaise = raise.from.map(([name]) => name).join(' and ');
    const spontaneous = c.castStyle ? c.castStyle === 'known' : castsSpontaneously(c.id);
    const out = {
      classId: c.id, className: c.name, ability: c.spellStat, casterLevel: cl, concentration: cl + abMod,
      spontaneous, list: c.castList || spellListOf(c.id), dcBase: 10 + abMod, slotWord, levels: [],
    };
    const abWord = `${ABILITY_WORDS[c.spellStat] || 'Ability'} modifier`;
    out.math = {
      casterLevel: shownMath(cl, [[`${c.name} caster level`, casterAt(c.levels)], [fromRaise, cl - casterAt(c.levels)]]),
      concentration: shownMath(cl + abMod, [['Caster level', cl], [abWord, abMod]]),
      dc: shownMath(10 + abMod, [['Base', 10], [abWord, abMod]], 'Add the spell’s level for its save DC.'),
    };
    if (!table) return { ...out, noTable: true };
    // Tables that list cantrips start at spell level 0. You can tell because level 1 already has two columns filled in.
    const first = c.spellsPerDay[1] || [];
    const start = /^\d/.test(first[0] || '') && /^\d/.test(first[1] || '') ? 0 : 1;
    table.forEach((cell, i) => {
      const spellLevel = start + i;
      const m2 = /^(\d+)(?:\+(\d+))?$/.exec(cell);
      if (!m2) return; // "—" means none yet
      // Bonus spells from a high ability score (Core Rulebook, Table 1-3). None for cantrips.
      const bonus = spellLevel > 0 && abMod >= spellLevel ? Math.floor((abMod - spellLevel) / 4) + 1 : 0;
      // Some archetypes cast one fewer spell of each level (diminished spellcasting).
      const fewerOne = fewer.has(c.id) && spellLevel > 0 && Number(m2[1]) > 0 ? -1 : 0;
      let perDay = Math.max(0, Number(m2[1]) + fewerOne) + bonus;
      // Extra slots: a cleric's are in the table ("2+1"); a druid's domain, a wizard's school and a few archetypes add theirs.
      const topUp = spellLevel > 0 ? (mine?.slots?.each || 0) + (spellLevel <= (mine?.slots?.top || 0) ? 1 : 0) : 0;
      const domain = mine?.slots?.noDomain ? 0 : Number(m2[2] || 0) || (spellLevel > 0 ? mine?.slots?.domain || 0 : 0);
      const spells = spellsAt(c.id, spellLevel, spellbook, mine);
      perDay += topUp;
      // Spontaneous casters use up slots; prepared casters use up the copies they prepared.
      const prepared = spells.reduce((s, sp) => s + sp.prepared, 0);
      const used = spontaneous ? Number(slotsUsed[c.id]?.[spellLevel]) || 0 : spells.reduce((s, sp) => s + sp.cast, 0);
      out.levels.push({
        level: spellLevel,
        perDay,
        bonus,
        domain,
        slots: perDay + domain,
        prepared,
        // Slots the prepared copies fill: an opposition school's spell takes two.
        filled: slotsFilled(spells),
        used,
        left: Math.max(0, (spontaneous ? perDay + domain : prepared) - used),
        dc: 10 + spellLevel + abMod,
        dcMath: shownMath(10 + spellLevel + abMod, [['Base', 10], ['Spell level', spellLevel], [abWord, abMod]]),
        // Bonus spells from the ability score, on top of the class table.
        perDayMath: shownMath(perDay, [[`${c.name} table`, perDay - bonus - topUp], ['Archetype slot', topUp], [`Bonus spells (${ABILITY_WORDS[c.spellStat] || 'ability'})`, bonus]]),
        // Every slot of this level, domain or school slot included.
        slotsMath: shownMath(perDay + domain, [[`${c.name} ${castLevels} table${raise.levels ? ` (${c.levels} + ${raise.levels} from ${fromRaise})` : ''}`, Number(m2[1])], ['Diminished spellcasting', fewerOne],
          [`Bonus spells (${ABILITY_WORDS[c.spellStat] || 'ability'} modifier ${abMod >= 0 ? '+' : ''}${abMod})`, bonus], ['Archetype slot', topUp], [`${slotWord === 'school' ? 'School' : 'Domain'} slot`, domain]]),
        // You need a score of at least 10 + the spell's level to cast it.
        castable: score >= 10 + spellLevel,
        spells,
      });
      // Whether another copy of each spell fits, and why not.
      const lvl = out.levels.at(-1);
      if (!spontaneous) for (const s of spells) s.full = s.banned || prepareProblem(lvl, spells.map((x) => (x === s ? { ...s, prepared: s.prepared + 1 } : x)), slotWord);
      // A wizard spell a shaman learns needs Intelligence too.
      for (const s of spells) if (s.needs && scores[s.needs] < 10 + spellLevel) s.cant = `Needs ${ABILITY_WORDS[s.needs]} ${10 + spellLevel} or more to cast`;
    });
    // Spontaneous casters' tables start at 1st level, but they know cantrips (or orisons, or knacks) and cast them at
    // will; only the bloodrager has none.
    if (spontaneous && start === 1 && (c.knowsZero || !c.id.endsWith('/bloodrager'))) {
      const spells = spellsAt(c.id, 0, spellbook, mine);
      out.levels.unshift({
        level: 0, perDay: 0, bonus: 0, domain: 0, slots: 0, prepared: 0, filled: 0, used: 0, left: 0,
        dc: 10 + abMod,
        dcMath: shownMath(10 + abMod, [['Base', 10], ['Spell level', 0], [abWord, abMod]]),
        perDayMath: shownMath(0, [], 'Cast at will.'),
        slotsMath: shownMath(0, [], 'Cast at will.'),
        castable: score >= 10,
        spells,
      });
    }
    const top = Math.max(0, ...out.levels.filter((l) => l.slots > 0).map((l) => l.level));
    // Spells the class's list gains, what a prepared spell can be lost for, and picks from other classes' lists.
    out.extra = (mine?.extra || []).filter((s) => s.level <= top);
    out.swaps = (mine?.swaps || []).filter((s) => s.level <= top);
    out.borrow = (mine?.borrow || []).map(({ own: _own, orKeys: _orKeys, ...b }) => ({
      key: b.key, label: b.label, one: b.one, top: Math.max(0, top - (b.under || 0)) + (b.under ? b.up || 0 : 0),
      count: borrowCount(b, { levels: c.levels, mods: m, ownStat: c.spellStat, spellLevels: top }),
      used: spellbook.filter((s) => s.classId === c.id && s.source === `borrow:${b.key}`).length,
    }));
    return out;
  });
}

/**
 * Works out every number on the character sheet from the character's choices.
 *
 * @param {object} c
 * @param {string} c.raceId          rules library id of the race
 * @param {object} [c.race]          the race's numbers (see races.js); looked up by id if left out
 * @param {string} [c.racialBonus]   ability that gets +2 for half-elves, half-orcs and humans
 * @param {object} c.abilities       base scores before racial adjustments { str, dex, ... }
 * @param {Array}  c.classes         [{ id, name, levels, hitDie, bab, saves, classSkills, skillRanksPerLevel,
 *                                      bonusFeatLevels, prestige, track, spellStat, spellsPerDay }]
 * @param {boolean} [c.gestalt]      classes on track 1 and track 2 run in parallel
 * @param {object} [c.skills]        { 'Knowledge (arcana)': 5, ... } ranks by skill name
 * @param {Array}  [c.feats]         feat ids, or { id, choice } for feats like Skill Focus
 * @param {object} [c.choices]       { favored: [{ classId, bonus: 'hp' | 'skill' }], raceSkills: [...],
 *                                      raceSkillFocus, weaponTraining: [group, ...] }
 * @param {Array}  [c.items]         [{ name, category, armorBonus, maxDex, armorCheck, enhancement,
 *                                      damageDice (Medium size), crit, attackAbility, ranged, twoHanded, equipped }]
 * @param {string[]} [c.conditions]  active condition names (see conditions.js)
 * @param {number} [c.mythicPowerUsed] uses of mythic power spent today (choices.mythic holds the mythic build)
 * @param {object} [c.dailyUsed]     uses spent today of abilities with daily uses: { key: n } (see dailyUses.js)
 * @param {Array}  [c.effects]       spells and potions working on the character: [{ name, bonuses: [{ stat, type, value }] }]
 * @param {Array}  [c.spellbook]     spells known or prepared: [{ id, classId, spellId, name, level, prepared, cast }]
 * @param {Array}  [c.spiritSpells]  spells a shaman's spirits grant: [{ classId, level, spellId, name, from }]
 * @param {object} [c.spellGrants]   bonus spells and extra slots by class id, from the server (see spellGrants.js)
 * @param {object} [c.spellSlotsUsed] spontaneous casters' slots used today: { classId: { level: used } }
 * @param {Array}  [c.companionGifts] what companions give the character, like a cat familiar's Stealth: [{ name, bonuses, notes }]
 */
export function computeCharacter(c) {
  // Nonlethal damage equal to current HP staggers, and more knocks out (see nonlethal.js): worked out again with that condition on.
  const sheet = computeOnce(c);
  const auto = nonlethalCondition(sheet.hp.current, sheet.hp.nonlethal);
  if (!auto || (c.conditions || []).includes(auto)) return { ...sheet, autoConditions: [] };
  return { ...computeOnce({ ...c, conditions: [...(c.conditions || []), auto] }), autoConditions: [{ name: auto, why: 'nonlethal damage' }] };
}

function computeOnce(input) {
  // Feats like Extra Hex add a pick to a class's choices (see classOptions.js).
  const c = { ...input, classes: withFeatPicks(input.classes || [], input.feats || []) };
  const choices = c.choices || {};
  // The race with any heritage and alternate racial traits worked in (see racialTraits.js).
  const race = raceWithOptions(c.race || RACES[c.raceId] || { name: 'Unknown', size: 'Medium', speed: 30 }, c.raceId, choices);
  // Size: the race's, or a shape change's (wild shape takes a form's size; enlarge person goes a size up).
  const sizeName = bodySize(race.size, c.effects || []);
  // What switched-on abilities bring besides bonuses: a form's natural attacks, speeds and senses (see forms.js).
  const grants = (c.effects || []).map((e) => e.ability?.grants).filter(Boolean);
  const form = grants.find((g) => g.creature);
  // Wild shape into an animal melds gear into the body: armor and shields stop counting, and weapons can't be used.
  const meld = (c.effects || []).some((e) => e.ability?.meld);
  const size = SIZE[sizeName] || SIZE.Medium;
  const warnings = [];
  const situational = [];
  const note = (target, text, source) => situational.push({ target, text, source });

  // Classes (one track, or two for gestalt), with their archetypes' class skills and skill ranks.
  const archParts = archetypeFeatures(c.classes || [], choices).filter((p) => p.feature.fx);
  const classes = (c.classes || []).map((k) => shapeClass(k, archParts))
    // An avenger vigilante's base attack bonus equals his vigilante level.
    .map((k) => (/classes\/vigilante$/.test(k.id) && pickedOptions(k, choices).some((o) => /\/avenger$/.test(o.option.id)) ? { ...k, bab: 'full' } : k));
  for (const p of archParts) p.cls = classes.find((k) => k.id === p.cls.id);
  const tracks = c.gestalt
    ? [1, 2].map((n) => trackTotals(classes.filter((k) => (k.track ?? 1) === n)))
    : [trackTotals(classes)];
  const best = (key) => Math.max(...tracks.map((t) => t[key]));
  const level = best('levels');
  const bab = best('bab');
  const perLevel = (key) => Array.from({ length: level }, (_, i) => Math.max(...tracks.map((t) => t[key][i] ?? 0)));
  const features = allClassFeatures(classes, choices);
  // A vigilante's identity: the one they're in changes their alignment, talents and some skills (see identity.js).
  const identity = identityOf(c);
  const idfx = identityEffects(identity, { race: race.name });
  warnings.push(...idfx.warnings);
  for (const [target, text, source] of idfx.notes) note(target, text, source);

  // Conditions. Uncanny dodge keeps Dex to AC when flat-footed.
  const conditions = c.conditions || [];
  const cond = sumConditions(conditions);
  // Negative levels: −1 on attacks, saves, skills and ability checks each (and CMD, hit points and caster level below).
  const negativeLevels = Math.max(0, Math.min(40, Number(c.negativeLevels) || 0));
  if (negativeLevels) for (const k of ['attack', 'saves', 'skillsAll', 'abilityChecks']) cond[k] -= negativeLevels;
  // Each condition's share of a number, for showing the math: get(condition) picks what it changes.
  const condParts = (get, negative = false) => [
    ...conditions.map((n) => [String(n).charAt(0).toUpperCase() + String(n).slice(1), get(CONDITIONS[String(n).toLowerCase()] || {}) || 0]),
    ...(negative ? [[`${negativeLevels} negative level${negativeLevels === 1 ? '' : 's'}`, -negativeLevels]] : []),
  ];
  // Bonuses from spells and potions (see magic.js).
  // Worn gear with bonuses (a ring of protection, a cloak of resistance) counts like a spell that never ends.
  // Worn armor's and shields' special abilities (shadow's Stealth, invulnerability's DR) count like the item's own bonuses.
  const wornAbilities = (c.items || []).filter((i) => i.equipped !== false && i.category !== 'weapon').map((i) => ({ item: i, ...abilityBonuses(itemAbilities(i)) }));
  const wornGear = (c.items || []).filter((i) => i.equipped !== false)
    .map((i) => ({ name: i.name, bonuses: [...(i.bonuses || []), ...(wornAbilities.find((w) => w.item === i)?.bonuses || [])] }))
    .filter((g) => g.bonuses.length);
  // A familiar's gift to its master counts the same way (see companions.js).
  const gifts = (c.companionGifts || []).filter(Boolean);
  // Mythic path abilities that are always on, like Enduring Armor or Enhanced Ability (see mythic.js).
  const mfx = mythicEffects(choices.mythic);
  for (const [target, text, from] of mfx.notes) note(target, text, from);
  if (mfx.immune.length) note('saves', `Immune to ${mfx.immune.join('; ')}`, 'Mythic');
  if (mfx.senses.length) note('other', `Senses: ${mfx.senses.join(', ')}`, 'Mythic');
  warnings.push(...mfx.repeats);
  for (const name of mfx.unpicked) warnings.push(`${name}: pick what it applies to in the Mythic step.`);
  for (const g of gifts) for (const n of g.notes || []) note('skills', n, g.name);
  // A kineticist's elemental overflow: with burn, size bonuses to her physical scores (see kineticist.js).
  const kin = classes.find((k) => /classes\/kineticist$/.test(k.id) && k.levels > 0);
  // Infusions picked with Extra Wild Talent count as infusions too.
  const infusionIds = new Set(kin ? classChoices(kin, choices).find((g) => g.key === 'infusion')?.options.map((o) => o.id) || [] : []);
  const kinBurn = kin ? Math.max(0, Number(c.dailyUsed?.[`${kin.id}:burn`]) || 0) : 0;
  const overflowOrder = [...new Set([...(Array.isArray(choices.overflow) ? choices.overflow : []).filter((a) => ['str', 'dex', 'con'].includes(a)), 'dex', 'con', 'str'])];
  const overflow = kin && !replacedBy(pickedArchetypes(kin, choices)).some((r) => r.base === 'elemental overflow') ? overflowOf(kin.levels, kinBurn, overflowOrder) : null;
  // Her internal buffer: how many points it holds at most (see kineticist.js).
  const kinArchetypes = kin ? pickedArchetypes(kin, choices) : [];
  const buffer = kin ? internalBuffer(kin.levels, kinArchetypes.flatMap((a) => a.features.map((f) => f.name)), replacedBy(kinArchetypes).some((r) => r.base === 'internal buffer')) : null;
  const overflowFx = overflow?.bonuses.length ? [{ name: 'Elemental overflow', bonuses: overflow.bonuses }] : [];
  // Traits added by hand (a GM's campaign trait, say): their bonuses count like worn gear's (see customTraits.js).
  const customTraits = c.customTraits || [];
  const traitFx = customTraits.filter((t) => t.bonuses?.length).map((t) => ({ name: t.name, bonuses: t.bonuses }));
  const fxBase = sumEffects([...(c.effects || []), ...wornGear, ...gifts, ...mfx.effects, ...overflowFx, ...traitFx]);
  // Armor and shield worn, with any special material (see materials.js).
  const worn = (c.items || []).filter((i) => i.equipped !== false && !(meld && ['armor', 'shield', 'weapon'].includes(i.category)));
  const wornArmor = worn.find((i) => i.category === 'armor');
  const wornShield = worn.find((i) => i.category === 'shield');
  const armorStuff = wornArmor ? materialArmor(wornArmor, armorWeight(wornArmor)) : null;
  const armor = wornArmor && { ...wornArmor, ...armorStuff };
  const shield = wornShield && { ...wornShield, ...materialArmor(wornShield, null) };
  const weight = armor ? armor.weight : 'none';
  if (features.uncannyDodge && conditions.includes('flat-footed')) {
    cond.loseDexToAc = sumConditions(conditions.filter((n) => n !== 'flat-footed')).loseDexToAc;
  }

  // Ability scores: base, then race, then conditions such as fatigued.
  const racial = applyRace(race, c.abilities, [c.racialBonus, race.secondBonus ? choices.racialBonus2 : null]);
  // Mythic tiers add +2 to a chosen ability at every even tier.
  const boosts = mythicBoosts(choices.mythic);
  if (race.chooseBonus && !c.racialBonus) warnings.push(`${race.name}: choose an ability for the +2 racial bonus.`);
  // Choices a class still needs, like a bloodline or the rage powers its level gives (see classOptions.js).
  for (const k of classes) warnings.push(...missingChoices(k, choices));
  // Alternate racial traits that ask for a pick (Fey Thoughts' two skills, Scaled Skin's energy type).
  const WHAT = { skills: ['skill', 'skills'], skillKind: ['skill', 'skills'], energy: ['energy type', 'energy types'], ability: ['ability score', 'ability scores'], spells: ['spell', 'spells'], feat: ['pick for its feat', 'picks for its feats'] };
  for (const t of race.chosenTraits || []) {
    if (!t.choose) continue;
    const wanted = t.choose.levels ? t.choose.levels.filter((l) => l <= level).length : picksWanted(t.choose);
    const needs = wanted - t.picks.length;
    if (needs > 0) warnings.push(`${t.name}: choose ${needs === 1 ? 'one' : needs} ${(WHAT[t.choose.kind] || WHAT.skills)[needs === 1 ? 0 : 1]}.`);
  }
  for (const name of race.missingTerrain || []) warnings.push(`${name}: pick the terrain its spells work in.`);

  // The +1 to an ability score at 4th, 8th, 12th, 16th and 20th level. 'base' means it's already in the base score.
  const boostsDue = Math.floor(level / 4);
  const levelBoosts = (choices.levelBoosts || []).slice(0, boostsDue);
  const levelUps = Object.fromEntries(ABILITIES.map((ab) => [ab, levelBoosts.filter((x) => x === ab).length]));
  const boostsLeft = boostsDue - levelBoosts.filter(Boolean).length;
  if (boostsLeft > 0) warnings.push(`Pick ${boostsLeft} more ability score increase${boostsLeft === 1 ? '' : 's'} (+1 each, at 4th, 8th, 12th, 16th and 20th level).`);
  const abilities = {};
  for (const ab of ABILITIES) {
    // Helpless and paralyzed drop some scores to 0, whatever they were before.
    // A score fixed by hand from its Show math popup (see handFixes.js) changes everything that uses it.
    const hand = fixBy(c.fixes, `ability:${ab}`);
    const score = cond.zeroScores.includes(ab) ? 0 : Math.max(0, racial[ab] + levelUps[ab] + boosts[ab] + (features.abilities[ab] || 0) + (cond[ab] || 0) + fxBase(ab) + hand);
    // Drain lowers the score itself; damage costs −1 on everything the ability does for every 2 points.
    const drain = Math.max(0, Number(c.abilityDrain?.[ab]) || 0);
    const damage = Math.max(0, Number(c.abilityDamage?.[ab]) || 0);
    const drained = Math.max(0, score - drain);
    abilities[ab] = { base: c.abilities[ab], score: drained, mod: mod(drained) - Math.floor(damage / 2), ...(damage && { damage }), ...(drain && { drain }) };
    const modNote = `Modifier ${minus(abilities[ab].mod)}: (${drained} − 10) ÷ 2, rounded down${damage >= 2 ? `, then −${Math.floor(damage / 2)} for ${damage} ability damage` : ''}.`;
    const zeroBy = conditions.filter((n) => (CONDITIONS[String(n).toLowerCase()]?.zeroScores || []).includes(ab));
    abilities[ab].math = zeroBy.length ? shownMath(0, [], `${zeroBy.join(' and ')}: ${ABILITY_WORDS[ab]} is 0. ${modNote}`)
      : shownMath(drained, [['Base', Number(c.abilities[ab]) || 0], [`Race (${race.name})`, racial[ab] - (Number(c.abilities[ab]) || 0)], ['Ability score increases (every 4 levels)', levelUps[ab]], ['Mythic tiers', boosts[ab]],
        ['Class features', features.abilities[ab] || 0], ...condParts((x) => x[ab]), ...fxBase.parts(ab), [fixLabel(c.fixes?.[`ability:${ab}`]?.why), hand], ['Drain', -drain]], modNote, 'Can’t go below 0');
    if (damage && damage >= drained) {
      warnings.push(`${ab.toUpperCase()} damage equals the score: ${ab === 'con' ? 'the character dies' : ab === 'str' || ab === 'dex' ? 'the character is helpless' : 'the character is unconscious'}.`);
    }
  }
  const m = Object.fromEntries(ABILITIES.map((ab) => [ab, abilities[ab].mod]));
  // Rage and spells raising Con don't add rounds of rage, so daily uses count Con without them.
  const fxCon = fxBase('con') - sumEffects([...wornGear, ...gifts, ...mfx.effects, ...overflowFx, ...traitFx])('con');
  const mDaily = fxCon ? { ...m, con: mod(abilities.con.score - fxCon) - Math.floor((abilities.con.damage || 0) / 2) } : m;
  const scores = Object.fromEntries(ABILITIES.map((ab) => [ab, abilities[ab].score]));
  if ((race.traitSpells || []).some((t) => t.minCha && scores.cha < t.minCha)) warnings.push('Fey Magic’s spells need Charisma 11 or more, so they don’t work yet.');

  // Archetype features worked out for each class's level and the character's scores.
  const archDone = archParts.map((p) => ({ ...p, r: featureAt(p.feature.fx, p.cls.levels, m) }));
  const archBonuses = archDone.map((p) => ({ name: p.feature.name, bonuses: p.r.bonuses.filter((b) => !/^(dr|resist:)/.test(b.stat)) }));
  // Class bonuses that need light or no armor, no shield or a melee weapon in hand, or that grow with an ability score.
  const meleeWeapon = worn.some((i) => i.category === 'weapon' && !i.ranged);
  const classBonuses = features.bonuses
    .filter((b) => (!b.armor || b.armor.includes(weight)) && (!b.noShield || !shield) && (!b.melee || meleeWeapon))
    .map((b) => {
      const v = b.value + (b.ab ? (b.positive ? Math.max(0, m[b.ab]) : m[b.ab]) : 0);
      return { name: b.source, bonuses: [{ stat: b.stat, type: b.type, value: b.most != null ? Math.min(b.most, v) : v }] };
    });
  const fx = sumEffects([...(c.effects || []), ...wornGear, ...gifts, ...mfx.effects, ...overflowFx, ...archBonuses, ...classBonuses, ...traitFx]);

  // Feats, with what each one does.
  const chosenFeats = (c.feats || []).map(normalFeat).map((f) => ({ ...f, info: featInfo(f.id) }));
  // Feats racial traits grant (Endurance, Skill Focus in the skill picked) count like any other, but take no slot.
  const grantedFeats = (race.grantedFeats || []).filter((g) => g.level <= Math.max(1, level)).map((g) => ({ id: g.id, choice: g.choice, granted: true, from: g.from, info: featInfo(g.id) }));
  const feats = [...chosenFeats, ...grantedFeats];
  const hasFeat = (slug) => feats.some((f) => f.id.endsWith(`feats/${slug}`));
  for (const f of feats) {
    if (f.info?.choice && !f.choice) warnings.push(`${featLabel(f.id)}: choose ${aOrAn(f.info.choice)} ${f.info.choice}.`);
  }

  // Favored classes: +1 HP or +1 skill rank for each level in that class.
  const favored = (choices.favored || []).slice(0, race.favoredClasses || 1);
  const favoredLevels = (bonus) => sum(favored.filter((f) => f.bonus === bonus)
    .map((f) => sum(classes.filter((k) => k.id === f.classId).map((k) => k.levels))));

  // Mythic tiers: path HP, mythic feats, initiative and mythic power (see mythic.js).
  const mythic = mythicSheet(choices.mythic, { conScore: scores.con });
  if (mythic) mythic.powerUsed = Math.min(mythic.powerMax, Math.max(0, c.mythicPowerUsed || 0));

  // Feat slots: one at 1st level and every odd level, plus human, class and mythic bonus feats.
  const archFeats = sum(archDone.map((p) => p.r.bonusFeats));
  const featSlots = Math.ceil(level / 2) + (race.bonusFeat ? 1 : 0) + best('bonusFeats') + (mythic?.featSlots || 0) + archFeats + sum(customTraits.map((t) => t.bonusFeats || 0));
  if (chosenFeats.length > featSlots) warnings.push(`${countOf(chosenFeats.length, 'feats')} chosen, but only ${featSlots} available.`);
  warnings.push(...featLimitProblems(chosenFeats, classes));

  // Hit points: max die at 1st level, average (rounded up) after that, plus Con, Toughness and favored class.
  const hitDice = perLevel('hitDice');
  // The table's choice: the full die every level, or the full die at 1st and the average (rounded up) after.
  const maxHp = choices.hpMethod === 'max';
  const dieHp = hitDice.reduce((s, d, i) => s + (i === 0 || maxHp ? d : d / 2 + 1), 0);
  const toughness = hasFeat('toughness') ? Math.max(3, level) : 0;
  // Each negative level costs 5 hit points.
  const hpBase = Math.max(level, dieHp + m.con * level + toughness + favoredLevels('hp')) + (mythic?.hpFromTiers || 0) + fx('hp') - 5 * negativeLevels;
  const hpMax = level > 0 ? Math.max(1, hpBase) : hpBase;
  const hpLevelParts = [[maxHp ? `Hit dice (d${hitDice[0] || 0} in full every level)` : `Hit dice (d${hitDice[0] || 0} in full at 1st level, then half the die + 1 a level)`, dieHp], [`Constitution ${signed(m.con)} × ${level} level${level === 1 ? '' : 's'}`, m.con * level],
    ['Toughness', toughness], ['Favored class', favoredLevels('hp')]];
  const hpFloor = Math.max(0, level - sum(hpLevelParts.map(([, v]) => v)));
  const hpMath = shownMath(hpMax, [...hpLevelParts, ['At least 1 a level', hpFloor], ['Mythic tiers', mythic?.hpFromTiers || 0], ...fx.parts('hp'),
    [`${negativeLevels} negative level${negativeLevels === 1 ? '' : 's'} (−5 each)`, -5 * negativeLevels]], undefined, 'At least 1 hit point');
  if (negativeLevels && negativeLevels >= level && level > 0) warnings.push(`${negativeLevels} negative levels, as many as the character’s level: the character dies.`);

  // Armor and shield. Fighter armor training lowers the armor's check penalty and raises its max Dex.
  const training = features.armorTraining;
  // Mage armor and the shield spell don't add to worn armor or a shield: the bigger one counts.
  // Armored Might (mythic) makes worn armor's bonus half again as big, up to half the tier.
  const armorOwn = armor ? (armor.armorBonus || 0) + (armor.enhancement || 0) : 0;
  const might = armor && mfx.armoredMight ? Math.min(Math.floor(armorOwn / 2), mfx.armoredMight) : 0;
  const armorBonus = Math.max(armorOwn + might, fx('ac', ['armor']));
  // Armor Master (mythic) takes away light armor's check penalty and max Dex, then medium's and heavy's, and a shield's penalty.
  const mastered = armor && ['light', 'medium', 'heavy'].slice(0, mfx.armorMaster).includes(weight);
  const shieldFocus = shield ? sum(feats.map((f) => f.info?.shieldBonus || 0)) : 0;
  const shieldBonus = Math.max(shield ? (shield.armorBonus || 0) + (shield.enhancement || 0) + shieldFocus : 0, fx('ac', ['shield']));
  // What the character carries (CRB Table: Carrying Capacity): a medium or heavy load limits Dex to AC and adds a
  // check penalty, like armor; the worse of the two counts.
  const carry = carryingLoad((c.items || []).reduce((n, i) => n + (Number(i.pounds) || 0) * (i.quantity || 1), 0), scores.str, sizeName);
  carry.math.carried = shownMath(carry.carried, (c.items || []).map((i) => [`${i.name}${(i.quantity || 1) > 1 ? ` ×${i.quantity}` : ''}`,
    Math.round((Number(i.pounds) || 0) * (i.quantity || 1) * 100) / 100]));
  const armorMaxDex = armor?.maxDex == null || mastered ? Infinity : armor.maxDex + training;
  const maxDex = Math.min(armorMaxDex, shield?.maxDex == null ? Infinity : shield.maxDex, carry.maxDex);
  const armorCheck = Math.min((armor && !mastered ? Math.min(0, Math.min(0, armor.armorCheck || 0) + training) : 0)
    + (shield && !mfx.armorMaster ? Math.min(0, shield.armorCheck || 0) : 0), carry.check);
  if (carry.load === 'overloaded') warnings.push(`Carrying ${carry.carried} lb., more than a heavy load (${carry.heavy} lb.): the character can only move 5 feet a round.`);

  // AC. Dodge bonuses and Dex are lost when flat-footed; natural armor and the monk's bonus are not.
  const dexToAc = cond.loseDexToAc ? Math.min(0, Math.min(m.dex, maxDex)) : Math.min(m.dex, maxDex);
  const dodge = cond.loseDexToAc ? 0 : (race.dodge || 0) + sum(feats.map((f) => f.info?.dodge || 0)) + fx('ac', ['dodge']);
  const monkAc = features.monkAc !== null && !armor && !shield ? Math.max(0, m.wis) + features.monkAc : 0;
  // A dragon disciple's natural armor increase adds to what the race has.
  const natural = (race.naturalArmor || 0) + features.naturalArmor + fx('ac', ['natural']);
  // Deflection, luck and the like count against touch attacks and when flat-footed too.
  const acOther = cond.ac + fx('ac', ['!armor', '!shield', '!natural', '!dodge']);
  const keepsDexFlatFooted = features.uncannyDodge;
  const ac = {
    total: 10 + armorBonus + shieldBonus + dexToAc + size.acAttack + natural + dodge + monkAc + acOther,
    touch: 10 + dexToAc + size.acAttack + dodge + monkAc + acOther,
    flatFooted: 10 + armorBonus + shieldBonus + (keepsDexFlatFooted ? dexToAc : Math.min(0, dexToAc))
      + size.acAttack + natural + (keepsDexFlatFooted ? dodge : 0) + monkAc + acOther,
  };
  // The same numbers, part by part, for showing the math.
  const armorParts = armorOwn + might >= fx('ac', ['armor']) ? [[armor?.name || 'Armor', armorOwn], ['Armored Might', might]] : fx.parts('ac', ['armor']);
  const shieldOwn = shield ? (shield.armorBonus || 0) + (shield.enhancement || 0) : 0;
  const shieldParts = shieldOwn + shieldFocus >= fx('ac', ['shield']) ? [[shield?.name || 'Shield', shieldOwn], ['Shield Focus', shieldFocus]] : fx.parts('ac', ['shield']);
  const dexLabel = cond.loseDexToAc ? 'Dexterity (lost while flat-footed or helpless; only a penalty counts)'
    : m.dex > maxDex ? `Dexterity (capped at ${signed(maxDex)} by armor or load)` : 'Dexterity';
  const dexPart = [dexLabel, dexToAc];
  const sizePart = [`Size (${sizeName})`, size.acAttack];
  const naturalParts = [['Natural armor (race)', race.naturalArmor || 0], ['Natural armor (class)', features.naturalArmor], ...fx.parts('ac', ['natural'])];
  const dodgeParts = cond.loseDexToAc ? [] : [['Dodge (race)', race.dodge || 0], ...feats.filter((f) => f.info?.dodge).map((f) => [featLabel(f.id), f.info.dodge]), ...fx.parts('ac', ['dodge'])];
  const monkParts = monkAc ? [['Wisdom', Math.max(0, m.wis)], ['Class AC bonus', features.monkAc]] : [];
  const otherAcParts = [...condParts((x) => x.ac), ...fx.parts('ac', ['!armor', '!shield', '!natural', '!dodge'])];
  const acMath = {
    total: shownMath(ac.total, [['Base', 10], ...armorParts, ...shieldParts, dexPart, sizePart, ...naturalParts, ...dodgeParts, ...monkParts, ...otherAcParts]),
    touch: shownMath(ac.touch, [['Base', 10], dexPart, sizePart, ...dodgeParts, ...monkParts, ...otherAcParts], 'Touch AC leaves out armor, shields and natural armor.'),
    flatFooted: shownMath(ac.flatFooted, [['Base', 10], ...armorParts, ...shieldParts, keepsDexFlatFooted ? [`${dexLabel} (uncanny dodge keeps it)`, dexToAc] : [dexLabel, Math.min(0, dexToAc)],
      sizePart, ...naturalParts, ...(keepsDexFlatFooted ? dodgeParts : []), ...monkParts, ...otherAcParts], 'Flat-footed AC leaves out Dexterity and dodge bonuses, unless they’re penalties.'),
  };

  // Saves: class, ability, feats, race, divine grace and conditions.
  const raceSaves = race.saves || {};
  const featSave = (s) => sum(feats.map((f) => f.info?.saves?.[s] || 0));
  const grace = features.divineGrace ? Math.max(0, m.cha) : 0;
  const fxSave = (s) => fx('saves') + fx(s);
  const saves = {
    fortitude: best('fortitude') + m.con + featSave('fortitude') + (raceSaves.fortitude || 0) + grace + cond.saves + fxSave('fortitude'),
    reflex: best('reflex') + m.dex + featSave('reflex') + (raceSaves.reflex || 0) + grace + cond.saves + fxSave('reflex'),
    will: best('will') + m.wis + featSave('will') + (raceSaves.will || 0) + grace + cond.saves + fxSave('will'),
  };
  // Initiative is a Dexterity check, so fear and sickness lower it like any ability check.
  let initiative = m.dex + sum(feats.map((f) => f.info?.initiative || 0)) + cond.initiative + cond.abilityChecks
    + (mythic?.initiativeBonus || 0) + (race.initiative || 0) + fx('initiative');

  // The class levels behind base attack and saves: for gestalt, the track with the better number.
  const trackOf = (key) => {
    const lists = c.gestalt ? [1, 2].map((n) => classes.filter((k) => (k.track ?? 1) === n)) : [classes];
    return lists.reduce((a, b) => (trackTotals(b)[key] > trackTotals(a)[key] ? b : a));
  };
  const SAVE_AB = { fortitude: 'con', reflex: 'dex', will: 'wis' };
  const saveMath = Object.fromEntries(Object.keys(SAVE_AB).map((s) => [s, shownMath(saves[s], [
    ...trackOf(s).map((k) => [`${k.name} ${k.levels} (${k.saves?.[s] === 'good' ? 'good' : 'poor'} save)`, saveFor(k.saves?.[s], k.levels, k.prestige)]),
    [`${ABILITY_WORDS[SAVE_AB[s]]} modifier`, m[SAVE_AB[s]]], ...feats.filter((f) => f.info?.saves?.[s]).map((f) => [featLabel(f.id), f.info.saves[s]]),
    [`Race (${race.name})`, raceSaves[s] || 0], ['Divine grace (Charisma)', grace], ...condParts((x) => x.saves, true), ...fx.parts('saves'), ...fx.parts(s),
  ])]));
  const initParts = [['Dexterity modifier', m.dex], ...feats.filter((f) => f.info?.initiative).map((f) => [featLabel(f.id), f.info.initiative]),
    ...condParts((x) => (x.initiative || 0) + (x.abilityChecks || 0), true), ['Mythic', mythic?.initiativeBonus || 0], [`Race (${race.name})`, race.initiative || 0], ...fx.parts('initiative')];

  // Combat maneuvers. Monks use their monk level for CMB, and Agile Maneuvers uses Dex if it's better.
  const monkBab = features.monkLevels ? babFor('3/4', features.monkLevels) : 0;
  const cmbBab = features.maneuverTraining ? Math.max(bab, bab - monkBab + features.monkLevels) : bab;
  const cmbAbility = hasFeat('agile-maneuvers') ? Math.max(m.str, m.dex) : m.str;
  const fxAttack = fx('attack');
  const fxDamage = fx('damage');
  // Switched-on abilities that count only in melee or at range, and Power Attack and Deadly Aim.
  const powerAttack = fx('power-attack');
  const deadlyAim = fx('deadly-aim');
  const meleeAttack = fx('attack:melee') - powerAttack;
  const rangedAttack = fx('attack:ranged') - deadlyAim;
  const meleeDamage = fx('damage:melee');
  const rangedDamage = fx('damage:ranged') + 2 * deadlyAim;
  // Extra dice from sneak attack, bane and the like, while they're switched on.
  const extraDice = (c.effects || []).map((e) => e.ability?.dice).filter(Boolean).map((d) => ` + ${d}`).join('');
  const cmb = cmbBab + cmbAbility + size.cmb + cond.attack + fxAttack + meleeAttack + fx('cmb');
  // Armor limits Dex to AC but not to CMD.
  const cmdDex = cond.loseDexToAc ? Math.min(0, m.dex) : m.dex;
  const cmd = 10 + bab + m.str + cmdDex + size.cmb + dodge + monkAc + acOther + fx('cmd') - negativeLevels;
  // Parts every melee attack roll shares: conditions, effects, and Power Attack's penalty.
  const meleeRollParts = [...condParts((x) => (x.attack || 0) + (x.meleeAttack || 0), true), ...fx.parts('attack'), ...fx.parts('attack:melee'), ['Power Attack', -powerAttack]];
  const rangedRollParts = [...condParts((x) => x.attack, true), ...fx.parts('attack'), ...fx.parts('attack:ranged'), ['Deadly Aim', -deadlyAim]];
  const cmbMath = shownMath(cmb, [[cmbBab !== bab ? 'Base attack (monk level counts in full)' : 'Base attack', cmbBab],
    [cmbAbility !== m.str ? 'Dexterity (Agile Maneuvers)' : 'Strength', cmbAbility], [`Size (${sizeName})`, size.cmb],
    ...condParts((x) => x.attack, true), ...fx.parts('attack'), ...fx.parts('attack:melee'), ['Power Attack', -powerAttack], ...fx.parts('cmb')]);
  const cmdMath = shownMath(cmd, [['Base', 10], ['Base attack', bab], ['Strength', m.str], [cond.loseDexToAc ? 'Dexterity (lost; only a penalty counts)' : 'Dexterity', cmdDex],
    [`Size (${sizeName})`, size.cmb], ...dodgeParts, ...monkParts, ...otherAcParts, ...fx.parts('cmd'), [`${negativeLevels} negative level${negativeLevels === 1 ? '' : 's'}`, -negativeLevels]]);

  // Speed. Medium and heavy armor slow you down unless your race or armor training says otherwise.
  const slowed = !race.armorDoesNotSlow
    && ((weight === 'medium' && training < 1) || (weight === 'heavy' && training < 2) || carry.load !== 'light');
  // A form's base speed takes the place of the race's.
  const raceSpeed = form?.land != null ? form.land : race.speed + (race.speedBonus || 0);
  let speed = slowed ? slowedSpeed(raceSpeed) : raceSpeed;
  const speedParts = [[form ? `${form.creature} form` : `Race (${race.name})`, raceSpeed], ['Slowed by medium or heavy armor or load', speed - raceSpeed]];
  if (features.fastMovement && weight !== 'heavy' && carry.load !== 'heavy' && carry.load !== 'overloaded') {
    speed += features.fastMovement;
    speedParts.push(['Fast movement', features.fastMovement]);
  }
  if (features.monkSpeed && !armor && !shield && carry.load === 'light') {
    speed += features.monkSpeed;
    speedParts.push(['Fast movement (monk)', features.monkSpeed]);
  }
  // Fleet stacks each time it's taken; the mythic one works in any armor and load.
  const copies = (slug) => feats.filter((f) => f.id.endsWith(`feats/${slug}`)).length;
  if (weight === 'none' || weight === 'light') {
    speed += 5 * copies('fleet');
    speedParts.push([copies('fleet') > 1 ? `Fleet × ${copies('fleet')}` : 'Fleet', 5 * copies('fleet')]);
  }
  speed += 5 * copies('fleet/mythic');
  speedParts.push([copies('fleet/mythic') > 1 ? `Mythic Fleet × ${copies('fleet/mythic')}` : 'Mythic Fleet', 5 * copies('fleet/mythic')]);
  speed += fx('speed');
  speedParts.push(...fx.parts('speed'));
  // Blinded, entangled and exhausted halve speed, rounded down to a 5-foot square.
  if (cond.halfSpeed) {
    const before = speed;
    speed = Math.floor(speed / 10) * 5;
    speedParts.push([`Halved by ${conditions.filter((n) => CONDITIONS[String(n).toLowerCase()]?.halfSpeed).join(' and ')}, to a 5-foot square`, speed - before]);
  }
  // Swim, climb and fly speeds, each with its math by kind (the first word: "fly 60 ft. (good)" is fly).
  const speedMath = {};
  const feet = (text) => Number(/(\d+)/.exec(text)?.[1]) || 0;
  const kindOf = (text) => text.split(' ')[0];
  const said = (text, from) => { speedMath[kindOf(text)] = shownMath(feet(text), [[from, feet(text)]]); return text; };
  const otherSpeeds = form ? form.speeds.map((x) => said(x, `${form.creature} form`))
    : ['swim', 'climb', 'fly'].filter((k) => race[k]).map((k) => said(`${k} ${race[k]} ft.`, `Race (${race.name})`));
  if (features.fly && !race.fly && !form) otherSpeeds.push(said(`fly ${features.fly} ft.`, 'Class feature'));
  // Speeds other abilities give (a rage power's climb speed) where the character has none of that kind.
  for (const g of grants.filter((x) => !x.creature)) for (const sp of g.speeds || []) if (!otherSpeeds.some((x) => kindOf(x) === kindOf(sp))) otherSpeeds.push(said(sp, g.from || 'Ability'));
  // Climbing and Swimming Master (mythic): a speed equal to the land speed, or 30 feet more than the race's.
  for (const k of mfx.speeds) {
    const at = otherSpeeds.findIndex((x) => x.startsWith(k));
    const master = k === 'climb' ? 'Climbing Master (mythic)' : 'Swimming Master (mythic)';
    if (at >= 0) {
      otherSpeeds[at] = `${k} ${race[k] + 30} ft.`;
      speedMath[k] = shownMath(race[k] + 30, [[`Race (${race.name})`, race[k]], [master, 30]]);
    } else {
      otherSpeeds.push(`${k} ${speed} ft.`);
      speedMath[k] = shownMath(speed, [[`${master}: your land speed`, speed]]);
    }
  }
  if (mfx.fly && !otherSpeeds.some((x) => x.startsWith('fly'))) otherSpeeds.push(said(`fly ${mfx.fly} ft.`, 'Mythic'));

  // Weapon attacks.
  const groupBonus = (w) => {
    const groups = choices.weaponTraining || [];
    const mine = weaponGroups(w).map((g) => groups.indexOf(g)).filter((i) => i >= 0 && i < features.weaponTraining);
    return mine.length ? features.weaponTraining - Math.min(...mine) : 0;
  };
  // Weapon and armor proficiency: the classes', the race's weapon familiarity, and proficiency feats.
  const prof = { simple: false, martial: false, weapons: new Set(), light: false, medium: false, heavy: false, shields: false, tower: false };
  for (const k of classes.filter((x) => x.levels > 0)) {
    const p = CLASS_PROFICIENCY[k.id];
    if (!p) continue;
    for (const key of ['simple', 'martial', 'light', 'medium', 'heavy', 'shields', 'tower', 'firearms']) prof[key] = prof[key] || p[key];
    for (const w of p.weapons) prof.weapons.add(w);
  }
  for (const w of race.weaponFamiliarity?.weapons || []) prof.weapons.add(w);
  // Clerics and warpriests are proficient with their deity's favored weapon.
  const deity = c.choices?.deity || null;
  if (deity?.weapon && classes.some((k) => /\/(cleric|warpriest)$/.test(k.id))) prof.weapons.add(deity.weapon);
  for (const ft of feats) {
    const slug = ft.id.split('feats/')[1] || '';
    if (slug === 'simple-weapon-proficiency') prof.simple = true;
    if ((slug === 'martial-weapon-proficiency' || slug === 'exotic-weapon-proficiency') && ft.choice) prof.weapons.add(ft.choice);
    if (slug.startsWith('armor-proficiency/')) prof[slug.split('/')[1]] = true;
    if (slug === 'shield-proficiency') prof.shields = true;
    if (slug === 'tower-shield-proficiency') prof.tower = true;
  }
  const familiarMartial = race.weaponFamiliarity?.martial || [];
  // A character with no classes yet (or a homebrew weapon) isn't held back.
  const checksProficiency = classes.some((x) => x.levels > 0 && CLASS_PROFICIENCY[x.id]);
  const proficientWith = (w) => {
    const known = WEAPONS.find((x) => x.name === w.name);
    if (!checksProficiency || !known || known.name === 'Unarmed strike' || prof.weapons.has(known.name)) return true;
    if (known.firearm && prof.firearms) return true;
    if (known.proficiency === 'simple') return prof.simple || prof.martial;
    if (known.proficiency === 'martial') return prof.martial;
    // "Treats any weapon with the word dwarven in its name as a martial weapon."
    return prof.martial && familiarMartial.some((word) => known.name.toLowerCase().includes(word));
  };
  const armorProficient = !armor || !checksProficiency || prof[armor.weight];
  const shieldProficient = !shield || !checksProficiency || (/tower/i.test(shield.name) ? prof.tower : prof.shields);
  // Armor or a shield you aren't proficient with puts its armor check penalty on your attack rolls.
  const unskilledArmor = (armorProficient ? 0 : Math.min(0, armor.armorCheck || 0)) + (shieldProficient ? 0 : Math.min(0, shield.armorCheck || 0));
  if (!armorProficient) warnings.push(`Not proficient with ${armor.name}: its armor check penalty applies to attack rolls.`);
  if (!shieldProficient) warnings.push(`Not proficient with ${shield.name}: its armor check penalty applies to attack rolls.`);
  const forWeapon = (w, key) => sum(feats.filter((f) => f.choice === w.name).map((f) => (f.info?.[key] === true ? 1 : f.info?.[key] || 0)));
  // A bow shoots arrows, a crossbow bolts, a sling bullets and a firearm bullets or cartridges, counted from the inventory.
  const ammoFor = (w) => {
    const known = WEAPONS.find((x) => x.name === w.name);
    const groups = known?.groups || [];
    const fits = groups.includes('firearms') ? /bullet|cartridge|pellet/i
      : groups.includes('crossbows') ? /\bbolts?\b/i
      : groups.includes('bows') ? /\barrows?\b/i
      : /sling/i.test(w.name) ? /bullet|stone/i
      : /blowgun/i.test(w.name) ? /needle|dart/i : null;
    if (!fits || !w.ranged) return null;
    const stock = (c.items || []).filter((i) => i.category === 'gear' && i.id && fits.test(i.name));
    if (!stock.length) return { count: 0 };
    return { count: stock.reduce((n, i) => n + (i.quantity || 1), 0), itemId: stock[0].id, name: stock[0].name };
  };
  const attacks = worn.filter((i) => i.category === 'weapon').map((w) => {
    const ability = w.attackAbility || (w.ranged ? 'dex' : 'str');
    if (!w.ranged && ability === 'dex' && !hasFeat('weapon-finesse')) warnings.push(`${w.name}: attacking with Dex needs the Weapon Finesse feat.`);
    const classWeapon = features.weaponBonus.filter((b) => !w.ranged && b.weapons.includes(w.name));
    const trained = groupBonus(w) + sum(classWeapon.map((b) => b.attack));
    const made = materialWeapon(w);
    const proficient = proficientWith(w);
    const gun = WEAPONS.find((x) => x.name === w.name)?.firearm;
    const bonus = bab + m[ability] + size.acAttack + (w.enhancement || 0) + made.attack + forWeapon(w, 'attack') + trained
      + cond.attack + (w.ranged ? rangedAttack : cond.meleeAttack + meleeAttack) + fxAttack + (proficient ? 0 : -4) + unskilledArmor;
    // Two-handed weapons add 1½ × a Strength bonus (a penalty still counts once).
    const strDmg = w.ranged ? 0 : (w.twoHanded && m.str > 0 ? Math.floor(m.str * 1.5) : m.str);
    const dmgMod = strDmg + (w.enhancement || 0) + made.damage + forWeapon(w, 'damage') + trained + cond.damage + fxDamage
      + (w.ranged ? rangedDamage : meleeDamage + Math.floor(2 * powerAttack * (w.twoHanded ? 1.5 : 1)));
    const dice = damageForSize(w.damageDice, sizeName);
    // Keen doubles the threat range too, but not on top of Improved Critical.
    const powers = itemAbilities(w);
    const crit = forWeapon(w, 'improvedCritical') || powers.some((p) => p.does.keen) ? improvedCrit(w.crit) : w.crit;
    const extra = powers.filter((p) => p.does.damage).map((p) => p.does.damage);
    const bursts = powers.filter((p) => p.does.burst).map((p) => `${p.name.toLowerCase()} adds ${p.does.burst} on a critical`);
    const powerNotes = [...bursts, ...powers.filter((p) => p.does.note).map((p) => `${p.name}: ${p.does.note}`)];
    // The attack and damage, part by part.
    const weaponFeats = (key) => feats.filter((f) => f.choice === w.name && f.info?.[key]).map((f) => [featLabel(f.id), f.info[key] === true ? 1 : f.info[key]]);
    const trainedParts = [['Weapon training', groupBonus(w)], ...classWeapon.map((b) => ['Class weapon bonus', b.attack])];
    const attackMath = shownMath(bonus, [['Base attack', bab], [`${ABILITY_WORDS[ability] || ability} modifier`, m[ability]], [`Size (${sizeName})`, size.acAttack],
      ['Enhancement', w.enhancement || 0], ['Masterwork', made.attack], ...weaponFeats('attack'), ...trainedParts,
      ...(w.ranged ? rangedRollParts : meleeRollParts), ['Not proficient', proficient ? 0 : -4], ['Armor or shield you aren’t proficient with', unskilledArmor]],
    bab >= 6 ? 'Each extra attack from base attack is 5 lower than the one before.' : undefined);
    const damageMath = dice ? shownMath(dmgMod, [[w.twoHanded && m.str > 0 ? 'Strength × 1½ (two-handed)' : 'Strength', strDmg], ['Enhancement', w.enhancement || 0], ['Material', made.damage],
      ...weaponFeats('damage'), ...trainedParts, ...condParts((x) => x.damage), ...fx.parts('damage'),
      ...(w.ranged ? [...fx.parts('damage:ranged'), ['Deadly Aim', 2 * deadlyAim]] : [...fx.parts('damage:melee'), [w.twoHanded ? 'Power Attack (two-handed)' : 'Power Attack', Math.floor(2 * powerAttack * (w.twoHanded ? 1.5 : 1))]])],
    `Roll ${dice} and add this.`) : null;
    return {
      math: { attack: attackMath, ...(damageMath && { damage: damageMath }) },
      name: w.name,
      // "Adamantine katana", and what the material does that the numbers don't show.
      ...((w.material || w.special?.length || (w.enhancement > 0 && w.entryId)) && { label: materialName(w), note: made.note }),
      ...(!proficient && { proficient: false, note: [made.note, 'not proficient (−4)'].filter(Boolean).join('; ') }),
      ...(gun && { note: [!proficient && 'not proficient (−4)', made.note, `touch AC within ${gun.range} ft.`, `misfires on ${gun.misfire}`, gun.capacity > 1 && `${gun.capacity} shots`].filter(Boolean).join('; ') }),
      bonus,
      attacks: iteratives(bonus, bab),
      damage: dice ? `${dice}${dmgMod ? signed(dmgMod) : ''}${extra.map((x) => ` + ${x}`).join('')}${extraDice}` : null,
      ...(powerNotes.length && { powers: powerNotes }),
      ...(ammoFor(w) && { ammo: ammoFor(w) }),
      crit: crit || null,
    };
  });

  // Monks always have an unarmed strike, with bigger dice as they level.
  if (features.unarmed && !meld) {
    const dice = damageForSize(features.unarmed, sizeName);
    const bonus = bab + m.str + size.acAttack + cond.attack + cond.meleeAttack + fxAttack + meleeAttack;
    const dmg = m.str + cond.damage + fxDamage + meleeDamage + 2 * powerAttack;
    const damage = `${dice}${dmg ? signed(dmg) : ''}${extraDice}`;
    const unarmedRest = [['Strength modifier', m.str], [`Size (${sizeName})`, size.acAttack], ...meleeRollParts];
    const unarmedDamage = shownMath(dmg, [['Strength', m.str], ...condParts((x) => x.damage), ...fx.parts('damage'), ...fx.parts('damage:melee'), ['Power Attack', 2 * powerAttack]], `Roll ${dice} and add this.`);
    attacks.push({ name: 'Unarmed strike', bonus, attacks: iteratives(bonus, bab), damage, crit: '×2',
      math: { attack: shownMath(bonus, [['Base attack', bab], ...unarmedRest]), damage: unarmedDamage } });
    // Flurry of blows, on a full attack. A monk uses his monk level as his base attack, at −2, with extra attacks at
    // his best bonus (and at −5 and −10 at 8th and 15th level). An unchained monk gets one more attack (two from 11th).
    const flurry = features.notes.some(([, t]) => /^Flurry/.test(t));
    const monk = classes.find((k) => /classes\/monk$/.test(k.id));
    const unchainedMonk = classes.find((k) => /classes\/monk-unchained$/.test(k.id));
    if (flurry && (monk || unchainedMonk)) {
      const fBab = monk ? bab - babFor('3/4', monk.levels) + monk.levels : bab;
      const top = bonus - bab + fBab - (monk ? 2 : 0);
      const list = iteratives(top, fBab).split('/').map(Number);
      const more = monk ? [top, ...(monk.levels >= 8 ? [top - 5] : []), ...(monk.levels >= 15 ? [top - 10] : [])]
        : [top, ...(unchainedMonk.levels >= 11 ? [top] : [])];
      const all = [...list, ...more].sort((a, b2) => b2 - a);
      attacks.push({ name: 'Flurry of blows', bonus: top, attacks: all.map(signed).join('/'), damage, crit: '×2', note: 'full attack only, with unarmed strikes and monk weapons',
        math: { attack: shownMath(top, [[monk ? 'Monk level as base attack' : 'Base attack', fBab], ...unarmedRest, ['Flurry of blows', monk ? -2 : 0]], 'The first attack; the rest are listed beside it.'), damage: unarmedDamage } });
    }
  }

  // The lines a full attack can add attacks to (haste, a ninja's ki).
  const fullAttack = new Set(attacks);

  // Natural attacks: a form's (wild shape), or the race's and class's (a tengu's bite), and any an ability gives while
  // it's on (a rage power's claws). Bestiary rules: secondary ones (and all of them next to weapons) are at −5 (−2 with
  // Multiattack) with half Strength; a lone natural attack adds 1½ × Strength. Weapon Finesse lets Dex hit.
  const withWeapons = attacks.length > 0;
  const naturals = [...(form ? form.attacks.map((a) => ({ ...a, atSize: form.size || sizeName })) : [...(race.naturalAttacks || []), ...features.naturalAttacks]),
    ...grants.filter((g) => !g.creature).flatMap((g) => g.attacks || [])];
  const lone = !withWeapons && naturals.length === 1 && (naturals[0].count || 1) === 1;
  const natHit = hasFeat('weapon-finesse') ? Math.max(m.str, m.dex) : m.str;
  for (const nat of naturals) {
    // Spirit wisps (a rage power) hit with base attack and Charisma, on their own.
    if (nat.hitWith) {
      const hit = bab + m[nat.hitWith];
      attacks.push({ name: nat.name, bonus: hit, attacks: signed(hit), damage: `${nat.damage}${m[nat.hitWith] ? signed(m[nat.hitWith]) : ''}`, crit: '×2', note: [nat.note, nat.from].filter(Boolean).join('; '),
        math: { attack: shownMath(hit, [['Base attack', bab], [`${ABILITY_WORDS[nat.hitWith]} modifier`, m[nat.hitWith]]]), damage: shownMath(m[nat.hitWith], [[ABILITY_WORDS[nat.hitWith], m[nat.hitWith]]], `Roll ${nat.damage} and add this.`) } });
      continue;
    }
    // Next to a weapon they're all secondary; without one they're at full bonus, so both lines are shown.
    pushNatural(nat, withWeapons || nat.secondary, lone, withWeapons ? ' (secondary)' : nat.secondary ? ' (secondary)' : '', withWeapons ? 'alongside weapon attacks' : null);
    if (withWeapons && !nat.secondary) pushNatural(nat, false, naturals.length === 1 && (nat.count || 1) === 1, ' (without weapons)', 'when you attack only with natural attacks');
  }
  /** One natural attack's line: secondary or not, and whether it's the only natural attack (1½ × Strength). */
  function pushNatural(nat, secondary, lone, suffix, when) {
    // Dice the form lists are for its own size; the rest are a Medium creature's.
    const dice = nat.atSize ? damageForSize(nat.damage, sizeName, nat.atSize) : damageForSize(nat.damage, sizeName);
    const strDmg = m.str < 0 ? m.str : secondary ? Math.floor(m.str / 2) : lone ? Math.floor(m.str * 1.5) : m.str;
    const pa = Math.floor(2 * powerAttack * (secondary ? 0.5 : lone ? 1.5 : 1));
    const bonus = bab + natHit + size.acAttack + cond.attack + cond.meleeAttack + fxAttack + meleeAttack - (secondary ? (hasFeat('multiattack') ? 2 : 5) : 0);
    const dmg = strDmg + cond.damage + fxDamage + meleeDamage + pa;
    const said = [nat.plus?.length && `plus ${nat.plus.join(' and ')}`, when, nat.note, nat.from].filter(Boolean).join('; ');
    attacks.push({
      name: `${(nat.count || 1) > 1 ? `${nat.count} × ` : ''}${nat.name}${suffix}`,
      bonus,
      attacks: signed(bonus),
      damage: `${dice}${dmg ? signed(dmg) : ''}${extraDice}`,
      crit: nat.crit || '×2',
      ...(said && { note: said }),
      math: {
        attack: shownMath(bonus, [['Base attack', bab], [natHit !== m.str ? 'Dexterity (Weapon Finesse)' : 'Strength', natHit], [`Size (${sizeName})`, size.acAttack], ...meleeRollParts,
          [hasFeat('multiattack') ? 'Secondary attack (Multiattack)' : 'Secondary attack', secondary ? -(hasFeat('multiattack') ? 2 : 5) : 0]]),
        damage: shownMath(dmg, [[secondary && m.str > 0 ? 'Strength × ½ (secondary)' : lone && m.str > 0 ? 'Strength × 1½ (only natural attack)' : 'Strength', strDmg],
          ...condParts((x) => x.damage), ...fx.parts('damage'), ...fx.parts('damage:melee'), ['Power Attack', pa]], `Roll ${dice} and add this.`),
      },
    });
  }

  // Kinetic blasts: ranged attacks (energy ones against touch AC), with elemental overflow's bonuses from the burn she has.
  if (kin) {
    const element = pickedOptions(kin, choices).find((o) => o.group.key === 'element')?.option.name;
    for (const [name, kind, type] of blastsOf(element)) {
      const bonus = bab + m.dex + size.acAttack + cond.attack + fxAttack + rangedAttack + (overflow?.attack || 0);
      attacks.push({
        name, bonus, attacks: signed(bonus), damage: blastDamage(kind, kin.levels, m.con, overflow?.damage || 0), crit: '×2',
        math: { attack: shownMath(bonus, [['Base attack', bab], ['Dexterity modifier', m.dex], [`Size (${sizeName})`, size.acAttack],
          ...condParts((x) => x.attack, true), ...fx.parts('attack'), ...fx.parts('attack:ranged'), ['Deadly Aim', -deadlyAim], ['Elemental overflow', overflow?.attack || 0]]) },
        note: [kind === 'physical' ? `${type}; range 30 ft.; counts as magic` : `${type}; ranged touch, range 30 ft.; spell resistance applies`,
          overflow?.attack && `includes elemental overflow +${overflow.attack}/+${overflow.damage}`].filter(Boolean).join('; '),
      });
    }
    if (overflow?.ignore) note('ac', `Elemental overflow: ${overflow.ignore}% chance to ignore a critical hit or sneak attack`, kin.name);
  }

  // Extra attacks at the best bonus on a full attack (haste, a ninja's ki), and a monk's ki attack on a flurry.
  for (const at of attacks) {
    const more = (fullAttack.has(at) ? fx('extra-attack') : 0) + (at.name === 'Flurry of blows' ? fx('flurry-attack') : 0);
    if (!more || !at.attacks) continue;
    at.attacks = [...Array(more).fill(signed(at.bonus)), at.attacks].join('/');
    at.note = [at.note, `${more} more at the best bonus this round`].filter(Boolean).join('; ');
  }

  // Skills.
  const raceSkillChoices = (choices.raceSkills || []).slice(0, race.skillChoices?.count || 0);
  const classSkills = [
    ...new Set([...tracks.flatMap((t) => t.classSkills), ...(race.classSkills || []),
      ...(race.skillChoices?.classSkill ? raceSkillChoices : []), ...customTraits.flatMap((t) => t.classSkills || [])]),
  ];
  const ranksSpent = sum(Object.values(c.skills || {}));
  const ranksAvailable = sum(perLevel('ranks').map((r) => Math.max(1, r + m.int)))
    + (race.bonusSkillRanksPerLevel || 0) * level + favoredLevels('skill');
  if (ranksSpent > ranksAvailable) warnings.push(`${ranksSpent} skill ranks spent, but only ${ranksAvailable} available.`);

  // Skills with kinds show up when they have ranks or a bonus, like a ratfolk's Craft (alchemy).
  const named = [...Object.keys(c.skills || {}), ...Object.keys(race.skills || {}), ...raceSkillChoices,
    ...Object.keys(features.skills), ...feats.filter((f) => f.info?.skillFocus).map((f) => f.choice),
    choices.raceSkillFocus, ...(race.kindSkills || [])].filter(Boolean);
  const skillNames = SKILLS.flatMap((s) => {
    if (s.name === 'Knowledge') return KNOWLEDGES.map((k) => `Knowledge (${k})`);
    const specific = [...new Set(named.filter((n) => baseSkill(n) === s.name && n !== s.name))];
    return specific.length ? specific : [s.name];
  });
  const skillFocusOn = [...feats.filter((f) => f.info?.skillFocus).map((f) => f.choice), race.skillFocusChoice ? choices.raceSkillFocus : null];
  const skills = skillNames.map((name) => {
    const def = SKILLS.find((s) => s.name === baseSkill(name));
    const ranks = c.skills?.[name] || 0;
    if (ranks > level) warnings.push(`${name}: ${ranks} ranks is more than your level (${level}).`);
    const classSkill = features.allClassSkills || isClassSkill(name, classSkills);
    const atTen = ranks >= 10;
    const featBonus = sum(feats.map((f) => (f.info?.skillPair?.includes(name) ? (atTen ? 4 : 2) : 0)))
      + skillFocusOn.filter((s) => s === name).length * (atTen ? 6 : 3);
    const total = ranks + m[def.ability.toLowerCase()]
      + (classSkill && ranks > 0 ? 3 : 0)
      + (race.skills?.[name] || 0)
      + Math.floor(level * (race.levelSkills?.[name] || 0))
      + (raceSkillChoices.includes(name) ? race.skillChoices.bonus : 0)
      + (name === 'Swim' && race.swim ? 8 : 0)
      + (name === 'Climb' && race.climb ? 8 : 0)
      + (name === 'Stealth' ? size.stealth : 0)
      + (name === 'Fly' ? size.fly : 0)
      + (name === 'Intimidate' && hasFeat('intimidating-prowess') ? m.str : 0)
      + (features.skills[name] || 0)
      + (def.name === 'Knowledge' ? features.knowledgeBonus : 0)
      + featBonus
      + (def.armorCheck ? armorCheck : 0)
      + cond.skillsAll + (cond.skillsByAbility[def.ability] || 0) + (cond.skillsNamed[name] || 0) + fx('skills')
      + fx(`skill:${name}`) + (name !== baseSkill(name) ? fx(`skill:${baseSkill(name)}`) : 0)
      + (idfx.skills[name] || 0);
    const untrained = features.allUntrained || (def.name === 'Knowledge' && features.knowledgeUntrained);
    const ab = def.ability.toLowerCase();
    const math = shownMath(total, [['Ranks', ranks], [`${ABILITY_WORDS[ab]} modifier`, m[ab]], ['Class skill (with a rank)', classSkill && ranks > 0 ? 3 : 0],
      [`Race (${race.name})`, race.skills?.[name] || 0], [`Race (${race.name}, by level)`, Math.floor(level * (race.levelSkills?.[name] || 0))],
      ['Race (picked skill)', raceSkillChoices.includes(name) ? race.skillChoices.bonus : 0],
      ['Swim speed', name === 'Swim' && race.swim ? 8 : 0], ['Climb speed', name === 'Climb' && race.climb ? 8 : 0],
      [`Size (${sizeName})`, name === 'Stealth' ? size.stealth : name === 'Fly' ? size.fly : 0], ['Intimidating Prowess (Strength)', name === 'Intimidate' && hasFeat('intimidating-prowess') ? m.str : 0],
      ['Class features', features.skills[name] || 0], ['Class features (Knowledge)', def.name === 'Knowledge' ? features.knowledgeBonus : 0],
      ...feats.filter((f) => f.info?.skillPair?.includes(name)).map((f) => [featLabel(f.id), atTen ? 4 : 2]),
      ...skillFocusOn.filter((s) => s === name).map(() => ['Skill Focus', atTen ? 6 : 3]),
      ['Armor check penalty', def.armorCheck ? armorCheck : 0],
      ...condParts((x) => (x.skills?.all || 0) + (x.skills?.[def.ability] || 0) + (x.skillsNamed?.[name] || 0), true),
      ...fx.parts('skills'), ...fx.parts(`skill:${name}`), ...(name !== baseSkill(name) ? fx.parts(`skill:${baseSkill(name)}`) : []),
      ['Vigilante identity', idfx.skills[name] || 0]], atTen && (featBonus ? 'Skill feats give more from 10 ranks on.' : undefined));
    return { name, ability: def.ability, ranks, classSkill, total, usable: !(def.trainedOnly && ranks === 0 && !untrained), math };
  });

  // Situational bonuses: race, feats and class features, with numbers filled in.
  const paAttack = 1 + Math.floor(bab / 4);
  const fill = (text, choice = '') => text
    .replace(/\{level\}/g, level).replace(/\{paAttack\}/g, paAttack).replace(/\{paDamage\}/g, paAttack * 2)
    .replace(/\{paDamage2h\}/g, paAttack * 3).replace(/\{aoo\}/g, 1 + Math.max(0, m.dex))
    .replace(/\{con\}/g, scores.con).replace(/\{choice\}/g, choice);
  for (const [target, text] of race.situational || []) note(target, fill(text), race.name);
  for (const f of feats) if (f.info?.note) note(f.info.note[0], fill(f.info.note[1], f.choice), 'Feat');
  for (const [target, text, source] of features.notes) note(target, text, source);
  for (const p of archDone) for (const n of p.r.featNames) note('other', `Bonus feat: ${n}`, p.archetype);
  if (mythic) note('other', `Surge: spend one use of mythic power to add ${mythic.surge} to any d20 roll you just made`, 'Mythic');
  if (mythic?.tier >= 5) note('saves', 'Mythic Saving Throws: a successful save against a non-mythic effect means no effect at all', 'Mythic');

  const armorSr = Math.max(0, ...wornAbilities.map((w) => w.sr));
  const spellResistance = Math.max(race.spellResistance ? race.spellResistance + level : 0, armorSr) || null;
  const srMath = !spellResistance ? null : armorSr >= (race.spellResistance ? race.spellResistance + level : 0)
    ? shownMath(armorSr, [[`From ${wornAbilities.find((w) => w.sr === armorSr)?.item.name || 'armor'}`, armorSr]], 'Only the best spell resistance counts.')
    : shownMath(spellResistance, [[`Race (${race.name})`, race.spellResistance], ['Character level', level]], 'Only the best spell resistance counts.');
  for (const w of wornAbilities) for (const n of w.notes) note('ac', n, w.item.name);
  // Damage reduction and energy resistance: the best of each kind, from armor, race and archetypes.
  // Each with where it comes from, for showing the math.
  const drs = [...(armorStuff?.dr ? [{ value: armorStuff.dr, type: '—', from: wornArmor.name }] : []),
    ...archDone.flatMap((p) => p.r.bonuses.filter((b) => b.stat === 'dr').map((b) => ({ value: b.value, type: b.type, from: p.archetype }))), ...features.dr,
    ...[...wornGear, ...(c.effects || [])].flatMap((g) => (g.bonuses || []).filter((b) => b.stat === 'dr').map((b) => ({ value: b.value, type: b.type, from: g.name }))),
    ...mfx.dr.map((d) => ({ ...d, from: d.from || 'Mythic' }))];
  const drBest = {};
  const drFrom = {};
  for (const d of drs) {
    if (d.value <= (drBest[d.type] || 0)) continue;
    drBest[d.type] = d.value;
    drFrom[d.type] = d.from || 'Ability';
  }
  // Increased Damage Reduction (a rage power) adds to the DR/— the character has.
  const drMoreList = (c.effects || []).flatMap((e) => (e.bonuses || []).filter((x) => x.stat === 'dr+').map((x) => [e.name, x.value]));
  const drMore = sum(drMoreList.map(([, v]) => v));
  if (drMore) drBest['—'] = (drBest['—'] || 0) + drMore;
  // Only the best of each kind counts; the rest are named in the note.
  const bestNote = (list, kind, best) => {
    const others = list.filter((d) => d.type === kind && d.from !== best).map((d) => `${d.from} ${d.value}`);
    return others.length ? `Only the best of each kind counts, so these don’t add: ${others.join(', ')}.` : undefined;
  };
  const drMath = Object.fromEntries(Object.entries(drBest).filter(([, v]) => v > 0).map(([t, v]) => [t,
    shownMath(v, [[drFrom[t] || 'Damage reduction', v - (t === '—' ? drMore : 0)], ...(t === '—' ? drMoreList : [])], bestNote(drs, t, drFrom[t]))]));
  const resists = [];
  // A race's "cold, electricity or fire 5" (pick one) stays as written.
  const plainResist = /^\w+ \d+(, \w+ \d+)*$/.test(race.resist || '');
  if (plainResist) {
    for (const part of race.resist.split(/,\s*/)) {
      const [kind, n] = part.split(' ');
      resists.push({ type: kind, value: Number(n), from: `Race (${race.name})` });
    }
  }
  for (const p of [...archDone.map((x) => ({ bonuses: x.r.bonuses, name: x.archetype })), ...wornGear, ...(c.effects || [])]) {
    for (const b of (p.bonuses || []).filter((x) => x.stat.startsWith('resist:'))) resists.push({ type: b.stat.slice(7), value: b.value, from: p.name || 'Ability' });
  }
  const resistBest = {};
  const resistFrom = {};
  for (const r of resists) {
    if (r.value <= (resistBest[r.type] || 0)) continue;
    resistBest[r.type] = r.value;
    resistFrom[r.type] = r.from;
  }
  const resistMath = Object.fromEntries(Object.entries(resistBest).filter(([, v]) => v > 0)
    .map(([t, v]) => [t, shownMath(v, [[resistFrom[t], v]], bestNote(resists, t, resistFrom[t]))]));
  const drText = Object.entries(drBest).filter(([, v]) => v > 0).map(([t, v]) => `${v}/${t}`).join(', ') || null;
  const resistText = [!plainResist && race.resist, ...Object.entries(resistBest).filter(([, v]) => v > 0).map(([t, v]) => `${t} ${v}`)]
    .filter(Boolean).join(', ') || null;

  // What each bonus of an active effect really adds: bonuses of one type don't add up, so a smaller one adds nothing.
  // In the same order as each effect's bonuses, by effect id.
  const ADDS_UP = new Set(['dodge', 'untyped', 'circumstance']);
  const effectMath = Object.fromEntries((c.effects || []).filter((e) => e.id != null).map((e) => [e.id, (e.bonuses || []).map((b) => {
    const label = `${e.name}${b.value >= 0 && b.type && b.type !== 'untyped' ? ` (${b.type})` : ''}`;
    const cast = b.cl ? ` Cast at caster level ${b.cl}.` : '';
    const counts = (why) => shownMath(b.value, [[label, b.value]], `${why}${cast}`);
    const beaten = (by) => shownMath(0, [[label, b.value], [`${by} is as good or better`, -b.value]],
      `Bonuses of one type don’t add up: only the biggest counts.${cast}`);
    if (!Number.isFinite(b.value)) return null;
    if (b.stat === 'dr') return drFrom[b.type] === e.name ? counts('The best damage reduction of its kind, so it counts.') : beaten(drFrom[b.type] || 'Another');
    if (b.stat.startsWith('resist:')) {
      const t = b.stat.slice(7);
      return resistFrom[t] === e.name ? counts('The best resistance of its kind, so it counts.') : beaten(resistFrom[t] || 'Another');
    }
    if (b.value < 0) return counts('Penalties always add up.');
    if (b.stat === 'dr+' || ADDS_UP.has(b.type) || !b.type) return counts(`${b.stat === 'dr+' ? 'It adds to your DR/—.' : `${b.type ? `${b.type[0].toUpperCase()}${b.type.slice(1)}` : 'Untyped'} bonuses add up.`}`);
    // Worn armor or a shield counts instead of mage armor or the shield spell when it's as good.
    if (b.stat === 'ac' && b.type === 'armor' && armor && armorOwn + might >= b.value) return beaten(armor.name);
    if (b.stat === 'ac' && b.type === 'shield' && shield && shieldOwn + shieldFocus >= b.value) return beaten(shield.name);
    const [best] = (ABILITIES.includes(b.stat) ? fxBase : fx).parts(b.stat, [b.type]);
    return !best || best[0] === label ? counts(`The biggest ${b.type} bonus to it, so it counts.`) : beaten(best[0].replace(/ \(\w+\)$/, ''));
  })]));

  const languages = languagesOf(race, classes, m, c.skills, choices.languages, warnings);
  const spells = spellcasting(classes, m, scores, {
    spellbook: c.spellbook, slotsUsed: c.spellSlotsUsed, choices, feats: c.feats, grants: c.spellGrants, fewer: new Set(archDone.filter((p) => p.r.fewerSpells).map((p) => p.cls.id)),
  });
  // Negative levels lower caster level too.
  if (negativeLevels) {
    const less = (mm, total) => shownMath(total, [...mm.parts, [`${negativeLevels} negative level${negativeLevels === 1 ? '' : 's'}`, -negativeLevels]], mm.note, 'Can’t go below 0');
    for (const sp of spells) {
      sp.casterLevel = Math.max(0, sp.casterLevel - negativeLevels);
      sp.concentration -= negativeLevels;
      sp.math.casterLevel = less(sp.math.casterLevel, sp.casterLevel);
      sp.math.concentration = less(sp.math.concentration, sp.concentration);
    }
  }
  // Classes that need an alignment: a paladin is lawful good, a barbarian can't be lawful.
  // Beyond Morality (mythic) means no alignment, so none of this applies.
  for (const k of mfx.beyondMorality ? [] : classes) {
    const allowed = CLASS_ALIGNMENT[k.id];
    if (allowed && c.alignment && !allowed.includes(c.alignment)) warnings.push(`${k.name} needs to be ${allowed.join(', ')}; this character is ${c.alignment}.`);
    // A vigilante qualifies only if both identities' alignments do.
    const other = identity?.vigilante.alignment;
    if (allowed && other && other !== c.alignment && !allowed.includes(other)) warnings.push(`${k.name} needs to be ${allowed.join(', ')}; the vigilante identity is ${other}.`);
  }
  const abilityTexts = classAbilities(classes, choices, m);
  const optionTexts = archDone.filter((p) => p.r.text).map((p) => ({
    classId: p.cls.id, archetype: p.archetype, name: p.feature.name, level: p.feature.level || 1, text: p.r.text, numbers: p.r.numbers, ...(p.choice && { choice: true }),
  }));

  const dailyTexts = mDaily === m ? abilityTexts : classAbilities(classes, choices, mDaily);
  const daily = dailyUses({
    classes, m: mDaily, scores, level, raceName: race.name, raceTraits: race.chosenTraits || [], usedToday: c.dailyUsed || {},
    traitSpells: (race.traitSpells || []).filter((t) => !t.minCha || scores.cha >= t.minCha),
    replacedFor: (cls) => replacedBy(pickedArchetypes(cls, choices)), covers,
    featIds: feats.map((f) => f.id), spells,
    // An unsworn shaman's spirit magic starts at 2nd level, with her first wandering spirit.
    noSpiritMagic: classes.filter((k) => k.levels < 2 && pickedArchetypes(k, choices).some((a) => a.id.endsWith('/unsworn-shaman'))).map((k) => k.id),
    // Psychic Adept and the like: the spell picked, its uses a day and its save DC (from Intelligence).
    featSpells: feats.filter((f) => f.info?.spell && f.choice).map((f) => ({ feat: f.id.split('/').pop(), name: f.choice, from: featLabel(f.id), perDay: f.info.spell.perDay, dc: f.info.spell.dc + m.int })),
    buffer: buffer && { classId: kin.id, from: kin.name, ...buffer },
    worked: [...dailyTexts.map((f) => ({ ...f, from: f.className })), ...optionTexts.map((f) => ({ ...f, from: f.archetype }))],
  });
  // Each spell level's spirit magic for the day, with the spells the shaman's spirits grant at that level.
  for (const sp of spells) {
    for (const l of sp.levels) {
      const box = daily.find((d) => d.key === spiritMagicKey(sp.classId, l.level));
      if (!box) continue;
      l.spirit = { key: box.key, max: box.max, left: box.max - box.used, spells: (c.spiritSpells || []).filter((s) => s.classId === sp.classId && s.level === l.level) };
    }
  }
  // Panache and grit deeds: the ones that work with a point left go into the numbers; the rest spend points (see deeds.js).
  const deeds = deedsOf(classes, (cls) => replacedBy(pickedArchetypes(cls, choices)), m);
  for (const d of deeds) {
    const pool = daily.find((x) => x.name === d.pool && x.key.startsWith(d.classId));
    if (!pool || pool.max - pool.used < 1) {
      if (d.keep.length) note('other', `${d.keep.map((k) => k.name).join(', ')}: need at least 1 ${d.pool.toLowerCase()} point`, d.className);
      continue;
    }
    for (const k of d.keep) {
      initiative += k.initiative || 0;
      initParts.push([k.name, k.initiative || 0]);
      if (k.saves) note('saves', k.saves, k.name);
      else if (!k.precise && !k.initiative) note('other', `${k.name}: ${k.note}`, d.className);
      // Precise strike: the swashbuckler level as precision damage with light or one-handed piercing melee weapons.
      if (k.precise) {
        for (const at of attacks) {
          const w = worn.find((i) => i.category === 'weapon' && i.name === at.name);
          if (!w || !PIERCING.includes(w.name) || !at.damage) continue;
          at.damage = at.damage.replace(/^(\d+d\d+)([+−-]\d+)?/, (all, dice, mod) => `${dice}${signed(Number((mod || '0').replace('−', '-')) + k.precise)}`);
          at.note = [at.note, `includes precise strike +${k.precise}`].filter(Boolean).join('; ');
          const dm = at.math?.damage;
          if (dm) at.math.damage = shownMath(dm.total + k.precise, [...dm.parts, ['Precise strike', k.precise]], dm.note);
        }
      }
    }
  }
  // Ki strike: unarmed strikes count as magic (and more as the monk levels) while at least 1 ki point is left.
  for (const k of classes) {
    const first = kiPoolLevel(k);
    const kinds = first != null && !/ninja$/.test(k.id) && kiStrike(k.levels, first);
    if (!kinds || replacedBy(pickedArchetypes(k, choices)).some((r) => r.base.startsWith('ki pool'))) continue;
    const pool = daily.find((x) => x.name.toLowerCase() === 'ki pool' && x.key.startsWith(k.id));
    const said = pool && pool.max - pool.used >= 1 ? `ki strike: counts as ${kinds.join(', ')} for damage reduction` : 'ki strike: needs at least 1 ki point';
    for (const at of attacks.filter((x) => x.name === 'Unarmed strike' || x.name === 'Flurry of blows')) at.note = [at.note, said].filter(Boolean).join('; ');
  }
  const bufferRow = kin && daily.find((d) => d.key === `${kin.id}:internal-buffer`);
  const actions = [
    ...classActions(classes, (cls) => replacedBy(pickedArchetypes(cls, choices)), {
      m, hd: level, alignment: identity ? identity.alignment : c.alignment,
      archText: (cls, feature) => archDone.find((p) => p.cls.id === cls.id && p.feature.name.toLowerCase().replace(/\s*\(.*\)$/, '') === feature)?.r.text ?? null,
      // The rage powers picked, with their numbers worked out for the class level.
      ragePowers: (cls) => pickedOptions(cls, choices).filter((o) => o.group.key === 'ragePower')
        .map(({ option }) => ({ name: option.name, text: option.features.map((f) => featureAt(f.fx, cls.levels, m)?.text || '').join(' ') })),
      // A bloodrager's bloodline powers reached, which work while bloodraging.
      bloodline: (cls) => pickedOptions(cls, choices).filter((o) => o.group.key === 'bloodline')
        .flatMap(({ option }) => option.features.filter((f) => (f.level || 1) <= cls.levels && !/^bonus (feats|spells)$/i.test(f.name)))
        .map((f) => ({ name: f.name, text: featureAt(f.fx, cls.levels, m)?.text || '' })),
      land: raceSpeed + (features.fastMovement || 0),
    }),
    ...deeds.flatMap((d) => d.actions),
    // A stalker vigilante's hidden strike: 1d8 precision damage, 1d8 more at 3rd level and every 2 levels after.
    ...classes.filter((k) => /classes\/vigilante$/.test(k.id) && pickedOptions(k, choices).some((o) => /\/stalker$/.test(o.option.id))).map((k) => ({
      key: 'hidden-strike', name: 'Hidden strike', dice: `${1 + Math.floor((k.levels - 1) / 2)}d8`, from: k.name, classId: k.id,
      note: 'precision damage against a foe unaware of you, one who thinks you’re an ally, or one startling appearance left flat-footed; d4s instead of d8s against a foe you flank or that’s denied its Dex to AC',
    })),
    // A warpriest's blessings and a shifter's minor forms, from the options picked.
    ...classes.flatMap((k) => {
      const picked = (key) => pickedOptions(k, choices).filter((o) => o.group.key === key);
      const worked = (f) => featureAt(f.fx, k.levels, m)?.text || '';
      if (/classes\/warpriest$/.test(k.id)) {
        return blessingActions(k, picked('blessing').flatMap(({ option }) => option.features.filter((f) => (f.level || 1) <= k.levels).map((f) => ({ name: f.name, text: worked(f) }))));
      }
      if (/classes\/shifter$/.test(k.id)) return aspectActions(k, picked('aspect').map(({ option }) => ({ name: option.name, text: option.features.map(worked).join(' ') })));
      const gone = replacedBy(pickedArchetypes(k, choices)).map((r) => r.base);
      // An investigator's inspiration, with the talents that change it (see inspiration.js).
      if (/classes\/investigator$/.test(k.id)) {
        if (gone.includes('inspiration')) return [];
        return [inspirationAction(k, picked('talent').map(({ option }) => ({ name: option.name, text: option.features.map(worked).join(' ') })),
          k.levels >= 20 && !gone.includes('true inspiration'))];
      }
      // What a monk or ninja spends ki on, and the ki powers and ninja tricks picked that spend it (see ki.js).
      if (kiPoolLevel(k) != null) {
        const base = kiActions(k, gone);
        if (!base.length) return [];
        const picks = [...picked('kiPower'), ...picked('trick')].map(({ option }) => ({ name: option.name, text: option.features.map(worked).join(' ') }));
        return [...base, ...kiOptionActions(k, picks, base.map((a) => a.key))];
      }
      return [];
    }),
    // A kinetic blast with an infusion picked: it adds the infusion's burn (less infusion specialization).
    ...(kin ? [{
      key: 'kinetic-blast', name: 'Kinetic blast', from: kin.name, classId: kin.id, daily: 'Burn', instant: true, burnCost: true, gather: gatherOptions(kin.levels),
      options: infusionOptions(pickedOptions(kin, choices).filter((o) => o.group.key === 'infusion' || (o.group.mixed && infusionIds.has(o.option.id)))
        .map(({ option }) => ({ name: option.name, text: option.features.map((f) => featureAt(f.fx, kin.levels, m)?.text || '').join(' ') })), kin.levels),
      note: 'pick an infusion and how you gathered power, and the burn left is added for you; gathering needs both hands free, and damage before the blast means a concentration check (DC 10 + damage + the blast’s level) or that burn anyway',
      ...(bufferRow && { buffer: { key: bufferRow.key, left: bufferRow.max - bufferRow.used } }),
    }] : []),
    // Filling the internal buffer: 1 burn for a point stored, or a leshykineticist's hour of sunlight.
    ...(bufferRow ? [{
      key: 'internal-buffer', name: 'Fill internal buffer', from: kin.name, classId: kin.id, instant: true, fills: bufferRow.key, full: bufferRow.used === 0,
      ...(buffer.sun ? { daily: 'Photosynthetic Buffer', note: 'an hour motionless in plant form in sunlight, once a day: fills the buffer without burn' }
        : { daily: 'Burn', cost: 1, note: 'a full-round action: accepts 1 burn to store 1 point, which can take 1 burn off a later wild talent' }),
    }] : []),
    ...generalActions({ bab, featIds: feats.map((f) => f.id), acrobaticsRanks: c.skills?.Acrobatics || 0, casterLevel: Math.max(0, ...spells.map((s) => s.casterLevel)) }),
  ].map((a) => {
    const use = a.daily && daily.find((d) => d.name.toLowerCase() === a.daily.toLowerCase() && (!a.classId || d.key.startsWith(a.classId)));
    // A rage power only starts while raging, and one used once per rage waits for the next rage.
    const parent = a.needs && (c.effects || []).find((e) => a.needs.includes(e.ability?.key));
    return { ...a, daily: use ? { key: use.key, left: use.max - use.used, max: use.max, unit: use.unit } : null,
      ...(a.needs && { waiting: !parent, spent: Boolean(a.oncePer && parent?.ability?.spent?.includes(a.key)) }),
      active: (c.effects || []).filter((e) => e.ability?.key === a.key).map((e) => e.id) };
  });

  // What a form or switched-on ability says besides numbers: a form's grab and reach, immunities, and notes like a rage
  // power's "+2 on saves against spells" (worked into rolls below).
  if (form) note('other', `${form.creature} form: ${[...form.specials, ...form.notes].join(', ') || 'no special attacks'}`, 'Shape change');
  for (const g of grants) {
    if (g.immune?.length) note('saves', `Immune to ${g.immune.join(', ')}`, g.creature ? 'Shape change' : g.from || 'Ability');
    for (const [target, text, from] of g.situational || []) note(target, text, from);
  }
  const covered = [...actions.map((a) => a.name), ...(attacks.some((a) => a.name === 'Flurry of blows') ? ['Flurry of blows'] : []),
    ...(actions.some((a) => a.key === 'studied-combat') ? ['Studied strike'] : [])];
  // Notes an action or attack line now covers (rage, smite, flurry) are left out; the rest get their rolls worked out.
  const worked = workSituational(situational.filter((n) => !covered.some((name) => n.text.startsWith(`${name}:`))),
    { saves, ac, cmd, initiative, skills, attacks, abilities, math: { saves: saveMath, ac: acMath, cmd: cmdMath, initiative: shownMath(initiative, initParts) } });

  const burnNonlethal = daily.filter((d) => d.nonlethalEach).reduce((n, d) => n + d.used * d.nonlethalEach, 0);
  return {
    race: race.name,
    // Heritage and alternate racial traits taken: [{ id, name, replaces, description }]
    racialTraits: race.chosenTraits || [],
    // { known, picked, slots, options }: what the character speaks and can still learn
    languages,
    // What the character is proficient with, in words for the sheet
    proficiency: proficiencyWords(prof, familiarMartial),
    deity,
    size: sizeName,
    speed,
    otherSpeeds,
    // Added to every ability check, like −2 while shaken.
    abilityCheck: cond.abilityChecks,
    level,
    abilities,
    // A kineticist's burn is nonlethal damage too, until a night's rest.
    // fromBurn: the part healing can't take off until the burn goes.
    hp: { max: hpMax, current: c.hpCurrent ?? hpMax, temp: c.hpTemp || 0, nonlethal: Math.max(0, Number(c.nonlethal) || 0) + burnNonlethal, fromBurn: burnNonlethal },
    // Ability damage and drain, negative levels: what's worn the character down until it heals or is restored
    wear: { negativeLevels, damage: Object.fromEntries(ABILITIES.filter((ab) => abilities[ab].damage).map((ab) => [ab, abilities[ab].damage])), drain: Object.fromEntries(ABILITIES.filter((ab) => abilities[ab].drain).map((ab) => [ab, abilities[ab].drain])) },
    ac,
    bab,
    saves,
    // Saves from class levels alone, which a familiar can use in place of its own
    baseSaves: { fortitude: best('fortitude'), reflex: best('reflex'), will: best('will') },
    initiative,
    cmb,
    cmd,
    attacks,
    armorCheck,
    // { carried, light, medium, heavy, load } in pounds
    load: carry,
    skills,
    skillRanks: { available: ranksAvailable, spent: ranksSpent },
    featSlots: { available: featSlots, chosen: chosenFeats.length },
    // Feats racial traits grant: [{ id, choice, from }]
    grantedFeats: grantedFeats.map(({ id, choice, from }) => ({ id, choice, from })),
    spells,
    effects: c.effects || [],
    customTraits,
    mythic,
    defenses: { spellResistance, resist: resistText, dr: drText, immune: worked.immune, vulnerable: [...new Set(grants.flatMap((g) => g.vulnerable || []))] },
    // Senses a form or ability gives while it's on (darkvision, scent).
    senses: [...new Set(grants.flatMap((g) => g.senses || []))],
    // Each archetype feature's rules with the numbers worked out for this character, when the server sent its text.
    // Each class's own features the same way, for classes outside the Core Rulebook.
    // numbers: where each worked-out number sits in the text, with its math, for right-clicking it.
    classAbilities: abilityTexts.map(({ numbers, ...f }) => ({ ...f, numbers: textMath(numbers) })),
    // The class's picked options the same way, marked choice.
    archetypeFeatures: optionTexts.map(({ numbers, ...f }) => ({ ...f, numbers: textMath(numbers) })),
    // Abilities used so many times a day, with how many are spent today, for the sheet's boxes.
    daily,
    // Abilities switched on in play (rage, smite, Power Attack), with their daily uses left and the effects now on.
    actions,
    // Bonuses that only apply sometimes, each with its rolls and totals worked out ("Will save against fear +7").
    situational: worked.notes,
    conditions,
    warnings,
    // A vigilante's identities and the one they're in, or null (see identity.js).
    identity,
    // What makes each number, for right-clicking it on the sheet (skills, attacks and spells carry their own).
    math: {
      hp: hpMath,
      ac: acMath,
      saves: saveMath,
      initiative: shownMath(initiative, initParts),
      bab: shownMath(bab, trackOf('bab').map((k) => [`${k.name} ${k.levels} (${{ full: 'full', '3/4': '¾' }[k.bab] || '½'} base attack)`, babFor(k.bab, k.levels)]),
        bab >= 6 ? 'At +6 and up, a full attack adds another attack 5 lower for each 5 points.' : undefined),
      cmb: cmbMath,
      cmd: cmdMath,
      speed: shownMath(speed, speedParts),
      skillRanks: shownMath(ranksAvailable, [['Class skill ranks a level', sum(perLevel('ranks'))],
        ['Intelligence modifier each level (at least 1 rank a level)', sum(perLevel('ranks').map((r) => Math.max(1, r + m.int))) - sum(perLevel('ranks'))],
        [`Race (${race.name})`, (race.bonusSkillRanksPerLevel || 0) * level], ['Favored class', favoredLevels('skill')]]),
      hpCurrent: shownMath(c.hpCurrent ?? hpMax, [['Maximum hit points', hpMax], ['Damage taken', (c.hpCurrent ?? hpMax) - hpMax]],
        'Damage and healing change this. Temporary hit points are shown beside it.'),
      nonlethal: shownMath(Math.max(0, Number(c.nonlethal) || 0) + burnNonlethal, [['Nonlethal damage taken', Math.max(0, Number(c.nonlethal) || 0)],
        ...daily.filter((d) => d.nonlethalEach && d.used).map((d) => [`${d.name}: ${d.used} × ${d.nonlethalEach} a point`, d.used * d.nonlethalEach])]),
      spellResistance: srMath,
      // By kind: otherSpeeds.fly, dr['—'], resist.fire.
      otherSpeeds: speedMath,
      dr: drMath,
      resist: resistMath,
      // effects[id][i]: what bonus i of that active effect really adds.
      effects: effectMath,
      featsLeft: shownMath(featSlots - chosenFeats.length, [['Feats available', featSlots], ['Feats chosen', -chosenFeats.length]]),
      skillRanksLeft: shownMath(ranksAvailable - ranksSpent, [['Ranks available', ranksAvailable], ['Ranks spent', -ranksSpent]]),
      featSlots: shownMath(featSlots, [['1st level and every odd level', Math.ceil(level / 2)], [`Race (${race.name})`, race.bonusFeat ? 1 : 0],
        ['Class bonus feats', best('bonusFeats')], ['Mythic tiers', mythic?.featSlots || 0], ['Archetype bonus feats', archFeats],
        ...customTraits.filter((t) => t.bonusFeats).map((t) => [`${t.name} (custom trait)`, t.bonusFeats])]),
    },
  };
}

// Bonus languages some classes can pick from, and the one a druid knows.
const CLASS_LANGUAGES = { cleric: ['Celestial', 'Abyssal', 'Infernal'], druid: ['Sylvan'], wizard: ['Draconic'] };
const learnable = LANGUAGES.filter((l) => !SECRET_LANGUAGES.includes(l));

/**
 * Languages: the race's own, Druidic for druids, and one more for each point of Intelligence bonus (from the race's list,
 * or any for races like humans) and each rank of Linguistics (any language).
 */
function languagesOf(race, classes, m, skills = {}, picks = [], warnings = []) {
  const slug = (k) => /:classes\/([a-z-]+)$/.exec(k.id)?.[1];
  const start = [...(race.languages?.start || ['Common']), ...(classes.some((k) => slug(k) === 'druid') ? ['Druidic'] : [])];
  const fromInt = Math.max(0, m.int);
  const linguistics = Math.max(0, skills.Linguistics || 0);
  const raceList = race.languages?.bonus === 'any' ? learnable : race.languages?.bonus || [];
  const options = [...new Set([...raceList, ...classes.flatMap((k) => CLASS_LANGUAGES[slug(k)] || []), ...(linguistics ? learnable : [])])]
    .filter((l) => !start.includes(l)).sort();
  const picked = [...new Set((Array.isArray(picks) ? picks : []).filter((l) => options.includes(l)))];
  const slots = fromInt + linguistics;
  if (picked.length > slots) warnings.push(`${picked.length} bonus languages picked, but only ${slots} known from Intelligence and Linguistics.`);
  const math = shownMath(slots, [['Intelligence modifier', fromInt], ['Linguistics ranks', linguistics]]);
  return { known: [...start, ...picked.slice(0, slots)], picked, slots, options, math };
}

/** "Simple and martial weapons, light and medium armor, shields", and the weapons named. */
function proficiencyWords(prof, familiar) {
  const kinds = [prof.simple && prof.martial ? 'simple and martial weapons' : prof.simple ? 'simple weapons' : prof.martial ? 'martial weapons' : null];
  const armor = ['light', 'medium', 'heavy'].filter((w) => prof[w]);
  if (armor.length) kinds.push(`${armor.join(armor.length === 3 ? ', ' : ' and ').replace(/, (heavy)$/, ' and $1')} armor`);
  if (prof.shields) kinds.push(prof.tower ? 'all shields' : 'shields (not tower)');
  return { kinds: kinds.filter(Boolean), weapons: [...prof.weapons].sort(), familiar };
}

// Heavy loads by Strength score 1-29 (CRB Table: Carrying Capacity); every 10 more Strength carries 4 times as much.
const HEAVY = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 115, 130, 150, 175, 200, 230, 260, 300, 350, 400, 460, 520, 600, 700, 800, 920, 1040, 1200, 1400];
const CARRY_SIZE = { Fine: 1 / 8, Diminutive: 1 / 4, Tiny: 1 / 2, Small: 3 / 4, Medium: 1, Large: 2, Huge: 4, Gargantuan: 8, Colossal: 16 };
/** The load the character carries: { carried, light, medium, heavy, load, maxDex, check }. */
export function carryingLoad(carried, str, size = 'Medium') {
  let heavy = 0;
  let table = 0;
  if (str > 0) {
    let s = str;
    let times = 1;
    while (s > 29) { s -= 10; times *= 4; }
    table = HEAVY[s] * times;
    heavy = table * (CARRY_SIZE[size] || 1);
  }
  const light = Math.floor(heavy / 3);
  const medium = Math.floor((heavy * 2) / 3);
  const lbs = Math.round(carried * 100) / 100;
  const load = lbs <= light ? 'light' : lbs <= medium ? 'medium' : lbs <= heavy ? 'heavy' : 'overloaded';
  return {
    carried: lbs, light, medium, heavy: Math.floor(heavy), load,
    maxDex: load === 'light' ? Infinity : load === 'medium' ? 3 : 1,
    check: load === 'light' ? 0 : load === 'medium' ? -3 : -6,
    math: {
      heavy: shownMath(Math.floor(heavy), [[`Strength ${str} on the carrying capacity table`, table], [`Size (${size}, ×${CARRY_SIZE[size] || 1})`, Math.floor(heavy) - table]]),
      medium: shownMath(medium, [['Two thirds of a heavy load, rounded down', medium]]),
      light: shownMath(light, [['A third of a heavy load, rounded down', light]]),
    },
  };
}
