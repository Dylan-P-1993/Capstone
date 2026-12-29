import { Router } from 'express';
import { query, transaction } from '../db/index.js';
import { HttpError, wrap, idParam, requireText } from '../lib/http.js';
import { requireUser, requireMember, requireGM } from '../middleware/auth.js';
import { cleanMap, playerView } from '../../../shared/dungeon.js';

const MAX_MAPS = 50;
const COLUMNS = 'id, name, data, shown, updated_at::text AS version';

/** One map as the GM sees it. */
const forGM = (row) => ({ id: row.id, name: row.name, shown: row.shown, version: row.version, ...row.data });

/** Loads a map in this campaign, or says it isn't there. */
async function mapFor(req) {
  const { rows } = await query(
    `SELECT ${COLUMNS} FROM dungeon_maps WHERE id = $1 AND campaign_id = $2`, [idParam(req.params.mapId), req.campaignId]);
  if (!rows[0]) throw new HttpError(404, 'That map isn’t here any more. It may have been deleted');
  return rows[0];
}

/** Keeps fight markers only for fights in this campaign. */
async function keepOwnFights(campaignId, map) {
  const ids = map.features.filter((f) => f.encounterId).map((f) => f.encounterId);
  if (!ids.length) return map;
  const { rows } = await query('SELECT id FROM encounters WHERE campaign_id = $1 AND id = ANY($2)', [campaignId, ids]);
  const ours = new Set(rows.map((r) => r.id));
  return {
    ...map,
    features: map.features.map((f) => (f.encounterId && !ours.has(f.encounterId) ? { x: f.x, y: f.y, kind: f.kind } : f)),
  };
}

// Routes under /api/campaigns/:campaignId/maps
export const campaignMaps = Router({ mergeParams: true });
campaignMaps.use(requireUser, requireMember);

// GET /shown?since=<version>  ->  the map the GM is showing, for everyone in the campaign
// Players only get the squares the GM has revealed. Answers 304 when nothing changed, so checking every few seconds stays cheap.
campaignMaps.get('/shown', wrap(async (req, res) => {
  const { rows } = await query(`SELECT ${COLUMNS} FROM dungeon_maps WHERE campaign_id = $1 AND shown`, [req.campaignId]);
  const version = rows[0]?.version ?? 'none';
  if (req.query.since && req.query.since === version) return res.status(304).end();
  if (!rows[0]) return res.json({ map: null, version });
  const map = req.role === 'gm' ? forGM(rows[0]) : { id: rows[0].id, name: rows[0].name, ...playerView(rows[0].data) };
  res.json({ map, version });
}));

// Everything below is for the GM only.
campaignMaps.use(requireGM);

// GET  ->  the campaign's maps, newest first, without their squares
campaignMaps.get('/', wrap(async (req, res) => {
  const { rows } = await query(
    `SELECT id, name, shown, updated_at AS "updatedAt" FROM dungeon_maps WHERE campaign_id = $1
     ORDER BY updated_at DESC, id DESC`, [req.campaignId]);
  res.json({ maps: rows });
}));

// POST { name }  ->  a new blank map
campaignMaps.post('/', wrap(async (req, res) => {
  const name = requireText(req.body?.name, 'Map name', 100);
  const { rows: count } = await query('SELECT count(*)::int AS n FROM dungeon_maps WHERE campaign_id = $1', [req.campaignId]);
  if (count[0].n >= MAX_MAPS) throw new HttpError(400, `A campaign can have up to ${MAX_MAPS} maps. Delete an old one first.`);
  const { rows } = await query(
    `INSERT INTO dungeon_maps (campaign_id, name) VALUES ($1, $2) RETURNING ${COLUMNS}`, [req.campaignId, name]);
  res.status(201).json({ map: forGM(rows[0]) });
}));

// GET /:mapId  ->  the whole map
campaignMaps.get('/:mapId', wrap(async (req, res) => {
  res.json({ map: forGM(await mapFor(req)) });
}));

// PATCH /:mapId { name?, data?, shown? }
// data is the whole map: { floor, features, revealed }. shown: true shows this map to players instead of any other.
campaignMaps.patch('/:mapId', wrap(async (req, res) => {
  const row = await mapFor(req);
  const b = req.body ?? {};
  if (b.shown !== undefined && typeof b.shown !== 'boolean') throw new HttpError(400, 'shown must be true or false');
  const name = b.name === undefined ? null : requireText(b.name, 'Map name', 100);
  const data = b.data === undefined ? null : await keepOwnFights(req.campaignId, cleanMap(b.data));
  if (name === null && data === null && b.shown === undefined) throw new HttpError(400, 'Nothing to change');

  const saved = await transaction(async (client) => {
    if (b.shown === true) {
      await client.query('UPDATE dungeon_maps SET shown = false WHERE campaign_id = $1 AND shown AND id <> $2', [req.campaignId, row.id]);
    }
    const { rows } = await client.query(
      `UPDATE dungeon_maps SET name = coalesce($2, name), data = coalesce($3::jsonb, data), shown = coalesce($4, shown)
       WHERE id = $1 RETURNING ${COLUMNS}`,
      [row.id, name, data && JSON.stringify(data), b.shown ?? null]);
    return rows[0];
  });
  res.json({ map: forGM(saved) });
}));

// DELETE /:mapId
campaignMaps.delete('/:mapId', wrap(async (req, res) => {
  const row = await mapFor(req);
  await query('DELETE FROM dungeon_maps WHERE id = $1', [row.id]);
  res.status(204).end();
}));
