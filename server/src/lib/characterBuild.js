// Checks a build from the character creator and saves it to the database.
import { checkBuild, classFromEntry } from '../../../shared/pf1e/build.js';
import { RACES } from '../../../shared/pf1e/races.js';
import { EQUIPMENT } from '../../../shared/pf1e/equipment.js';
import { HttpError } from './http.js';

// The classes never change while the server runs, so they're loaded once.
let classCache = null;

/** Every class in the rules library that has the numbers the character math needs. */
export async function loadClasses(db) {
  if (!classCache) {
    const { rows } = await db.query(
      `SELECT id, name, subtype, data FROM rule_entries
       WHERE kind = 'class' AND data ? 'progression'
       ORDER BY name`,
    );
    classCache = rows.map((r) => ({ ...classFromEntry(r), category: r.data.category || r.subtype || 'base' }));
  }
  return classCache;
}

// The races never change while the server runs either.
let raceCache = null;

/** Every race in the race table that's in the rules library, with its summary for the creator. */
export async function loadRaces(db) {
  if (!raceCache) {
    const { rows } = await db.query('SELECT id, summary FROM rule_entries WHERE id = ANY($1)', [Object.keys(RACES)]);
    const summaries = Object.fromEntries(rows.map((r) => [r.id, r.summary]));
    raceCache = Object.entries(RACES)
      .filter(([id]) => id in summaries)
      .map(([id, race]) => ({ id, ...race, summary: summaries[id] }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }
  return raceCache;
}

/** The races as a lookup by id, for checking builds and working out sheets. */
export const racesById = async (db) => Object.fromEntries((await loadRaces(db)).map((r) => [r.id, r]));

/** Everything the creator needs to offer: races, classes and equipment. */
export async function characterOptions(db) {
  return {
    races: await loadRaces(db),
    classes: await loadClasses(db),
    equipment: EQUIPMENT,
  };
}

/** Checks a build like the creator does, plus that its feats exist. Throws a 400 listing the problems. */
export async function validateBuild(db, build) {
  const classes = await loadClasses(db);
  const classesById = Object.fromEntries(classes.map((c) => [c.id, c]));
  const { problems, sheet, input } = checkBuild(build, classesById, await racesById(db));

  if (!problems.length && input.feats.length) {
    // The same feat can appear more than once with different choices, so only distinct ids are checked.
    const ids = [...new Set(input.feats.map((f) => f.id))];
    const { rows } = await db.query("SELECT id FROM rule_entries WHERE kind = 'feat' AND id = ANY($1)", [ids]);
    if (rows.length !== ids.length) problems.push('One of the feats isn’t in the rules library.');
  }
  if (problems.length) throw new HttpError(400, problems.join(' '));
  return { sheet, input };
}

/** Writes a build's classes, skills, feats and gear for a character, replacing any it had. */
export async function saveBuildParts(client, characterId, input) {
  await client.query('DELETE FROM character_classes WHERE character_id = $1', [characterId]);
  await client.query('DELETE FROM character_skills WHERE character_id = $1', [characterId]);
  await client.query('DELETE FROM character_feats WHERE character_id = $1', [characterId]);
  await client.query('DELETE FROM character_items WHERE character_id = $1', [characterId]);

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
    `INSERT INTO character_feats (character_id, feat_id, choice)
     SELECT $1, f.id, f.choice FROM json_to_recordset($2) AS f(id text, choice text)`,
    [characterId, JSON.stringify(input.feats)],
  );
  await client.query(
    `INSERT INTO character_items (character_id, entry_id, name, category, armor_bonus, max_dex, armor_check,
       enhancement, damage_dice, crit, attack_ability, ranged, two_handed, equipped)
     SELECT $1, e.id, i.name, i.category, coalesce(i."armorBonus", 0), i."maxDex", coalesce(i."armorCheck", 0),
            coalesce(i.enhancement, 0), i."damageDice", i.crit, i."attackAbility",
            coalesce(i.ranged, false), coalesce(i."twoHanded", false), coalesce(i.equipped, true)
     FROM json_to_recordset($2) AS i("entryId" text, name text, category text, "armorBonus" int, "maxDex" int,
            "armorCheck" int, enhancement int, "damageDice" text, crit text, "attackAbility" text,
            ranged boolean, "twoHanded" boolean, equipped boolean)
     -- Links to the rules only if that entry really exists; otherwise it's custom gear.
     LEFT JOIN rule_entries e ON e.id = i."entryId"`,
    [characterId, JSON.stringify(input.items.map((i) => ({ ...i, name: i.name.trim() })))],
  );
}
