// Talks to the Grimoire API: adds the login token, reads the JSON, and throws ApiError when a request fails.
import { canSave, readCopy, saveCopy, searchSavedRules } from './offline/savedCopies.js';
import { backOnline, showingSaved } from './offline/connection.js';

export const TOKEN_KEY = 'grimoire.token';
// Empty when the API and the app share an address. Set VITE_API when the API is hosted somewhere else.
const API_BASE = `${import.meta.env.VITE_API ?? ''}/api`;
// On a bad connection, how long to wait for the server before showing the saved copy instead.
const SLOW_MS = 4000;

// Each tab keeps its own login, so a GM and a player can sit side by side in one browser.
// The last login is also saved for the whole browser, so a new tab or a reopened browser starts logged in.
export const getToken = () => {
  try {
    return sessionStorage.getItem(TOKEN_KEY) ?? localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
};

export const setToken = (token) => {
  try {
    if (token) {
      sessionStorage.setItem(TOKEN_KEY, token);
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      sessionStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // Some private browsing modes block storage. The user just stays logged in for this tab.
  }
};

/** An error from the API, with its status code, like 401. Status 0 means the server couldn't be reached. */
export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// AuthContext sets this so the app logs out whenever the server says the login is no longer good.
let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => {
  onUnauthorized = fn;
};

/** Sends one request to the server and returns the response data. */
async function request(path, { method = 'GET', body, signal } = {}) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      signal,
      // Always ask the server: the browser's saved answers can be out of date, like a fight that has since ended.
      cache: 'no-store',
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError(0, 'Can’t reach the server. Check your connection and try again.');
  }

  if (res.status === 204) return null;
  // 304 means nothing changed since the version the page already has.
  if (res.status === 304) return { notModified: true };
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token) onUnauthorized();
    throw new ApiError(res.status, data.error || `Request failed (${res.status})`);
  }
  return data;
}

// No connection, or the host says the server is down or waking up.
const isConnectionError = (err) => err.status === 0 || (err.status >= 502 && err.status <= 504);
const TOO_SLOW = Symbol('too slow');
// Once one read falls back to a saved copy, the next ones use theirs straight away instead of each waiting again.
let savedFirst = false;

/** Sends a request to /api and returns the response data. Rules and character reads fall back to saved copies. */
export async function api(path, options = {}) {
  const method = options.method ?? 'GET';
  if (method === 'GET' && canSave(path)) return withSavedCopy(path, options);
  const data = await request(path, options);
  if (method !== 'GET') backOnline();
  return data;
}

/** Asks the server and saves its answer. If the server can't be reached or is too slow, uses the saved copy. */
async function withSavedCopy(path, options) {
  const live = request(path, options).then((data) => {
    saveCopy(path, data);
    savedFirst = false;
    return data;
  });
  // If the saved copy wins, a late failure here is fine and shouldn't show up as an error.
  live.catch(() => {});
  if (savedFirst || !navigator.onLine) {
    const copy = await readCopy(path);
    if (copy) {
      showingSaved(copy.savedAt);
      return copy.data;
    }
  }
  let timer;
  const slow = new Promise((resolve) => {
    timer = setTimeout(resolve, SLOW_MS, TOO_SLOW);
  });

  try {
    const first = await Promise.race([live, slow]);
    if (first !== TOO_SLOW) {
      backOnline();
      return first;
    }
    const copy = await readCopy(path);
    if (copy) {
      savedFirst = true;
      showingSaved(copy.savedAt);
      return copy.data;
    }
    // Nothing saved yet, so keep waiting for the server.
    const data = await live;
    backOnline();
    return data;
  } catch (err) {
    if (!isConnectionError(err)) throw err;
    savedFirst = true;
    const copy = await readCopy(path);
    if (copy) {
      showingSaved(copy.savedAt);
      return copy.data;
    }
    // A search nobody ran before can still look through the rules saved on this device.
    const found = path.startsWith('/rules/search?') ? searchSavedRules(path) : null;
    if (found) {
      showingSaved(null);
      return found;
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

/** The rules a character sheet links to: race, classes, feats and gear. */
const sheetRuleIds = (ch) => [
  ch.raceId,
  ...ch.classes.map((c) => c.id),
  ...ch.feats.map((f) => f.id),
  ...ch.items.map((i) => i.entryId),
];

/** Saves rule entries ahead of time, so they open later without a connection. Skips ones already saved. */
export async function saveRulesAhead(ids) {
  for (const id of new Set(ids.filter(Boolean))) {
    if (!navigator.onLine) return;
    const path = `/rules/entries/${id}`;
    if (await readCopy(path)) continue;
    try {
      await saveCopy(path, await request(path));
    } catch {
      return;
    }
  }
}

/** Saves the rules a character uses: their race, classes, feats and gear. */
export const saveCharacterRulesAhead = (character) => saveRulesAhead(sheetRuleIds(character));

/** Saves fresh copies of these character sheets and the rules they use, so they open without a connection. */
export async function saveCharactersAhead(ids) {
  for (const id of ids) {
    if (!navigator.onLine) return;
    const path = `/characters/${id}`;
    try {
      const data = await request(path);
      await saveCopy(path, data);
      await saveCharacterRulesAhead(data.character);
    } catch {
      return;
    }
  }
}
