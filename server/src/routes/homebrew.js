import { Router } from 'express';
import { randomBytes } from 'node:crypto';
import { query } from '../db/index.js';
import { HttpError, wrap } from '../lib/http.js';
import { requireUser, requireAccount } from '../middleware/auth.js';
import { buildCreature, cleanCreature, creatureEntry } from '../../../shared/pf1e/monsterCreation.js';

// Routes under /api/homebrew: a GM's own creatures, made with the Bestiary's monster creation rules.
// Each is a rules library entry only its maker sees, so the bestiary, encounters and fight tracker use it like any other.
const router = Router();
router.use(requireUser, requireAccount('gm'));

const MAX_CREATURES = 300;
const idFor = (userId, key) => `homebrew:${userId}:creatures/${key}`;
const slug = (s) => String(s).toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'creature';

/** Checks a creature sent by the GM and turns it into a library entry, or says what's wrong. */
function entryFrom(body, username) {
  const { creature, problem } = cleanCreature(body?.creature);
  if (problem) throw new HttpError(400, problem);
  const built = buildCreature(creature);
  const { data, bodyHtml } = creatureEntry(creature, built);
  return {
    creature, data, bodyHtml,
    summary: `CR ${creature.cr} ${creature.size} ${creature.type}. ${creature.description}`.slice(0, 300).trim(),
    attribution: `Homebrew by ${username}. Made with the Bestiary's monster creation rules.`,
  };
}

/** A creature as the builder sees it. */
const fromRow = (r) => ({ id: r.id, key: r.id.split('/').pop(), name: r.name, cr: r.data.cr, type: r.data.type, size: r.data.size, creature: r.data.homebrew });

// GET  ->  { creatures: [...] } the GM's creatures, by name
router.get('/creatures', wrap(async (req, res) => {
  const { rows } = await query("SELECT id, name, data FROM rule_entries WHERE owner_id = $1 AND kind = 'creature' ORDER BY lower(name), id", [req.user.id]);
  res.json({ creatures: rows.map(fromRow) });
}));

// POST { creature }  ->  { creature } adds one to the GM's bestiary
router.post('/creatures', wrap(async (req, res) => {
  const { rows: count } = await query('SELECT count(*)::int AS n FROM rule_entries WHERE owner_id = $1', [req.user.id]);
  if (count[0].n >= MAX_CREATURES) throw new HttpError(400, `You can keep up to ${MAX_CREATURES} homebrew creatures.`);
  const e = entryFrom(req.body, req.user.username);
  const id = idFor(req.user.id, `${slug(e.creature.name)}-${randomBytes(3).toString('hex')}`);
  const { rows } = await query(
    `INSERT INTO rule_entries (id, game_system, kind, subtype, name, source_book, license_id, attribution, summary, body_html, tags, data, owner_id)
     VALUES ($1, 'pf1e', 'creature', $2, $3, 'Homebrew', 'Homebrew', $4, $5, $6, $7, $8, $9)
     RETURNING id, name, data`,
    [id, e.creature.type, e.creature.name, e.attribution, e.summary, e.bodyHtml, ['homebrew', `cr:${e.creature.cr}`], e.data, req.user.id]);
  res.status(201).json({ creature: fromRow(rows[0]) });
}));

// PUT /creatures/:key { creature }  ->  { creature } changes one; fights it's already in keep their numbers
router.put('/creatures/:key', wrap(async (req, res) => {
  const e = entryFrom(req.body, req.user.username);
  const { rows } = await query(
    `UPDATE rule_entries SET name = $3, subtype = $4, summary = $5, body_html = $6, data = $7, attribution = $8, tags = $9
     WHERE id = $1 AND owner_id = $2 RETURNING id, name, data`,
    [idFor(req.user.id, req.params.key), req.user.id, e.creature.name, e.creature.type, e.summary, e.bodyHtml, e.data, e.attribution,
      ['homebrew', `cr:${e.creature.cr}`]]);
  if (!rows[0]) throw new HttpError(404, 'That creature isn’t in your bestiary');
  res.json({ creature: fromRow(rows[0]) });
}));

// DELETE /creatures/:key  ->  204, unless it's still in a fight
router.delete('/creatures/:key', wrap(async (req, res) => {
  const id = idFor(req.user.id, req.params.key);
  const { rows: used } = await query('SELECT count(*)::int AS n FROM combatants WHERE monster_id = $1', [id]);
  if (used[0].n) throw new HttpError(409, 'It’s still in an encounter. Remove it from the fight first.');
  const { rowCount } = await query('DELETE FROM rule_entries WHERE id = $1 AND owner_id = $2', [id, req.user.id]);
  if (!rowCount) throw new HttpError(404, 'That creature isn’t in your bestiary');
  res.status(204).end();
}));

export default router;
