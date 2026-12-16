// Keeps copies of rules, character sheets and campaigns on this device, so they still open on a bad or no connection.
const CACHE = 'grimoire-saved-v1';
const INDEX_KEY = 'grimoire.savedRules';
const INDEX_MAX = 5000;

// Only these reads are saved. Live combat is left out, because an old copy of a fight would be wrong.
const SAVED_PATHS = [
  /^\/auth\/me$/,
  /^\/campaigns(\/\d+)?$/,
  /^\/campaigns\/\d+\/(characters|notes)$/,
  /^\/characters(\/\d+)?$/,
  /^\/notes$/,
  /^\/bookmarks$/,
  /^\/rules\/(search\?|filters$|character-options$|entries\/)/,
];

/** True if a copy of this API read should be kept on the device. */
export const canSave = (path) => SAVED_PATHS.some((pattern) => pattern.test(path));

const keyFor = (path) => `${window.location.origin}/saved${path}`;
const openCache = async () => {
  if (!('caches' in window)) throw new Error('This browser can’t save copies');
  return caches.open(CACHE);
};

/** Saves a copy of an API answer, with the time it was saved. */
export async function saveCopy(path, data) {
  try {
    const body = JSON.stringify({ savedAt: Date.now(), data });
    const cache = await openCache();
    await cache.put(keyFor(path), new Response(body, { headers: { 'Content-Type': 'application/json' } }));
    if (path.startsWith('/rules/entries/')) rememberRules([data.entry]);
    if (path.startsWith('/rules/search?')) rememberRules(data.results);
  } catch {
    // Saving is a bonus. If the browser won't allow it, everything still works online.
  }
}

/** Reads the saved copy of an API answer: { savedAt, data }, or null if there isn't one. */
export async function readCopy(path) {
  try {
    const hit = await (await openCache()).match(keyFor(path));
    return hit ? await hit.json() : null;
  } catch {
    return null;
  }
}

/** Deletes the saved copies that belong to the logged-in account. Rules are public, so they stay. */
export async function clearAccountCopies() {
  try {
    const cache = await openCache();
    const keys = await cache.keys();
    await Promise.all(
      keys.filter((req) => !new URL(req.url).pathname.startsWith('/saved/rules/')).map((req) => cache.delete(req)),
    );
  } catch {
    // Nothing was saved, so there's nothing to clear.
  }
}

// A short list of every rule seen on this device (name, kind and summary), so they can be searched offline.
function readIndex() {
  try {
    return JSON.parse(localStorage.getItem(INDEX_KEY)) || {};
  } catch {
    return {};
  }
}

function rememberRules(entries) {
  const index = readIndex();
  for (const e of entries || []) {
    if (!e?.id) continue;
    // Moving it to the end keeps the newest rules when the list gets too long.
    delete index[e.id];
    index[e.id] = { id: e.id, kind: e.kind, subtype: e.subtype, name: e.name, source_book: e.source_book, summary: e.summary };
  }
  const ids = Object.keys(index);
  for (const id of ids.slice(0, Math.max(0, ids.length - INDEX_MAX))) delete index[id];
  try {
    localStorage.setItem(INDEX_KEY, JSON.stringify(index));
  } catch {
    // Storage is full or blocked. Offline search just finds fewer rules.
  }
}

/**
 * Searches the rules saved on this device, for when the server can't be reached.
 * Answers like /rules/search does, plus savedOnly: true. Returns null for searches it can't do, like spell lists.
 */
export function searchSavedRules(path) {
  const params = new URLSearchParams(path.split('?')[1]);
  if (params.getAll('tag').length) return null;
  const words = (params.get('q') || '').toLowerCase().split(/\s+/).filter(Boolean);
  const kind = params.get('kind');
  const book = params.get('book');
  const limit = Number(params.get('limit')) || 25;
  const offset = Number(params.get('offset')) || 0;

  const matches = Object.values(readIndex())
    .filter((e) => (!kind || e.kind === kind) && (!book || e.source_book === book))
    .filter((e) => words.every((w) => `${e.name} ${e.summary || ''}`.toLowerCase().includes(w)))
    .sort((a, b) => a.name.localeCompare(b.name));
  return { results: matches.slice(offset, offset + limit), total: matches.length, limit, offset, savedOnly: true };
}
