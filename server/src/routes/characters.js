import { Router } from 'express';
import { HttpError, wrap, idParam, requireText } from '../lib/http.js';
import { query } from '../db/index.js';
import { requireUser, requireMember } from '../middleware/auth.js';
import { loadCharacter } from '../lib/characterSheet.js';

// ---- /api/campaigns/:campaignId/characters ----
export const campaignCharacters = Router({ mergeParams: true });
campaignCharacters.use(requireUser, requireMember);

// GET -> every character in the campaign, with the numbers the party list shows
campaignCharacters.get('/', wrap(async (req, res) => {
  const { rows } = await query('SELECT id FROM characters WHERE campaign_id = $1 ORDER BY id', [req.campaignId]);
  const party = await Promise.all(rows.map(async ({ id }) => {
    const c = await loadCharacter({ query }, id);
    return {
      id: c.id, name: c.name, owner: c.owner, userId: c.userId,
      race: c.sheet.race, classes: c.classes, level: c.sheet.level,
      hp: c.sheet.hp, ac: c.sheet.ac.total, conditions: c.sheet.conditions,
    };
  }));
  res.json({ characters: party });
}));

// ---- /api/characters/:id ----
export const characters = Router();
characters.use(requireUser);

/** Loads a character and checks who can see it. Anyone in the campaign can view it; only its owner and the GM can change it. */
async function loadForUser(req, { write = false } = {}) {
  const c = await loadCharacter({ query }, idParam(req.params.id));
  if (!c) throw new HttpError(404, 'Character not found');
  const { rows } = await query(
    'SELECT role FROM campaign_members WHERE campaign_id = $1 AND user_id = $2', [c.campaignId, req.user.id]);
  const role = rows[0]?.role;
  if (!role) throw new HttpError(404, 'Character not found');
  const canEdit = c.userId === req.user.id || role === 'gm';
  if (write && !canEdit) throw new HttpError(403, 'You can only change your own characters');
  return { ...c, canEdit, viewerRole: role };
}

// GET /api/characters/:id -> the full sheet
characters.get('/:id', wrap(async (req, res) => {
  res.json({ character: await loadForUser(req) });
}));

// PATCH /api/characters/:id/hp { hpCurrent?, hpTemp? } or { damage } or { heal }
// Damage comes off temporary HP first. HP can drop below 0, which means the character is dying.
characters.patch('/:id/hp', wrap(async (req, res) => {
  const c = await loadForUser(req, { write: true });
  const max = c.sheet.hp.max;
  let { current, temp } = c.sheet.hp;
  const int = (v, name) => {
    const n = Number(v);
    if (!Number.isInteger(n) || Math.abs(n) > 9999) throw new HttpError(400, `${name} must be a whole number`);
    return n;
  };
  if (req.body.damage !== undefined) {
    let dmg = Math.max(0, int(req.body.damage, 'Damage'));
    const fromTemp = Math.min(temp, dmg);
    temp -= fromTemp; dmg -= fromTemp; current -= dmg;
  }
  if (req.body.heal !== undefined) current = Math.min(max, current + Math.max(0, int(req.body.heal, 'Healing')));
  if (req.body.hpCurrent !== undefined) current = Math.min(max, int(req.body.hpCurrent, 'Current HP'));
  if (req.body.hpTemp !== undefined) temp = Math.max(0, int(req.body.hpTemp, 'Temporary HP'));
  await query(
    'UPDATE characters SET hp_current = $1, hp_temp = $2, updated_at = now() WHERE id = $3',
    [current, temp, c.id]);
  res.json({ hp: { max, current, temp } });
}));

// PATCH /api/characters/:id { name?, alignment?, str?, dex?, con?, int?, wis?, cha? }
// Ability scores can only change while the sheet is unlocked, so nobody changes them by accident.
const ALIGNMENTS = ['LG', 'NG', 'CG', 'LN', 'N', 'CN', 'LE', 'NE', 'CE'];
characters.patch('/:id', wrap(async (req, res) => {
  const c = await loadForUser(req, { write: true });
  const sets = [];
  const params = [];
  const set = (col, val) => { params.push(val); sets.push(`${col} = $${params.length}`); };
  if (req.body.name !== undefined) set('name', requireText(req.body.name, 'Name', 80));
  if (req.body.alignment !== undefined) {
    if (!ALIGNMENTS.includes(req.body.alignment)) throw new HttpError(400, 'Unknown alignment');
    set('alignment', req.body.alignment);
  }
  const scores = ['str', 'dex', 'con', 'int', 'wis', 'cha'].filter((ab) => req.body[ab] !== undefined);
  if (scores.length && c.statsLocked) throw new HttpError(409, 'Unlock the sheet before changing ability scores');
  for (const ab of scores) {
    const n = Number(req.body[ab]);
    if (!Number.isInteger(n) || n < 1 || n > 40) throw new HttpError(400, 'Ability scores must be whole numbers from 1 to 40');
    set(ab, n);
  }
  if (!sets.length) throw new HttpError(400, 'Nothing to change');
  params.push(c.id);
  await query(`UPDATE characters SET ${sets.join(', ')}, updated_at = now() WHERE id = $${params.length}`, params);
  res.json({ character: await loadForUser(req) });
}));

// PATCH /api/characters/:id/lock { locked } -> lock or unlock the ability scores
characters.patch('/:id/lock', wrap(async (req, res) => {
  const c = await loadForUser(req, { write: true });
  if (typeof req.body.locked !== 'boolean') throw new HttpError(400, 'locked must be true or false');
  await query('UPDATE characters SET stats_locked = $1, updated_at = now() WHERE id = $2', [req.body.locked, c.id]);
  res.json({ statsLocked: req.body.locked });
}));
