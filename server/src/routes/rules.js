import { Router } from 'express';
import { query } from '../db/index.js';
import { HttpError, wrap } from '../lib/http.js';
import { optionalUser } from '../middleware/auth.js';
import { characterOptions, classesWithOptions } from '../lib/characterBuild.js';
import { catalogGroups, searchCatalog } from '../lib/itemCatalog.js';
import { parseMonster, crValue, CREATURE_TYPES } from '../../../shared/pf1e/monster.js';
import { tidyText } from '../../../shared/pf1e/words.js';

const router = Router();
// Anyone can read the rules, with or without an account.
router.use(optionalUser);

/** Reads an optional text filter from the query string, or null if it's missing or blank. */
function textFilter(value, field, max) {
  if (value === undefined || value === '') return null;
  if (typeof value !== 'string' || value.length > max) throw new HttpError(400, `${field} is not valid`);
  return value.trim() || null;
}

/** Reads a whole number from the query string, falling back to a default and staying within limits. */
function numberFilter(value, fallback, min, max) {
  if (value === undefined || value === '') return fallback;
  const n = Number(value);
  if (!Number.isInteger(n)) throw new HttpError(400, 'Page numbers must be whole numbers');
  return Math.min(Math.max(n, min), max);
}

/** Stops % and _ in a search from acting as wildcards. */
const escapeLike = (text) => text.replace(/[\\%_]/g, '\\$&');

// GET /api/rules/search?q=fireball&kind=spell&book=Core Rulebook&tag=list:wizard&tag=level:3&limit=25&offset=0
// Exact name matches come first, then names that start with the search, then the best text matches.
// With no search words it lists everything that fits the filters, A to Z.
// Feats also come with their prerequisites, so a list of feats can show what each one needs.
router.get('/search', wrap(async (req, res) => {
  const q = textFilter(req.query.q, 'Search', 200) ?? '';
  const kind = textFilter(req.query.kind, 'Kind', 30);
  const book = textFilter(req.query.book, 'Book', 100);
  const tags = [req.query.tag ?? []].flat();
  if (tags.length > 10 || tags.some((t) => typeof t !== 'string' || t.length > 60)) {
    throw new HttpError(400, 'Tags are not valid');
  }
  const limit = numberFilter(req.query.limit, 25, 1, 100);
  const offset = numberFilter(req.query.offset, 0, 0, 100000);

  const { rows } = await query(
    `SELECT id, kind, subtype, name, source_book, summary, data->>'prerequisites' AS prerequisites, data->>'cr' AS cr,
            count(*) OVER ()::int AS total
     FROM rule_entries, websearch_to_tsquery('english', $1) AS words
     WHERE ($1 = '' OR search @@ words OR lower(name) LIKE $2)
       AND ($3::text IS NULL OR kind = $3)
       AND ($4::text IS NULL OR source_book = $4)
       AND tags @> $5::text[]
       AND (owner_id IS NULL OR owner_id = $8)
     ORDER BY lower(name) = lower($1) DESC,
              lower(name) LIKE $2 DESC,
              ts_rank(search, words) DESC,
              name, id
     LIMIT $6 OFFSET $7`,
    [q, `${escapeLike(q.toLowerCase())}%`, kind, book, tags, limit, offset, req.user?.id ?? null],
  );
  res.json({
    results: rows.map(({ total, ...entry }) => ({ ...entry, summary: entry.summary && tidyText(entry.summary) })),
    total: rows[0]?.total ?? 0,
    limit,
    offset,
  });
}));

// A CR as a number in SQL: "1/2" is 0.5, "5" is 5, and anything else is null.
const CR_NUMBER = `CASE WHEN data->>'cr' ~ '^\\d+/\\d+$'
    THEN split_part(data->>'cr', '/', 1)::numeric / nullif(split_part(data->>'cr', '/', 2)::numeric, 0)
  WHEN data->>'cr' ~ '^\\d+' THEN substring(data->>'cr' from '^\\d+')::numeric END`;

/** Reads an optional CR like "1/2" from the query string. */
function crFilter(value, field) {
  if (value === undefined || value === '') return null;
  const n = typeof value === 'string' && value.length < 8 ? crValue(value) : null;
  if (n === null) throw new HttpError(400, `${field} is not a CR`);
  return n;
}

// GET /api/rules/monsters?q=goblin&type=humanoid&crMin=1/2&crMax=3&limit=30&offset=0
// Monsters with stat blocks for the encounter builder, lowest CR first, with the numbers the list shows.
router.get('/monsters', wrap(async (req, res) => {
  const q = textFilter(req.query.q, 'Search', 200) ?? '';
  const type = textFilter(req.query.type, 'Type', 40);
  if (type && !CREATURE_TYPES.includes(type)) throw new HttpError(400, 'Unknown creature type');
  const crMin = crFilter(req.query.crMin, 'Lowest CR');
  const crMax = crFilter(req.query.crMax, 'Highest CR');
  const limit = numberFilter(req.query.limit, 30, 1, 100);
  const offset = numberFilter(req.query.offset, 0, 0, 100000);

  const { rows } = await query(
    `SELECT id, name, source_book, data, count(*) OVER ()::int AS total
     FROM (SELECT *, ${CR_NUMBER} AS cr FROM rule_entries WHERE kind = 'creature' AND data->>'hp' IS NOT NULL AND (owner_id IS NULL OR owner_id = $8)) m,
          websearch_to_tsquery('english', $1) AS words
     WHERE ($1 = '' OR search @@ words OR lower(name) LIKE $2)
       AND ($3::text IS NULL OR lower(data->>'type') = $3)
       AND ($4::numeric IS NULL OR cr >= $4)
       AND ($5::numeric IS NULL OR cr <= $5)
     ORDER BY lower(name) = lower($1) DESC, cr NULLS LAST, name, id
     LIMIT $6 OFFSET $7`,
    [q, `%${escapeLike(q.toLowerCase())}%`, type, crMin, crMax, limit, offset, req.user?.id ?? null],
  );
  res.json({
    monsters: rows.map((r) => {
      const m = parseMonster(r.data);
      return {
        id: r.id, name: r.name, book: r.source_book, cr: m.cr, type: m.type?.toLowerCase() ?? null,
        size: m.size, hp: m.hp, ac: m.ac, xp: m.xp,
      };
    }),
    total: rows[0]?.total ?? 0,
  });
}));

// GET /api/rules/shapes?type=animal&size=Large  ->  { creatures: [{ id, name }] }: what a wild shape into that form can
// become (mythic versions left out, since a shape change can't take a creature with a template).
router.get('/shapes', wrap(async (req, res) => {
  const type = textFilter(req.query.type, 'Type', 20);
  const size = textFilter(req.query.size, 'Size', 20);
  if (!['animal', 'plant'].includes(type)) throw new HttpError(400, 'Unknown form type');
  const { rows } = await query(
    `SELECT DISTINCT ON (name) id, name FROM rule_entries
     WHERE kind = 'creature' AND lower(data->>'type') = $1 AND data->>'size' = $2 AND data->'stats'->>'melee' IS NOT NULL
       AND name NOT ILIKE '%mythic%' AND (owner_id IS NULL OR owner_id = $3)
     ORDER BY name, id LIMIT 300`,
    [type, size, req.user?.id ?? null],
  );
  res.json({ creatures: rows });
}));

// The filter choices never change while the server runs, so they're worked out once.
let filterChoices = null;

// GET /api/rules/filters  ->  the kinds, books and spell lists to choose from, with how many entries each has
router.get('/filters', wrap(async (req, res) => {
  if (!filterChoices) {
    const kinds = await query('SELECT kind, count(*)::int AS count FROM rule_entries WHERE owner_id IS NULL GROUP BY kind ORDER BY kind');
    const books = await query(
      'SELECT source_book AS book, count(*)::int AS count FROM rule_entries WHERE owner_id IS NULL GROUP BY source_book ORDER BY source_book',
    );
    const spellLists = await query(
      `SELECT substr(tag, 6) AS list, count(*)::int AS count
       FROM rule_entries, unnest(tags) AS tag
       WHERE kind = 'spell' AND tag LIKE 'list:%'
       GROUP BY tag ORDER BY tag`,
    );
    filterChoices = { kinds: kinds.rows, books: books.rows, spellLists: spellLists.rows };
  }
  res.json(filterChoices);
}));

// GET /api/rules/item-catalog?q=&group=  ->  { items, groups }: up to 60 items to add to a sheet, and the groups to filter by
router.get('/item-catalog', wrap(async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.slice(0, 80) : '';
  const group = typeof req.query.group === 'string' && req.query.group ? req.query.group : null;
  res.json({ items: await searchCatalog({ query }, q, { group }), groups: await catalogGroups({ query }) });
}));

// GET /api/rules/class-options?ids=pf1e:crb:classes/sorcerer,...  ->  { classId: choices } for each class asked about:
// its bloodline, order, domains, rage powers and the like, with what each option does (see classOptions.js).
router.get('/class-options', wrap(async (req, res) => {
  const ids = String(req.query.ids || '').split(',').map((s) => s.trim()).filter(Boolean).slice(0, 6);
  const byId = await classesWithOptions({ query }, ids);
  res.json(Object.fromEntries(ids.filter((id) => byId[id]?.optionGroups).map((id) => [id, byId[id].optionGroups])));
}));

// GET /api/rules/character-options  ->  the races, classes and equipment the character creator offers
router.get('/character-options', wrap(async (req, res) => {
  res.json(await characterOptions({ query }));
}));

// GET /api/rules/entries/pf1e:crb:spells/fireball  ->  one entry, the section it belongs to, the entries inside it,
// and whether I've bookmarked it (always false for visitors). Entry ids contain slashes, so everything after /entries/ is the id.
/** A name as a rules id's last part, like "weapon-training". */
const slugOf = (name) => name.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// Core Rulebook entries first, then the rest by book.
const CORE_FIRST = "ORDER BY (id LIKE 'pf1e:crb:%') DESC, id LIMIT 1";

/** The rules entry for a class feature: its own entry if it has one, or its place in the class's text. */
async function classFeature(name, classId) {
  // "Weapon training 2" and "Bravery +1" are the same features as "Weapon Training" and "Bravery".
  const base = name.replace(/\s+(\+?\d+(d\d+)?|\(.*\))$/, '').trim();
  const slug = slugOf(base);
  if (classId) {
    const classSlug = classId.split('/').pop();
    const own = await query(`SELECT id FROM rule_entries WHERE id LIKE $1 ${CORE_FIRST}`, [`%:class-features/${classSlug}/${slug}`]);
    if (own.rows[0]) return { id: own.rows[0].id };
    // In the class's own text the heading's id may be plural or end with the class: bonus-feats-fighter, channel-energy-cleric.
    const cls = await query('SELECT id, body_html FROM rule_entries WHERE id = $1', [classId]);
    const html = cls.rows[0]?.body_html || '';
    const single = slug.replace(/s$/, '');
    const anchor = [slug, `${slug}-${classSlug}`, `${single}s`, `${single}s-${classSlug}`, single, `${single}-${classSlug}`]
      .find((id) => html.includes(`id="${id}"`));
    // Without a match it opens the class, never someone else's feature with the same name.
    return { id: classId, ...(anchor && { anchor }) };
  }
  const any = await query(
    `SELECT id FROM rule_entries WHERE kind IN ('class-feature', 'ability') AND lower(name) = lower($1) ${CORE_FIRST}`, [base]);
  return any.rows[0] ? { id: any.rows[0].id } : null;
}

// GET /api/rules/spell-list?list=psychic&level=0  ->  { spells: [{ id, name }] }, A to Z
// The spells one class's list has at one level, for a feat like Psychic Adept that picks one.
router.get('/spell-list', wrap(async (req, res) => {
  const list = textFilter(req.query.list, 'List', 40);
  if (!list) throw new HttpError(400, 'Say which spell list');
  const level = numberFilter(req.query.level, 0, 0, 9);
  const { rows } = await query(
    `SELECT id, name FROM rule_entries WHERE kind = 'spell' AND owner_id IS NULL AND data->'levels' @> $1::jsonb ORDER BY name LIMIT 500`,
    [JSON.stringify([{ list, level }])]);
  res.json({ spells: rows });
}));

// GET /api/rules/find?kind=skill|condition|spell|class-feature|any&name=...&classId=...  ->  { id, anchor? }
// Finds the entry for something named on a sheet or in a fight, so "View" can open its rules. 404 if there's none.
router.get('/find', wrap(async (req, res) => {
  const name = textFilter(req.query.name, 'Name', 120);
  const kind = textFilter(req.query.kind, 'Kind', 20) || 'any';
  const classId = textFilter(req.query.classId, 'Class', 255);
  if (!name) throw new HttpError(400, 'Say what to find');
  let found = null;
  if (kind === 'class-feature') found = await classFeature(name, classId);
  else {
    // "Knowledge (arcana)" is under Knowledge.
    const base = kind === 'skill' ? name.replace(/\s*\(.*\)$/, '') : name;
    const where = {
      skill: "kind = 'skill'",
      condition: "id LIKE '%/glossary/conditions/%'",
      spell: "kind = 'spell'",
      any: 'true',
    }[kind];
    if (!where) throw new HttpError(400, 'Unknown kind');
    const { rows } = await query(`SELECT id FROM rule_entries WHERE ${where} AND owner_id IS NULL AND lower(name) = lower($1) ${CORE_FIRST}`, [base]);
    if (rows[0]) found = { id: rows[0].id };
  }
  if (!found) throw new HttpError(404, `Nothing in the rules library is called ${name}`);
  res.json(found);
}));

router.get(/^\/entries\/(.+)$/, wrap(async (req, res) => {
  const id = req.params[0];
  const { rows } = await query(
    `SELECT e.id, e.game_system, e.kind, e.subtype, e.name, e.source_book, e.license_id, e.attribution,
            e.summary, e.body_html, e.tags, e.data,
            (SELECT json_build_object('id', p.id, 'name', p.name, 'kind', p.kind)
             FROM rule_entries p WHERE p.id = e.parent_id) AS parent,
            EXISTS (SELECT 1 FROM bookmarks b WHERE b.entry_id = e.id AND b.user_id = $2) AS bookmarked
     FROM rule_entries e
     WHERE e.id = $1 AND (e.owner_id IS NULL OR e.owner_id = $2)`,
    [id, req.user?.id ?? null],
  );
  if (!rows[0]) throw new HttpError(404, 'Rule not found');

  const children = await query(
    'SELECT id, kind, name, summary FROM rule_entries WHERE parent_id = $1 ORDER BY name, id',
    [id],
  );
  const tidy = (e) => ({ ...e, summary: e.summary && tidyText(e.summary) });
  res.json({ entry: { ...tidy(rows[0]), children: children.rows.map(tidy) } });
}));

export default router;
