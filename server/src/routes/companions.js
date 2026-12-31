// Animal companions, familiars and eidolons: each has its own sheet, worked out from its master's sheet.
import { HttpError, wrap, idParam } from '../lib/http.js';
import { query } from '../db/index.js';
import { fixableMath, setFix } from '../../../shared/pf1e/handFixes.js';
import { companionSheet, cleanCompanionBuild, COMPANION_KINDS, ANIMAL_BY_KEY, FAMILIAR_BY_KEY, FORM_BY_KEY } from '../../../shared/pf1e/companions.js';

const BASES = { animal: ANIMAL_BY_KEY, familiar: FAMILIAR_BY_KEY, eidolon: FORM_BY_KEY };

/** What companionSheet needs to know about the master. */
export const masterOf = (c) => ({
  name: c.name, alignment: c.alignment, classes: c.classes, bab: c.sheet.bab, hpMax: c.sheet.hp.max, baseSaves: c.sheet.baseSaves, skills: c.skills,
  featIds: (c.feats || []).map((f) => f.id),
});

/** A companion row's sheet, with what the page needs to change it. */
export const companionFromRow = (row, master) => ({
  id: row.id, characterId: row.character_id, levelBonus: row.level_bonus, notes: row.notes, build: row.build,
  ...companionSheet({ ...row.build, kind: row.kind, name: row.name, base: row.base, levelBonus: row.level_bonus, hpCurrent: row.hp_current, dailyUsed: row.daily_used, fixes: row.fixes || {} }, master),
});

const nameOf = (v) => {
  const name = typeof v === 'string' ? v.trim() : '';
  if (!name || name.length > 60) throw new HttpError(400, 'A companion needs a name of up to 60 characters');
  return name;
};

/**
 * Heals each of a character's animal companions and familiars 1 hit point per Hit Die, for a night's rest. Returns how many healed.
 * An eidolon doesn't heal naturally, so it's left alone.
 */
export async function restCompanions(client, c) {
  // Every companion's daily uses come back, an eidolon's too.
  await client.query("UPDATE companions SET daily_used = '{}' WHERE character_id = $1", [c.id]);
  const { rows } = await client.query("SELECT * FROM companions WHERE character_id = $1 AND hp_current IS NOT NULL AND kind <> 'eidolon'", [c.id]);
  for (const row of rows) {
    const s = companionFromRow(row, masterOf(c));
    const hp = s.hp.current + (s.kind === 'familiar' ? Math.max(1, c.sheet.level) : s.hd);
    await client.query('UPDATE companions SET hp_current = $1 WHERE id = $2', [hp >= s.hp.max ? null : hp, row.id]);
  }
  return rows.length;
}

/** Adds the companion routes to the /api/characters router. */
export function addCompanionRoutes(router, loadForUser) {
  const load = async (req, write = false) => {
    const c = await loadForUser(req, { write });
    const { rows } = await query('SELECT * FROM companions WHERE id = $1 AND character_id = $2', [idParam(req.params.companionId), c.id]);
    if (!rows[0]) throw new HttpError(404, 'Companion not found');
    return { c, row: rows[0] };
  };
  const reply = (res, c, row, status = 200) => res.status(status).json({
    companion: { ...companionFromRow(row, masterOf(c)), canEdit: c.canEdit },
    master: { id: c.id, name: c.name, campaignId: c.campaignId, npcOf: c.npcOf },
  });

  // GET /:id/companions  ->  { companions: [sheets] }
  router.get('/:id/companions', wrap(async (req, res) => {
    const c = await loadForUser(req);
    const { rows } = await query('SELECT * FROM companions WHERE character_id = $1 ORDER BY id', [c.id]);
    res.json({ companions: rows.map((r) => companionFromRow(r, masterOf(c))) });
  }));

  // POST /:id/companions { kind, name, base }  ->  { companion, master }
  router.post('/:id/companions', wrap(async (req, res) => {
    const c = await loadForUser(req, { write: true });
    const { kind, base } = req.body || {};
    if (!COMPANION_KINDS[kind]) throw new HttpError(400, 'Pick an animal companion, a familiar or an eidolon');
    if (!BASES[kind][base]) throw new HttpError(400, `Pick which ${kind === 'eidolon' ? 'base form' : 'creature'} it is`);
    const { rows: [{ n }] } = await query('SELECT count(*)::int AS n FROM companions WHERE character_id = $1', [c.id]);
    if (n >= 10) throw new HttpError(400, 'A character can have up to 10 companions');
    const { rows } = await query(
      'INSERT INTO companions (character_id, kind, name, base) VALUES ($1, $2, $3, $4) RETURNING *', [c.id, kind, nameOf(req.body.name), base]);
    reply(res, c, rows[0], 201);
  }));

  // GET /:id/companions/:companionId  ->  { companion, master }
  router.get('/:id/companions/:companionId', wrap(async (req, res) => {
    const { c, row } = await load(req);
    reply(res, c, row);
  }));

  // PATCH /:id/companions/:companionId { name?, base?, levelBonus?, build?, notes?, hpCurrent?, damage?, heal?, daily? }  ->  { companion, master }
  // daily: { key, used } sets the uses spent today of one of its daily abilities (a breath weapon).
  router.patch('/:id/companions/:companionId', wrap(async (req, res) => {
    const { c, row } = await load(req, true);
    const b = req.body || {};
    const next = { ...row };
    if (b.name !== undefined) next.name = nameOf(b.name);
    if (b.base !== undefined) {
      if (!BASES[row.kind][b.base]) throw new HttpError(400, 'That isn’t one of the choices');
      next.base = b.base;
    }
    if (b.levelBonus !== undefined) {
      const n = Number(b.levelBonus);
      if (!Number.isInteger(n) || n < -20 || n > 20) throw new HttpError(400, 'Extra levels must be a whole number from −20 to 20');
      next.level_bonus = n;
    }
    if (b.build !== undefined) {
      const { build, problem } = cleanCompanionBuild(b.build);
      if (problem) throw new HttpError(400, problem);
      next.build = build;
    }
    if (b.notes !== undefined) next.notes = String(b.notes).slice(0, 4000);
    // Hit points: damage, healing or a set number, up to its most.
    const { hp } = companionFromRow(next, masterOf(c));
    const whole = (v, what) => {
      const n = Number(v);
      if (!Number.isInteger(n) || Math.abs(n) > 9999) throw new HttpError(400, `${what} must be a whole number`);
      return n;
    };
    let current = hp.current;
    if (b.damage !== undefined) current -= Math.max(0, whole(b.damage, 'Damage'));
    if (b.heal !== undefined) current += Math.max(0, whole(b.heal, 'Healing'));
    if (b.hpCurrent !== undefined) current = whole(b.hpCurrent, 'Current HP');
    next.hp_current = current >= hp.max ? null : current;
    if (b.daily !== undefined) {
      const a = companionFromRow(next, masterOf(c)).daily.find((x) => x.key === b.daily?.key);
      if (!a) throw new HttpError(400, 'It has no ability like that to count');
      const used = Number(b.daily.used);
      if (!Number.isInteger(used) || used < 0 || used > a.max) throw new HttpError(400, `Uses spent must be from 0 to ${a.max}`);
      next.daily_used = { ...(row.daily_used || {}), [a.key]: used };
    }
    const { rows } = await query(
      `UPDATE companions SET name = $2, base = $3, level_bonus = $4, build = $5, notes = $6, hp_current = $7, daily_used = $8 WHERE id = $1 RETURNING *`,
      [row.id, next.name, next.base, next.level_bonus, next.build, next.notes, next.hp_current, next.daily_used || {}]);
    reply(res, c, rows[0]);
  }));

  // PATCH /:id/companions/:companionId/fixes { key, total, why? }  ->  { companion, master }
  // Fixes one of its numbers by hand from the Show math popup (see handFixes.js).
  router.patch('/:id/companions/:companionId/fixes', wrap(async (req, res) => {
    const { c, row } = await load(req, true);
    const math = typeof req.body?.key === 'string' ? fixableMath(companionFromRow(row, masterOf(c)), req.body.key) : null;
    if (!math) throw new HttpError(400, 'That number can’t be fixed by hand');
    const { fixes, problem } = setFix(row.fixes || {}, math, req.body.total, req.body.why);
    if (problem) throw new HttpError(400, problem);
    const { rows } = await query('UPDATE companions SET fixes = $2 WHERE id = $1 RETURNING *', [row.id, fixes]);
    reply(res, c, rows[0]);
  }));

  // DELETE /:id/companions/:companionId
  router.delete('/:id/companions/:companionId', wrap(async (req, res) => {
    const { row } = await load(req, true);
    await query('DELETE FROM companions WHERE id = $1', [row.id]);
    res.status(204).end();
  }));
}
