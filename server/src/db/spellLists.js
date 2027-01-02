// Spells the rules library leaves off a class's list, or has at the wrong level, from the lists on Archives of Nethys.
// They're in data/pf1e-spell-lists.json and put right at every start. (The occult classes' knacks are in data/pf1e-extra-fixes.)
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../data/pf1e-spell-lists.json');

/** { add: { list: { level: [names] } }, set: { name: { list: level } } } */
export const SPELL_LISTS = JSON.parse(readFileSync(FILE, 'utf8'));

// One entry per spell name: the one on the most lists, which is the main version.
const MAIN = `
  want AS (SELECT list, level, lower(name) AS name FROM jsonb_to_recordset($1::jsonb) AS x(list text, level int, name text)),
  main AS (
    SELECT DISTINCT ON (lower(name)) id, lower(name) AS name, coalesce(data->'levels', '[]') AS levels FROM rule_entries
    WHERE kind = 'spell' AND lower(name) IN (SELECT name FROM want)
    ORDER BY lower(name), jsonb_array_length(coalesce(data->'levels', '[]')) DESC, id)`;

// Puts each spell on the lists it's missing from. Its tags name the list and level too, for searching.
const ADD_SQL = `WITH ${MAIN},
  more AS (
    SELECT m.id, jsonb_agg(jsonb_build_object('list', w.list, 'level', w.level)) AS levels,
      array_agg('list:' || w.list) || array_agg('level:' || w.level) AS tags
    FROM main m JOIN want w USING (name)
    WHERE NOT m.levels @> jsonb_build_array(jsonb_build_object('list', w.list))
    GROUP BY m.id)
  UPDATE rule_entries r SET data = jsonb_set(coalesce(r.data, '{}'), '{levels}', coalesce(r.data->'levels', '[]') || more.levels),
    tags = ARRAY(SELECT DISTINCT unnest(coalesce(r.tags, '{}') || more.tags))
  FROM more WHERE r.id = more.id`;

// Moves a spell to its right level on one list.
const SET_SQL = `WITH ${MAIN},
  fixed AS (
    SELECT m.id, jsonb_agg(CASE WHEN w.list IS NULL THEN l ELSE jsonb_build_object('list', w.list, 'level', w.level) END ORDER BY at) AS levels,
      array_agg(DISTINCT 'level:' || coalesce(w.level, (l->>'level')::int)) AS tags
    FROM main m CROSS JOIN jsonb_array_elements(m.levels) WITH ORDINALITY AS x(l, at) LEFT JOIN want w ON w.name = m.name AND w.list = l->>'list'
    GROUP BY m.id)
  UPDATE rule_entries r SET data = jsonb_set(r.data, '{levels}', fixed.levels),
    tags = ARRAY(SELECT DISTINCT unnest(coalesce(r.tags, '{}') || fixed.tags))
  FROM fixed WHERE r.id = fixed.id AND r.data->'levels' <> fixed.levels`;

/** Puts the missing spells on their lists and the misplaced ones at their level. Returns how many spells it changed. */
export async function addSpellLevels(client, { log = console.log } = {}) {
  const add = Object.entries(SPELL_LISTS.add).flatMap(([list, levels]) => Object.entries(levels)
    .flatMap(([level, names]) => names.map((name) => ({ list, level: Number(level), name }))));
  const set = Object.entries(SPELL_LISTS.set).flatMap(([name, lists]) => Object.entries(lists).map(([list, level]) => ({ list, level, name })));
  const added = await client.query(ADD_SQL, [JSON.stringify(add)]);
  const moved = await client.query(SET_SQL, [JSON.stringify(set)]);
  const changed = added.rowCount + moved.rowCount;
  if (changed) log(`${changed} spells put right on the class lists`);
  return changed;
}
