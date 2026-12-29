import { Router } from 'express';
import { query } from '../db/index.js';
import { HttpError, wrap, idParam, requireText } from '../lib/http.js';
import { requireUser, requireMember } from '../middleware/auth.js';

const BODY_MAX = 20000;
const COLUMNS = 'id, title, body, created_at AS "createdAt", updated_at AS "updatedAt"';

/** Checks the note body is text and not too long. An empty body is fine. */
function bodyText(value) {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string') throw new HttpError(400, 'Body must be text');
  if (value.length > BODY_MAX) throw new HttpError(400, `A note can be up to ${BODY_MAX.toLocaleString('en-US')} characters long`);
  return value;
}

/**
 * Makes the notes routes. Each person only ever sees their own notes.
 * Campaign notes live under /api/campaigns/:campaignId/notes, and personal notes (in no campaign) under /api/notes.
 */
function notesRouter({ personal }) {
  const router = Router({ mergeParams: true });
  router.use(personal ? requireUser : [requireUser, requireMember]);
  // Personal notes are the ones with no campaign. $1 is the campaign, $2 is me.
  const campaign = (req) => (personal ? null : req.campaignId);
  const mine = 'campaign_id IS NOT DISTINCT FROM $1::int AND user_id = $2';

  // GET  ->  my notes, most recently edited first
  router.get('/', wrap(async (req, res) => {
    const { rows } = await query(
      `SELECT ${COLUMNS} FROM notes WHERE ${mine} ORDER BY updated_at DESC, id DESC`,
      [campaign(req), req.user.id],
    );
    res.json({ notes: rows });
  }));

  // POST { title, body }  ->  creates a note
  router.post('/', wrap(async (req, res) => {
    const title = requireText(req.body?.title, 'Title', 120);
    const body = bodyText(req.body?.body);
    const { rows } = await query(
      `INSERT INTO notes (campaign_id, user_id, title, body) VALUES ($1, $2, $3, $4) RETURNING ${COLUMNS}`,
      [campaign(req), req.user.id, title, body],
    );
    res.status(201).json({ note: rows[0] });
  }));

  // PATCH /:noteId { title?, body? }  ->  changes my note
  router.patch('/:noteId', wrap(async (req, res) => {
    const changes = {};
    if (req.body?.title !== undefined) changes.title = requireText(req.body.title, 'Title', 120);
    if (req.body?.body !== undefined) changes.body = bodyText(req.body.body);
    if (!Object.keys(changes).length) throw new HttpError(400, 'Nothing to change');

    const { rows } = await query(
      `UPDATE notes SET title = coalesce($4, title), body = coalesce($5, body)
       WHERE ${mine} AND id = $3
       RETURNING ${COLUMNS}`,
      [campaign(req), req.user.id, idParam(req.params.noteId), changes.title ?? null, changes.body ?? null],
    );
    // Someone else's note looks the same as a missing one.
    if (!rows[0]) throw new HttpError(404, 'That note isn’t here any more. It may have been deleted on another device');
    res.json({ note: rows[0] });
  }));

  // DELETE /:noteId  ->  deletes my note
  router.delete('/:noteId', wrap(async (req, res) => {
    const { rowCount } = await query(
      `DELETE FROM notes WHERE ${mine} AND id = $3`,
      [campaign(req), req.user.id, idParam(req.params.noteId)],
    );
    if (!rowCount) throw new HttpError(404, 'That note isn’t here any more. It may have been deleted on another device');
    res.status(204).end();
  }));

  return router;
}

export const campaignNotes = notesRouter({ personal: false });
export const personalNotes = notesRouter({ personal: true });
