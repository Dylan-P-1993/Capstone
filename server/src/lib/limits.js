// Limits how often one address can try something (logging in, signing up, asking for reset emails), so nobody can
// guess passwords or flood the site. Counts are kept in memory, which is enough for a single server.
import { HttpError } from './http.js';

/**
 * Middleware allowing `max` tries per `minutes` for each address (and each `by(req)` key, like the login name).
 * Past that it answers 429 with `message` until the window ends.
 */
export function limit({ max, minutes, message, by = () => '' }) {
  const hits = new Map();
  const windowMs = minutes * 60000;
  return (req, res, next) => {
    const now = Date.now();
    // Old entries go now and then, so the map doesn't grow forever.
    if (hits.size > 10000) for (const [k, v] of hits) if (v.until <= now) hits.delete(k);
    const key = `${req.ip}|${String(by(req) || '').toLowerCase().slice(0, 100)}`;
    let h = hits.get(key);
    if (!h || h.until <= now) {
      h = { count: 0, until: now + windowMs };
      hits.set(key, h);
    }
    h.count += 1;
    if (h.count > max) {
      res.set('Retry-After', String(Math.ceil((h.until - now) / 1000)));
      return next(new HttpError(429, message));
    }
    next();
  };
}
