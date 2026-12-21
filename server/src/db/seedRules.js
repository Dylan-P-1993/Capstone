// Loads the Pathfinder rules library (about 28,000 entries) from data/pf1e-rules.ndjson.gz,
// then the archetypes from the smaller Paizo books (data/pf1e-archetypes.ndjson.gz), and the class options the library
// lacks, bloodrager bloodlines and warpriest blessings (data/pf1e-class-options.ndjson.gz).
// The rules are open game content; data/pf1e-section15.json has the full license notices.
import { createReadStream, readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createGunzip } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
export const RULES_FILE = path.join(here, '../../data/pf1e-rules.ndjson.gz');
export const ARCHETYPES_FILE = path.join(here, '../../data/pf1e-archetypes.ndjson.gz');
export const CLASS_OPTIONS_FILE = path.join(here, '../../data/pf1e-class-options.ndjson.gz');
const INSERT_SQL = readFileSync(path.join(here, 'sql/insert-rules.sql'), 'utf8');
const PARENTS_SQL = readFileSync(path.join(here, 'sql/set-rule-parents.sql'), 'utf8');
const UPSERT_SQL = readFileSync(path.join(here, 'sql/upsert-rules.sql'), 'utf8');

/** Removes scripts and other unsafe HTML, since the client shows entries as HTML. */
export function sanitizeHtml(html = '') {
  return html
    .replace(/<(script|style|iframe|object|embed)[\s\S]*?<\/\1>/gi, '')
    .replace(/<(script|iframe|object|embed)\b[^>]*\/?>/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src)\s*=\s*(["'])\s*javascript:[^"']*\2/gi, '$1="#"');
}

/** Pulls the class skill names out of a class's description, e.g. "Climb (Str), ... and Swim (Str)". */
export function parseClassSkills(text = '') {
  const m = /class skills (?:are|is)\s+(.+?\))\.(?:\s|$)/i.exec(text);
  if (!m) return [];
  return m[1]
    .replace(/,?\s+and\s+/g, ', ')
    .split(/,\s*/)
    .map((s) => s.replace(/\s*\((Str|Dex|Con|Int|Wis|Cha)\)\s*$/i, '').trim())
    .filter(Boolean);
}

/** Cleans an entry and adds the class skills and skill ranks the character sheet will need. */
export function prepareEntry(e) {
  const entry = { ...e, bodyHtml: sanitizeHtml(e.bodyHtml) };
  if (e.kind === 'class') {
    const data = { ...(e.data || {}) };
    const text = (e.bodyText || '').replace(/\s+/g, ' ');
    const skills = parseClassSkills(text);
    if (skills.length) data.classSkills = skills;
    const ranks = /Skill Ranks per Level:?\s*(\d+)/i.exec(text);
    if (ranks) data.skillRanksPerLevel = Number(ranks[1]);
    else if (data.progression?.skillPointsPerLevel) data.skillRanksPerLevel = data.progression.skillPointsPerLevel;
    entry.data = data;
  }
  return entry;
}

/** Reads the file one line at a time. */
// Node's readline isn't used because it also breaks lines at characters some entries contain in their text.
async function* readLines(input) {
  let leftover = '';
  for await (const chunk of input) {
    const lines = (leftover + chunk).split('\n');
    leftover = lines.pop();
    yield* lines;
  }
  if (leftover) yield leftover;
}

/** Reads the data file a few hundred entries at a time. */
export async function* readRuleBatches(file = RULES_FILE, size = 500) {
  let input = createReadStream(file);
  if (file.endsWith('.gz')) input = input.pipe(createGunzip());
  input.setEncoding('utf8');
  let batch = [];
  for await (const line of readLines(input)) {
    if (!line.trim()) continue;
    batch.push(prepareEntry(JSON.parse(line)));
    if (batch.length >= size) {
      yield batch;
      batch = [];
    }
  }
  if (batch.length) yield batch;
}

/** Loads every rules entry, then links entries to their parents. Skips the work if the library is already loaded. */
export async function seedRules(client, { file = RULES_FILE, force = false, log = console.log } = {}) {
  const before = (await client.query('SELECT count(*)::int AS n FROM rule_entries')).rows[0].n;
  if (before > 0 && !force) {
    log(`Rules library already loaded (${before} entries)`);
    return before;
  }

  // Parents are linked at the end, because a child can come before its parent in the file.
  const parents = [];
  let read = 0;
  for await (const batch of readRuleBatches(file)) {
    await client.query(INSERT_SQL, [JSON.stringify(batch)]);
    for (const e of batch) if (e.parentId) parents.push({ id: e.id, parent: e.parentId });
    read += batch.length;
    if (read % 5000 < batch.length) log(`  ${read} rules entries read`);
  }
  for (let i = 0; i < parents.length; i += 2000) {
    await client.query(PARENTS_SQL, [JSON.stringify(parents.slice(i, i + 2000))]);
  }

  const { rows } = await client.query('SELECT count(*)::int AS n FROM rule_entries');
  log(`Rules library has ${rows[0].n} entries`);
  return rows[0].n;
}

/**
 * Adds a file of extra entries, or updates them, linked under their lists. A file is only read again when it
 * changed since it was last loaded, so restarts stay quick. Returns how many entries it loaded (0 if unchanged).
 */
export async function seedExtra(client, file, { label = 'extra entries', log = console.log } = {}) {
  const name = path.basename(file);
  const hash = createHash('sha1').update(readFileSync(file)).digest('hex');
  const { rows } = await client.query('SELECT hash FROM seed_versions WHERE file = $1', [name]);
  if (rows[0]?.hash === hash) {
    log(`${label} already loaded`);
    return 0;
  }
  let count = 0;
  const parents = [];
  for await (const batch of readRuleBatches(file)) {
    await client.query(UPSERT_SQL, [JSON.stringify(batch)]);
    for (const e of batch) if (e.parentId) parents.push({ id: e.id, parent: e.parentId });
    count += batch.length;
  }
  for (let i = 0; i < parents.length; i += 2000) await client.query(PARENTS_SQL, [JSON.stringify(parents.slice(i, i + 2000))]);
  await client.query(
    'INSERT INTO seed_versions (file, hash) VALUES ($1, $2) ON CONFLICT (file) DO UPDATE SET hash = EXCLUDED.hash, loaded_at = now()', [name, hash]);
  log(`${count} ${label} loaded`);
  return count;
}

/** Adds the class options the main file lacks (bloodlines, blessings, talents and more). */
export const seedClassOptions = (client, { file = CLASS_OPTIONS_FILE, log = console.log } = {}) => seedExtra(client, file, { label: 'extra class options', log });

// Every other extra file: feats, spells, items and the rest added from Paizo's other books.
export const EXTRA_FILES = () => readdirSync(path.join(here, '../../data')).filter((f) => /^pf1e-extra-.*\.ndjson\.gz$/.test(f)).sort()
  .map((f) => path.join(here, '../../data', f));

// Entries taken out of the library (the setting's own characters and relics), by id.
export const REMOVED_FILE = path.join(here, '../../data/pf1e-removed.json');

/** Adds every pf1e-extra-*.ndjson.gz file, then deletes the entries that were taken out. */
export async function seedExtras(client, { log = console.log } = {}) {
  for (const file of EXTRA_FILES()) await seedExtra(client, file, { label: `extra ${path.basename(file).replace(/^pf1e-extra-|\.ndjson\.gz$/g, '')}`, log });
  await removeRetired(client, { log });
}

/** Deletes the removed entries, except any still in an encounter or on a character, so nothing saved breaks. */
export async function removeRetired(client, { log = console.log } = {}) {
  const ids = JSON.parse(readFileSync(REMOVED_FILE, 'utf8'));
  const { rowCount } = await client.query(
    `DELETE FROM rule_entries r WHERE r.id = ANY($1)
       AND NOT EXISTS (SELECT 1 FROM combatants WHERE monster_id = r.id)
       AND NOT EXISTS (SELECT 1 FROM characters WHERE race_id = r.id)
       AND NOT EXISTS (SELECT 1 FROM character_classes WHERE class_id = r.id)
       AND NOT EXISTS (SELECT 1 FROM character_feats WHERE feat_id = r.id)
       AND NOT EXISTS (SELECT 1 FROM character_spells WHERE spell_id = r.id)`, [ids]);
  if (rowCount) log(`${rowCount} removed entries deleted`);
  return rowCount;
}

/** Adds the extra archetypes, or updates them when the file changed. */
export const seedArchetypes = (client, { file = ARCHETYPES_FILE, log = console.log } = {}) => seedExtra(client, file, { label: 'extra archetypes', log });
