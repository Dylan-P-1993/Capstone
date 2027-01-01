import { Router } from 'express';
import { query, transaction } from '../db/index.js';
import { HttpError, wrap, idParam, requireText } from '../lib/http.js';
import { inviteCode } from '../lib/inviteCode.js';
import { requireUser, requireMember, requireGM, requireAccount } from '../middleware/auth.js';
import { MAX_LEVEL, XP_SPEEDS, xpForLevel } from '../../../shared/pf1e/advancement.js';
import { loadCharacter } from '../lib/characterSheet.js';
import { syncCombat, passTurnFrom } from '../lib/combat.js';

const router = Router();
router.use(requireUser);

/** Runs a query with a new invite code, trying a different code if that one is already taken. */
async function withNewCode(client, sql, params) {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      await client.query('SAVEPOINT code');
      return await client.query(sql, [...params, inviteCode()]);
    } catch (err) {
      if (err.code !== '23505' || err.constraint !== 'campaigns_invite_code_key') throw err;
      await client.query('ROLLBACK TO SAVEPOINT code');
    }
  }
  throw new Error('Could not make a unique invite code');
}

// GET /api/campaigns  ->  my campaigns, with my role, the GM's name and how many members each has
router.get('/', wrap(async (req, res) => {
  const { rows } = await query(
    `SELECT c.id, c.name, c.game_system, m.role, u.username AS gm_name,
            (SELECT count(*)::int FROM campaign_members x WHERE x.campaign_id = c.id) AS member_count
     FROM campaign_members m
     JOIN campaigns c ON c.id = m.campaign_id
     JOIN users u ON u.id = c.gm_id
     WHERE m.user_id = $1
     ORDER BY m.joined_at DESC`,
    [req.user.id],
  );
  res.json({ campaigns: rows });
}));

// POST /api/campaigns  { name }  ->  the new campaign, with me as its GM (GM accounts only)
router.post('/', requireAccount('gm'), wrap(async (req, res) => {
  const name = requireText(req.body.name, 'Campaign name', 100);
  const campaign = await transaction(async (client) => {
    const { rows } = await withNewCode(
      client,
      'INSERT INTO campaigns (name, gm_id, invite_code) VALUES ($1, $2, $3) RETURNING *',
      [name, req.user.id],
    );
    await client.query(
      "INSERT INTO campaign_members (campaign_id, user_id, role) VALUES ($1, $2, 'gm')",
      [rows[0].id, req.user.id],
    );
    return rows[0];
  });
  res.status(201).json({ campaign: { ...campaign, role: 'gm' } });
}));

// POST /api/campaigns/join  { inviteCode, characterId? }  ->  the campaign I joined (player accounts only)
// characterId brings one of my characters that isn't in a campaign yet. Joining a campaign I'm already in just returns it.
router.post('/join', requireAccount('player'), wrap(async (req, res) => {
  const code = typeof req.body.inviteCode === 'string' ? req.body.inviteCode.trim().toUpperCase() : '';
  const { rows } = await query('SELECT id, name, game_system FROM campaigns WHERE invite_code = $1', [code]);
  if (!rows[0]) throw new HttpError(404, 'No campaign has that invite code. Check it with your GM, since a code stops working when they make a new one');

  const characterId = req.body.characterId === undefined || req.body.characterId === null ? null : idParam(req.body.characterId);
  const role = await transaction(async (client) => {
    // If I'm already a member, this keeps my current role.
    const member = await client.query(
      `INSERT INTO campaign_members (campaign_id, user_id, role) VALUES ($1, $2, 'player')
       ON CONFLICT (campaign_id, user_id) DO UPDATE SET role = campaign_members.role
       RETURNING role`,
      [rows[0].id, req.user.id],
    );
    if (characterId) {
      const was = await loadCharacter(client, characterId);
      const moved = await client.query(
        'UPDATE characters SET campaign_id = $1 WHERE id = $2 AND user_id = $3 AND campaign_id IS NULL',
        [rows[0].id, characterId, req.user.id],
      );
      if (!moved.rowCount) throw new HttpError(400, 'That character is already in a campaign');
      // The campaign's hit points rule can change its maximum; its current HP moves with it.
      const now = await loadCharacter(client, characterId);
      if (was && now && now.sheet.hp.max !== was.sheet.hp.max) {
        await client.query('UPDATE characters SET hp_current = hp_current + $2 WHERE id = $1', [characterId, now.sheet.hp.max - was.sheet.hp.max]);
      }
    }
    return member.rows[0].role;
  });
  res.json({ campaign: { ...rows[0], role } });
}));

// GET /api/campaigns/:id  ->  the campaign and its members with their characters
// Only the GM sees the invite code.
router.get('/:id', requireMember, wrap(async (req, res) => {
  const { rows } = await query('SELECT * FROM campaigns WHERE id = $1', [req.campaignId]);
  const members = await query(
    `SELECT u.id, u.username, m.role, m.joined_at,
            coalesce((SELECT json_agg(json_build_object('id', ch.id, 'name', ch.name, 'xp', ch.xp, 'levelsReady', ch.levels_ready,
                        -- A vigilante in another identity, by the name they go by now.
                        'as', CASE ch.identity->>'now' WHEN 'vigilante' THEN coalesce(nullif(ch.identity->'vigilante'->>'name', ''), 'The Vigilante')
                                                       WHEN 'mundane' THEN 'a stranger' END,
                        'level', (SELECT coalesce(sum(cc.levels), 0) FROM character_classes cc WHERE cc.character_id = ch.id AND cc.track = 1))
                        ORDER BY ch.id)
                      FROM characters ch
                      WHERE ch.campaign_id = m.campaign_id AND ch.user_id = u.id), '[]') AS characters
     FROM campaign_members m
     JOIN users u ON u.id = m.user_id
     WHERE m.campaign_id = $1
     ORDER BY m.role, u.username`,
    [req.campaignId],
  );
  const { invite_code: code, ...campaign } = rows[0];
  res.json({
    campaign: { ...campaign, role: req.role, ...(req.role === 'gm' && { invite_code: code }) },
    members: members.rows,
  });
}));

// PATCH /api/campaigns/:id/leveling  { advancement?, xpSpeed?, playersLevelUp?, hpMethod? }  ->  the campaign's leveling settings (GM only)
// advancement is 'milestone' or 'xp'; xpSpeed is 'slow', 'medium' or 'fast' (the Core Rulebook's XP tables).
// hpMethod is the table's hit points rule: 'player' (each picks), 'average' or 'max'.
router.patch('/:id/leveling', requireMember, requireGM, wrap(async (req, res) => {
  const { advancement, xpSpeed, playersLevelUp, hpMethod } = req.body;
  if (hpMethod !== undefined && !['player', 'average', 'max'].includes(hpMethod)) throw new HttpError(400, 'Hit points are each player\u2019s pick, the average or the maximum');
  if (advancement !== undefined && !['milestone', 'xp'].includes(advancement)) throw new HttpError(400, 'Choose milestone or experience leveling');
  if (xpSpeed !== undefined && !(xpSpeed in XP_SPEEDS)) throw new HttpError(400, 'XP speed is slow, medium or fast');
  if (playersLevelUp !== undefined && typeof playersLevelUp !== 'boolean') throw new HttpError(400, 'playersLevelUp is true or false');
  const leveling = await transaction(async (client) => {
    // Each character's current HP moves with its maximum when the rule changes, so nobody at full looks hurt.
    const ids = hpMethod === undefined ? [] : (await client.query('SELECT id FROM characters WHERE campaign_id = $1', [req.campaignId])).rows.map((r) => r.id);
    const before = new Map();
    for (const id of ids) before.set(id, (await loadCharacter(client, id))?.sheet.hp.max);
    const { rows } = await client.query(
      `UPDATE campaigns SET advancement = coalesce($1, advancement), xp_speed = coalesce($2, xp_speed),
         players_level_up = coalesce($3, players_level_up), hp_method = coalesce($5, hp_method)
       WHERE id = $4 RETURNING advancement, xp_speed, players_level_up, hp_method`,
      [advancement ?? null, xpSpeed ?? null, playersLevelUp ?? null, req.campaignId, hpMethod ?? null]);
    for (const id of ids) {
      const after = (await loadCharacter(client, id))?.sheet.hp.max;
      if (after == null || before.get(id) == null || after === before.get(id)) continue;
      await client.query('UPDATE characters SET hp_current = hp_current + $2 WHERE id = $1', [id, after - before.get(id)]);
      await syncCombat(client, id);
    }
    return rows[0];
  });
  res.json({ leveling });
}));

/** The campaign's characters with their level, for handing out XP and levels. */
async function partyOf(db, campaignId) {
  const { rows } = await db.query(
    `SELECT ch.id, ch.name, ch.xp, ch.levels_ready,
            (SELECT coalesce(sum(cc.levels), 0)::int FROM character_classes cc WHERE cc.character_id = ch.id AND cc.track = 1) AS level
     FROM characters ch WHERE ch.campaign_id = $1 ORDER BY ch.id`, [campaignId]);
  return rows;
}
const partyJson = (rows) => rows.map((r) => ({ id: r.id, name: r.name, xp: r.xp, level: r.level, levelsReady: r.levels_ready }));

// POST /api/campaigns/:id/xp  { amount, characterId?, split? }  ->  { characters } with their new XP (GM only)
// With characterId, that one character gets the XP. Otherwise every character gets it, or with split: true it's divided
// evenly between them, the way the Core Rulebook shares out an encounter's XP. A negative amount takes XP away.
router.post('/:id/xp', requireMember, requireGM, wrap(async (req, res) => {
  const amount = Number(req.body.amount);
  if (!Number.isInteger(amount) || amount === 0 || Math.abs(amount) > 10000000) throw new HttpError(400, 'XP must be a whole number, and not 0');
  const party = await partyOf({ query }, req.campaignId);
  let targets = party;
  if (req.body.characterId !== undefined && req.body.characterId !== null) {
    const id = idParam(req.body.characterId);
    targets = party.filter((c) => c.id === id);
    if (!targets.length) throw new HttpError(404, 'That character isn’t in this campaign');
  }
  if (!targets.length) throw new HttpError(400, 'Nobody in the party has a character yet');
  const each = req.body.split === true && targets.length > 1 ? Math.trunc(amount / targets.length) : amount;
  await query('UPDATE characters SET xp = greatest(xp + $1, 0) WHERE id = ANY($2)', [each, targets.map((c) => c.id)]);
  res.json({ each, characters: partyJson(await partyOf({ query }, req.campaignId)) });
}));

// POST /api/campaigns/:id/level-up  ->  { leveled, characters } (GM only)
// Hands every character a level to take. Each player then picks what the level gives from the Level up button.
// In an XP game, only characters with enough XP for their next level get one.
router.post('/:id/level-up', requireMember, requireGM, wrap(async (req, res) => {
  const { rows } = await query('SELECT advancement, xp_speed FROM campaigns WHERE id = $1', [req.campaignId]);
  const party = await partyOf({ query }, req.campaignId);
  // Characters who still have a level waiting are skipped, so pressing the button twice doesn't hand out two.
  const ready = party.filter((c) => c.levels_ready === 0 && c.level < MAX_LEVEL
    && (rows[0].advancement !== 'xp' || c.xp >= xpForLevel(c.level + 1, rows[0].xp_speed)));
  if (ready.length) await query('UPDATE characters SET levels_ready = levels_ready + 1 WHERE id = ANY($1)', [ready.map((c) => c.id)]);
  res.json({ leveled: ready.map((c) => c.name), characters: partyJson(await partyOf({ query }, req.campaignId)) });
}));

// PATCH /api/campaigns/:id  { name }  ->  the renamed campaign (GM only)
router.patch('/:id', requireMember, requireGM, wrap(async (req, res) => {
  const name = requireText(req.body.name, 'Campaign name', 100);
  const { rows } = await query('UPDATE campaigns SET name = $1 WHERE id = $2 RETURNING *', [name, req.campaignId]);
  res.json({ campaign: { ...rows[0], role: 'gm' } });
}));

// POST /api/campaigns/:id/invite-code  ->  a new invite code; the old one stops working (GM only)
router.post('/:id/invite-code', requireMember, requireGM, wrap(async (req, res) => {
  const { rows } = await transaction((client) =>
    withNewCode(client, 'UPDATE campaigns SET invite_code = $2 WHERE id = $1 RETURNING invite_code', [req.campaignId]),
  );
  res.json({ inviteCode: rows[0].invite_code });
}));

// DELETE /api/campaigns/:id  ->  deletes the campaign and everything in it (GM only)
router.delete('/:id', requireMember, requireGM, wrap(async (req, res) => {
  await query('DELETE FROM campaigns WHERE id = $1', [req.campaignId]);
  res.status(204).end();
}));

// DELETE /api/campaigns/:id/members/:userId
// The GM can remove a player, and a player can remove themselves to leave. Their characters go back to the player.
router.delete('/:id/members/:userId', requireMember, wrap(async (req, res) => {
  const userId = idParam(req.params.userId);
  const self = userId === req.user.id;
  if (!self && req.role !== 'gm') throw new HttpError(403, 'Only the GM can remove players');
  if (self && req.role === 'gm') throw new HttpError(400, 'The GM can’t leave their own campaign. Delete it instead.');

  await transaction(async (client) => {
    // Take their characters out of this campaign's fights (passing the turn on if it was one of theirs), then give the
    // characters back to the player.
    const { rows: leaving } = await client.query(
      'SELECT id FROM combatants WHERE character_id IN (SELECT id FROM characters WHERE campaign_id = $1 AND user_id = $2)',
      [req.campaignId, userId],
    );
    await passTurnFrom(client, leaving.map((r) => r.id));
    await client.query(
      'DELETE FROM combatants WHERE character_id IN (SELECT id FROM characters WHERE campaign_id = $1 AND user_id = $2)',
      [req.campaignId, userId],
    );
    await client.query('UPDATE characters SET campaign_id = NULL WHERE campaign_id = $1 AND user_id = $2', [req.campaignId, userId]);
    await client.query('UPDATE encounters SET updated_at = clock_timestamp() WHERE campaign_id = $1', [req.campaignId]);
    const { rowCount } = await client.query(
      "DELETE FROM campaign_members WHERE campaign_id = $1 AND user_id = $2 AND role = 'player'",
      [req.campaignId, userId],
    );
    if (!rowCount) throw new HttpError(404, 'That player isn’t in this campaign');
  });
  res.status(204).end();
}));

export default router;
