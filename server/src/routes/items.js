import { Router } from 'express';
import { query } from '../db/index.js';
import { HttpError, wrap, idParam } from '../lib/http.js';
import { requireUser, requireMember, requireGM } from '../middleware/auth.js';
import { cleanItem } from '../../../shared/pf1e/homebrew.js';

const MAX_LIBRARY = 500;

/** A library row as the page sees it: the item, with its id. */
const fromRow = (row) => ({ ...row.item, id: row.id });

/** Checks an item sent by the GM, or says what's wrong with it. */
function itemFrom(body) {
  const { item, problem } = cleanItem(body?.item);
  if (problem) throw new HttpError(400, problem);
  return item;
}

// Routes under /api/campaigns/:campaignId/items: the GM's homebrew items for this campaign.
export const campaignItems = Router({ mergeParams: true });
campaignItems.use(requireUser, requireMember, requireGM);

// GET  ->  every item in the library, by name
campaignItems.get('/', wrap(async (req, res) => {
  const { rows } = await query("SELECT id, item FROM campaign_items WHERE campaign_id = $1 ORDER BY lower(item->>'name'), id", [req.campaignId]);
  res.json({ items: rows.map(fromRow) });
}));

// POST { item }  ->  adds a homebrew item
campaignItems.post('/', wrap(async (req, res) => {
  const item = itemFrom(req.body);
  const { rows: count } = await query('SELECT count(*)::int AS n FROM campaign_items WHERE campaign_id = $1', [req.campaignId]);
  if (count[0].n >= MAX_LIBRARY) throw new HttpError(400, `A campaign’s library holds up to ${MAX_LIBRARY} items`);
  const { rows } = await query(
    'INSERT INTO campaign_items (campaign_id, item) VALUES ($1, $2) RETURNING id, item', [req.campaignId, JSON.stringify(item)]);
  res.status(201).json({ item: fromRow(rows[0]) });
}));

// PUT /:itemId { item }  ->  changes it. Copies already handed out or stocked in shops stay as they were.
campaignItems.put('/:itemId', wrap(async (req, res) => {
  const item = itemFrom(req.body);
  const { rows } = await query(
    'UPDATE campaign_items SET item = $3 WHERE id = $1 AND campaign_id = $2 RETURNING id, item',
    [idParam(req.params.itemId), req.campaignId, JSON.stringify(item)]);
  if (!rows[0]) throw new HttpError(404, 'That item isn’t in the library any more');
  res.json({ item: fromRow(rows[0]) });
}));

// DELETE /:itemId
campaignItems.delete('/:itemId', wrap(async (req, res) => {
  const { rowCount } = await query('DELETE FROM campaign_items WHERE id = $1 AND campaign_id = $2', [idParam(req.params.itemId), req.campaignId]);
  if (!rowCount) throw new HttpError(404, 'That item isn’t in the library any more');
  res.status(204).end();
}));
