// Checks a build from the character creator and saves it to the database.
import { checkBuild, classFromEntry } from '../../../shared/pf1e/build.js';
import { RACES } from '../../../shared/pf1e/races.js';
import { alternatesFor, heritagesFor } from '../../../shared/pf1e/racialTraits.js';
import { placeWorn } from '../../../shared/pf1e/slots.js';
import { archetypesByClass, forgetArchetypes } from './archetypes.js';
import { numbersOnly } from '../../../shared/pf1e/featureEffects.js';
import { isCoreClass } from '../../../shared/pf1e/classFeatures.js';
import { baseFeaturesByClass } from './classFeatureText.js';
import { classOptionsFor, forgetClassOptions } from './classOptions.js';
import { EQUIPMENT } from '../../../shared/pf1e/equipment.js';
import { MYTHIC_PATHS, pathAbilityTier } from '../../../shared/pf1e/mythic.js';
import { BORROWED_TABLES, SPELL_STATS } from '../../../shared/pf1e/magic.js';
import { CASTING_TABLES } from '../../../shared/pf1e/archetypeSpells.js';
import { spellTableFromHtml } from '../../../shared/pf1e/spellTable.js';
import { featInfo } from '../../../shared/pf1e/feats.js';
import { featLabel } from '../../../shared/pf1e/words.js';
import { HttpError } from './http.js';

// The classes never change while the server runs, so they're loaded once.
let classCache = null;

/** Drops the saved classes, so the next request reads them again with any new archetypes. */
export function forgetClasses() {
  classCache = null;
  // Races too: their alternate traits come from files loaded after the main library.
  raceCache = null;
  forgetArchetypes();
  forgetClassOptions();
}
let tableCache = null;

/**
 * Spells-per-day tables for casters the library stores none for: read from the table in each class's rules page,
 * or copied from the class with the same table when the page has none.
 */
export async function borrowedTables(db) {
  if (!tableCache) {
    const { rows: pages } = await db.query(
      `SELECT id, body_html FROM rule_entries
       WHERE kind = 'class' AND (data->'progression' ? 'spellStat' OR id = ANY($1)) AND NOT coalesce(data->'progression' ? 'spellsPerDay', false)`,
      [Object.keys(SPELL_STATS)]);
    const { rows: copies } = await db.query(
      "SELECT id, data->'progression'->'spellsPerDay' AS table FROM rule_entries WHERE id = ANY($1)",
      [Object.values(BORROWED_TABLES)]);
    const byId = Object.fromEntries(copies.map((r) => [r.id, r.table]));
    tableCache = Object.fromEntries(pages.map((p) => [p.id, spellTableFromHtml(p.body_html) || byId[BORROWED_TABLES[p.id]] || null]));
  }
  return tableCache;
}

let archTables = null;

/** The spells-per-day tables archetypes borrow (an eldritch scion casts from the bard's), by class id. */
export async function archetypeTables(db) {
  if (!archTables) {
    const read = await borrowedTables(db);
    const { rows } = await db.query("SELECT id, data->'progression'->'spellsPerDay' AS table FROM rule_entries WHERE id = ANY($1)", [CASTING_TABLES]);
    archTables = Object.fromEntries(rows.map((r) => [r.id, r.table || read[r.id]]).filter(([, t]) => t));
  }
  return archTables;
}

/** Adds a borrowed spells-per-day table to a class that has a spellcasting ability but no table. */
export const withSpellTable = (c, tables) => (c.spellStat && !c.spellsPerDay && tables[c.id] ? { ...c, spellsPerDay: tables[c.id] } : c);

/** Every class in the rules library that has the numbers the character math needs. */
export async function loadClasses(db) {
  if (!classCache) {
    const { rows } = await db.query(
      `SELECT id, name, subtype, data FROM rule_entries
       WHERE kind = 'class' AND data ? 'progression'
       ORDER BY name`,
    );
    const tables = await borrowedTables(db);
    const classes = rows.map((r) => ({ ...withSpellTable(classFromEntry(r), tables), category: r.data.category || r.subtype || 'base' }));
    // Each class carries the archetypes it can take, so the creator and the sheet math can use them.
    const byClass = await archetypesByClass(db, classes);
    // Classes outside the Core Rulebook also carry their own features' rules, for the sheet to work out.
    const base = await baseFeaturesByClass(db, classes.filter((c) => !isCoreClass(c.id)).map((c) => c.id));
    classCache = classes.map((c) => ({ ...c, archetypes: byClass[c.id] || [], ...(base[c.id] && { features: base[c.id] }) }));
  }
  return classCache;
}

// The races never change while the server runs either.
let raceCache = null;

/** Every race in the race table that's in the rules library, with its summary for the creator. */
export async function loadRaces(db) {
  if (!raceCache) {
    const altIds = Object.keys(RACES).flatMap((id) => alternatesFor(id).map((a) => a.id));
    const { rows } = await db.query('SELECT id, summary, body_html FROM rule_entries WHERE id = ANY($1)', [[...Object.keys(RACES), ...altIds]]);
    const summaries = Object.fromEntries(rows.map((r) => [r.id, r.summary]));
    // Alternate traits have no summary, but their whole rules text is short.
    const texts = Object.fromEntries(rows.map((r) => [r.id, plainText(r.body_html)]));
    raceCache = Object.entries(RACES)
      .filter(([id]) => id in summaries)
      .map(([id, race]) => ({
        id, ...race, summary: summaries[id],
        // Alternate racial traits and heritages the creator can offer, with what each says.
        alternates: alternatesFor(id).filter((a) => a.id in texts).map((a) => ({ ...a, summary: texts[a.id] })),
        heritages: heritagesFor(id),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }
  return raceCache;
}

/** The races as a lookup by id, for checking builds and working out sheets. */
export const racesById = async (db) => Object.fromEntries((await loadRaces(db)).map((r) => [r.id, r]));

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: '’', nbsp: ' ', times: '×', ndash: '–', mdash: '—', frac12: '½' };

/** Rules HTML as plain words, with tags dropped and entities like &times; turned into ×. */
const plainText = (html) => html
  .replace(/<[^>]+>/g, ' ')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&([a-z0-9]+);/gi, (m, name) => ENTITIES[name.toLowerCase()] ?? m)
  .replace(/\s+/g, ' ')
  .replace(/ ([.,;])/g, '$1')
  .trim();

/** Rules text as plain words: entities like &times; turned into ×, and cut after about 230 characters at a word, with "…". */
function shortText(html) {
  const text = html
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&([a-z0-9]+);/gi, (m, name) => ENTITIES[name.toLowerCase()] ?? m)
    .replace(/\s+/g, ' ')
    .trim();
  if (text.length <= 240) return text;
  return `${text.slice(0, 230).replace(/\s+\S*$/, '')}…`;
}

// The mythic choices never change while the server runs either.
let mythicCache = null;

/**
 * Every mythic path with its 1st-tier feature choices and the path abilities it can pick, each with a short description.
 * Path abilities come from the path's own lists and the universal lists, and say which tier they need.
 */
export async function loadMythicOptions(db) {
  if (!mythicCache) {
    const { rows } = await db.query(
      `SELECT id, name, left(regexp_replace(body_html, '<[^>]+>', ' ', 'g'), 600) AS text FROM rule_entries
       WHERE kind = 'ability' AND id LIKE 'pf1e:ma:rules/mythic-heroes/%' ORDER BY name`,
    );
    const tidy = (r) => ({ id: r.id, name: r.name, text: shortText(r.text) });
    mythicCache = Object.entries(MYTHIC_PATHS).map(([key, path]) => ({
      key,
      name: path.name,
      hp: path.hp,
      about: path.about,
      featureName: path.feature.name,
      features: rows.filter((r) => r.id.startsWith(path.feature.prefix)).map(tidy),
      abilities: rows
        .map((r) => ({ ...tidy(r), tier: pathAbilityTier(r.id, key), universal: r.id.includes('/universal-path-abilities/') }))
        .filter((r) => r.tier !== null)
        .sort((a, b) => a.tier - b.tier || a.universal - b.universal || a.name.localeCompare(b.name)),
    }));
  }
  return mythicCache;
}

/**
 * The classes for the creator. Archetype features keep only what changes the numbers, not their worked-out rules
 * text, which the saved sheet gets from the server, and the classes' own features' text is left out too. That keeps
 * the download small.
 */
async function creatorClasses(db) {
  return (await loadClasses(db)).map(({ features, ...c }) => ({
    ...c,
    archetypes: c.archetypes.map((a) => ({
      ...a,
      features: a.features.map(({ fx, ...f }) => {
        const numbers = numbersOnly(fx);
        return numbers ? { ...f, fx: numbers } : f;
      }),
    })),
  }));
}

/** Everything the creator needs to offer: races, classes and equipment. */
export async function characterOptions(db) {
  return {
    races: await loadRaces(db),
    classes: await creatorClasses(db),
    equipment: EQUIPMENT,
    mythic: await loadMythicOptions(db),
  };
}

/** Every class by id, with the choices (bloodlines, rage powers) of the ones listed, read from the rules library. */
export async function classesWithOptions(db, ids = []) {
  const classes = await loadClasses(db);
  const wanted = ids.filter((id) => typeof id === 'string' && classes.some((c) => c.id === id));
  const options = await classOptionsFor(db, wanted, Object.fromEntries(classes.map((c) => [c.id, c.features])));
  return Object.fromEntries(classes.map((c) => [c.id, options[c.id] ? { ...c, optionGroups: options[c.id] } : c]));
}

/** The class ids a build names, for loading their choices. */
const buildClassIds = (build) => (Array.isArray(build?.classes) ? build.classes : []).map((c) => c?.id);

/** Checks a build like the creator does, without throwing: { problems, sheet, input }. */
export async function buildProblems(db, build) {
  return checkBuild(build, await classesWithOptions(db, buildClassIds(build)), await racesById(db));
}

/** Checks a build like the creator does, plus that its feats exist. Throws a 400 listing the problems. */
export async function validateBuild(db, build) {
  const classesById = await classesWithOptions(db, buildClassIds(build));
  const { problems, sheet, input } = checkBuild(build, classesById, await racesById(db));

  if (!problems.length && input.feats.length) {
    // The same feat can appear more than once with different choices, so only distinct ids are checked.
    const ids = [...new Set(input.feats.map((f) => f.id))];
    const { rows } = await db.query("SELECT id FROM rule_entries WHERE kind = 'feat' AND id = ANY($1)", [ids]);
    if (rows.length !== ids.length) problems.push('One of the feats isn’t in the rules library.');
  }
  // A feat like Psychic Adept picks a spell from one list at one level.
  for (const f of problems.length ? [] : input.feats) {
    const spell = featInfo(f.id)?.spell;
    if (!spell || !f.choice) continue;
    const { rows } = await db.query(
      "SELECT 1 FROM rule_entries WHERE kind = 'spell' AND lower(name) = lower($1) AND data->'levels' @> $2::jsonb LIMIT 1",
      [f.choice, JSON.stringify([{ list: spell.list, level: spell.level }])]);
    if (!rows[0]) problems.push(`${featLabel(f.id)}: ${f.choice} isn’t a ${spell.level ? `${['0', '1st', '2nd', '3rd'][spell.level]}-level` : '0-level'} ${spell.list} spell.`);
  }
  const mythic = input?.choices.mythic;
  if (!problems.length && mythic) {
    const ids = [...new Set([mythic.feature, ...mythic.abilities])];
    const { rows } = await db.query("SELECT id FROM rule_entries WHERE kind = 'ability' AND id = ANY($1)", [ids]);
    if (rows.length !== ids.length) problems.push('One of the mythic abilities isn’t in the rules library.');
  }
  if (problems.length) throw new HttpError(400, problems.join(' '));
  return { sheet, input };
}

/** Feats with a copy number, so a feat taken twice, like Extra Hex, is saved twice. */
function numberCopies(feats) {
  const seen = {};
  return feats.map((f) => {
    const key = `${f.id}|${f.choice || ''}`;
    seen[key] = (seen[key] || 0) + 1;
    return { id: f.id, choice: f.choice || '', copy: seen[key] };
  });
}

/** Writes a build's classes, skills, feats and gear for a character, replacing any it had. */
export async function saveBuildParts(client, characterId, input) {
  await client.query('DELETE FROM character_classes WHERE character_id = $1', [characterId]);
  await client.query('DELETE FROM character_skills WHERE character_id = $1', [characterId]);
  await client.query('DELETE FROM character_feats WHERE character_id = $1', [characterId]);
  // Unidentified items aren't part of the build, so changing the build keeps them.
  await client.query('DELETE FROM character_items WHERE character_id = $1 AND identified', [characterId]);

  // Each list goes in with one query, sent as JSON.
  await client.query(
    `INSERT INTO character_classes (character_id, class_id, levels, track)
     SELECT $1, c.id, c.levels, c.track FROM json_to_recordset($2) AS c(id text, levels int, track int)`,
    [characterId, JSON.stringify(input.classes.map(({ id, levels, track }) => ({ id, levels, track })))],
  );
  await client.query(
    `INSERT INTO character_skills (character_id, skill_name, ranks)
     SELECT $1, s.key, s.value::int FROM json_each_text($2) AS s`,
    [characterId, JSON.stringify(input.skills)],
  );
  await client.query(
    `INSERT INTO character_feats (character_id, feat_id, choice, copy)
     SELECT $1, f.id, f.choice, f.copy FROM json_to_recordset($2) AS f(id text, choice text, copy int)`,
    [characterId, JSON.stringify(numberCopies(input.feats))],
  );
  await client.query(
    `INSERT INTO character_items (character_id, entry_id, name, category, armor_bonus, max_dex, armor_check,
       enhancement, damage_dice, crit, attack_ability, ranged, two_handed, equipped, quantity, charges, use_id,
       description, bonuses, custom_use, unknown_name, material, slot, worn_at, weight, special)
     SELECT $1, e.id, i.name, i.category, coalesce(i."armorBonus", 0), i."maxDex", coalesce(i."armorCheck", 0),
            coalesce(i.enhancement, 0), i."damageDice", i.crit, i."attackAbility",
            coalesce(i.ranged, false), coalesce(i."twoHanded", false), coalesce(i.equipped, true),
            coalesce(i.quantity, 1), i.charges, i."useId",
            coalesce(i.description, ''), coalesce(i.bonuses, '[]'), i."customUse", coalesce(i."unknownName", ''), nullif(i.material, ''), i.slot, i."wornAt", i.pounds, coalesce(i.special, '[]')
     FROM json_to_recordset($2) AS i("entryId" text, name text, category text, "armorBonus" int, "maxDex" int,
            "armorCheck" int, enhancement int, "damageDice" text, crit text, "attackAbility" text,
            ranged boolean, "twoHanded" boolean, equipped boolean, quantity int, charges int, "useId" text,
            description text, bonuses jsonb, "customUse" jsonb, "unknownName" text, material text, slot text, "wornAt" text, pounds numeric, special jsonb)
     -- Links to the rules only if that entry really exists; otherwise it's custom gear.
     LEFT JOIN rule_entries e ON e.id = i."entryId"`,
    // Each worn item gets its place on the body (see slots.js).
    [characterId, JSON.stringify(placeWorn(input.items).map((i) => ({ ...i, name: i.name.trim() })))],
  );
}
