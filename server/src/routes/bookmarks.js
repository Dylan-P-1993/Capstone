import { Router } from 'express';
import { query } from '../db/index.js';
import { HttpError, wrap } from '../lib/http.js';
import { requireUser } from '../middleware/auth.js';

const router = Router();
router.use(requireUser);

// GET /api/bookmarks  ->  my bookmarked rules, newest first
router.get('/', wrap(async (req, res) => {
  const { rows } = await query(
    `SELECT e.id, e.kind, e.subtype, e.name, e.source_book, e.summary, b.created_at AS bookmarked_at
     FROM bookmarks b
     JOIN rule_entries e ON e.id = b.entry_id
     WHERE b.user_id = $1
     ORDER BY b.created_at DESC, e.name`,
    [req.user.id],
  );
  res.json({ bookmarks: rows });
}));

// PUT /api/bookmarks/pf1e:crb:spells/fireball  ->  bookmarks a rule. Doing it twice is fine.
// Entry ids contain slashes, so everything after the first / is the id.
router.put(/^\/(.+)$/, wrap(async (req, res) => {
  const { rowCount } = await query(
    `INSERT INTO bookmarks (user_id, entry_id)
     SELECT $1, id FROM rule_entries WHERE id = $2
     ON CONFLICT DO NOTHING`,
    [req.user.id, req.params[0]],
  );
  // Nothing was added either because it was already bookmarked or because the rule doesn't exist.
  if (!rowCount) {
    const { rows } = await query('SELECT 1 FROM rule_entries WHERE id = $1', [req.params[0]]);
    if (!rows[0]) throw new HttpError(404, 'Rule not found');
  }
  res.json({ bookmarked: true });
}));

// DELETE /api/bookmarks/pf1e:crb:spells/fireball  ->  removes the bookmark. Doing it twice is fine.
router.delete(/^\/(.+)$/, wrap(async (req, res) => {
  await query('DELETE FROM bookmarks WHERE user_id = $1 AND entry_id = $2', [req.user.id, req.params[0]]);
  res.status(204).end();
}));

export default router;
