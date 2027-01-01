import { Router } from 'express';
import { HttpError, wrap, idParam, requireText } from '../lib/http.js';
import { query, transaction } from '../db/index.js';
import { requireUser, requireMember, requireAccount } from '../middleware/auth.js';
import { loadCharacter } from '../lib/characterSheet.js';
import { buildProblems, validateBuild, saveBuildParts } from '../lib/characterBuild.js';
import { touchEncounter } from './encounters.js';
import { syncCombat, healNonlethal, hurtNonlethal, passTurnFrom, combatantsOf } from '../lib/combat.js';
import { levelUpProblems, levelUpStatus } from '../../../shared/pf1e/advancement.js';
import { addMagicRoutes } from './characterMagic.js';
import { addActionRoutes } from './characterActions.js';
import { addCompanionRoutes } from './companions.js';
import { addIdentityRoutes } from './characterIdentity.js';
import { fixableMath, setFix } from '../../../shared/pf1e/handFixes.js';
import { cleanCustomTraits } from '../../../shared/pf1e/customTraits.js';

/** A campaign's leveling settings, in the shape levelUpStatus wants. */
const levelingOf = (row) => row && ({
  advancement: row.advancement, xpSpeed: row.xp_speed, playersLevelUp: row.players_level_up,
});

const ABILITY_COLUMNS = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

/** The short version of a character that lists show. */
const summary = (c) => ({
  id: c.id, name: c.name, owner: c.owner, userId: c.userId, campaignId: c.campaignId,
  race: c.sheet.race, classes: c.classes, level: c.sheet.level,
  hp: c.sheet.hp, ac: c.sheet.ac.total, conditions: c.sheet.conditions,
});

/**
 * A build sent for a saved character, with what's kept apart from it: traits added on the sheet (their bonus feats count),
 * and the campaign's hit points rule when its GM set one.
 */
const withSaved = (c, body) => ({
  ...body, customTraits: c.customTraits || [],
  ...(c.hpRule && { choices: { ...body?.choices, hpMethod: c.hpRule } }),
});
/** The choices to save: the player's own hit points pick is kept under a campaign rule, for if the GM drops the rule. */
const ownHpPick = (input, own) => ({ ...input, choices: { ...input.choices, hpMethod: own === 'max' ? 'max' : 'average' } });

/** Saves a new character from a creator build, at full HP, in a campaign or in none. npcOf makes it an NPC in that campaign's world. Returns its id. */
export async function createCharacter(req, campaignId, npcOf = null) {
  // A campaign's hit points rule, when its GM set one, is the character's.
  const rule = campaignId ? (await query('SELECT hp_method FROM campaigns WHERE id = $1', [campaignId])).rows[0]?.hp_method : null;
  const body = ['average', 'max'].includes(rule) ? { ...req.body, choices: { ...req.body.choices, hpMethod: rule } } : req.body;
  const validated = await validateBuild({ query }, body);
  const { sheet } = validated;
  const input = body === req.body ? validated.input : ownHpPick(validated.input, req.body.choices?.hpMethod);
  return transaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO characters (campaign_id, user_id, name, race_id, racial_bonus, alignment,
         str, dex, con, int, wis, cha, hp_current, gestalt, choices, npc_of)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16) RETURNING id`,
      [campaignId, req.user.id, req.body.name.trim(), input.raceId, input.racialBonus, req.body.alignment || null,
        ...ABILITY_COLUMNS.map((ab) => input.abilities[ab]), sheet.hp.max, input.gestalt, input.choices, npcOf],
    );
    await saveBuildParts(client, rows[0].id, input);
    return rows[0].id;
  });
}

// Routes under /api/campaigns/:campaignId/characters
export const campaignCharacters = Router({ mergeParams: true });
campaignCharacters.use(requireUser, requireMember);

// GET -> every character in the campaign, with the numbers the party list shows
campaignCharacters.get('/', wrap(async (req, res) => {
  const { rows } = await query('SELECT id FROM characters WHERE campaign_id = $1 ORDER BY id', [req.campaignId]);
  const party = await Promise.all(rows.map(async ({ id }) => summary(await loadCharacter({ query }, id))));
  res.json({ characters: party });
}));

// POST { name, alignment, raceId, racialBonus, abilities, gestalt, classes, skills, feats, items }
// Creates a character from a creator build, starting at full HP. The server checks the build again first.
campaignCharacters.post('/', wrap(async (req, res) => {
  const id = await createCharacter(req, req.campaignId);
  const character = await loadCharacter({ query }, id);
  res.status(201).json({ character: { ...character, canEdit: true, viewerRole: req.role } });
}));

// Routes under /api/characters
export const characters = Router();
characters.use(requireUser);

// GET  ->  all my characters, in a campaign or not
characters.get('/', wrap(async (req, res) => {
  const { rows } = await query(
    `SELECT ch.id, ch.levels_ready, c.name AS campaign_name FROM characters ch
     LEFT JOIN campaigns c ON c.id = ch.campaign_id
     WHERE ch.user_id = $1 AND ch.npc_of IS NULL ORDER BY ch.id`, [req.user.id]);
  const mine = await Promise.all(rows.map(async (r) => {
    const c = await loadCharacter({ query }, r.id);
    // Picks still to make and other warnings, so the list can say which characters need finishing.
    return { ...summary(c), campaignName: r.campaign_name, levelsReady: r.levels_ready, toFinish: c.sheet.warnings || [] };
  }));
  res.json({ characters: mine });
}));

// POST { a build, as for a campaign }  ->  a character that isn't in a campaign yet (player accounts only)
characters.post('/', requireAccount('player'), wrap(async (req, res) => {
  const id = await createCharacter(req, null);
  res.status(201).json({ character: { ...(await loadCharacter({ query }, id)), canEdit: true, viewerRole: null } });
}));

/** What a player sees of an unidentified item: its mystery name, and whether it looks like something to use. */
const mystery = (i) => ({
  id: i.id, name: i.unknownName || 'Unidentified item', category: i.category, quantity: i.quantity,
  usable: Boolean(i.useId || i.customUse),
});
/** Only the GM sees what unidentified items really are. */
const forViewer = (c, role) => (role === 'gm' ? c : { ...c, unidentified: c.unidentified.map(mystery) });

/**
 * Loads a character and checks who can see it. Anyone in its campaign can view it; only its owner and the GM can change it.
 * A character that isn't in a campaign is only seen by its owner.
 */
async function loadForUser(req, { write = false } = {}) {
  const c = await loadCharacter({ query }, idParam(req.params.id));
  if (!c) throw new HttpError(404, 'This character doesn’t exist any more, or it isn’t yours to open');
  const progressFor = (campaign, isGM) =>
    levelUpStatus({ level: c.sheet.level, xp: c.xp, levelsReady: c.levelsReady, campaign, isGM });
  if (c.campaignId === null) {
    if (c.userId !== req.user.id) throw new HttpError(404, 'This character doesn’t exist any more, or it isn’t yours to open');
    // An NPC is only ever seen by the GM who made it.
    return { ...forViewer(c, c.npcOf ? 'gm' : null), canEdit: true, viewerRole: c.npcOf ? 'gm' : null, progress: progressFor(null, Boolean(c.npcOf)) };
  }
  const { rows } = await query(
    `SELECT m.role, c.advancement, c.xp_speed, c.players_level_up FROM campaign_members m
     JOIN campaigns c ON c.id = m.campaign_id WHERE m.campaign_id = $1 AND m.user_id = $2`, [c.campaignId, req.user.id]);
  const role = rows[0]?.role;
  if (!role) throw new HttpError(404, 'This character doesn’t exist any more, or it isn’t yours to open');
  const canEdit = c.userId === req.user.id || role === 'gm';
  if (write && !canEdit) throw new HttpError(403, 'You can only change your own characters');
  return { ...forViewer(c, role), canEdit, viewerRole: role, progress: progressFor(levelingOf(rows[0]), role === 'gm') };
}

// Spells, potions and gear, magic effects and resting (see characterMagic.js).
addMagicRoutes(characters, loadForUser);
// Abilities switched on in play, like rage and smite (see characterActions.js).
addActionRoutes(characters, loadForUser);
// Animal companions, familiars and eidolons (see companions.js).
addCompanionRoutes(characters, loadForUser);
// A vigilante's social and vigilante identities (see characterIdentity.js).
addIdentityRoutes(characters, loadForUser);

// GET /api/characters/:id -> the full sheet
characters.get('/:id', wrap(async (req, res) => {
  res.json({ character: await loadForUser(req) });
}));

// PATCH /api/characters/:id/hp { hpCurrent?, hpTemp? } or { damage } or { heal } or { nonlethal }  ->  { hp, character }
// Damage comes off temporary HP first. HP can drop below 0, which means the character is dying. Healing takes as much
// off nonlethal damage too; nonlethal damage past max HP is lethal (see nonlethal.js).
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
  const nonlethal = req.body.nonlethal === undefined ? 0 : Math.max(0, int(req.body.nonlethal, 'Nonlethal damage'));
  await transaction(async (client) => {
    await client.query(
      'UPDATE characters SET hp_current = $1, hp_temp = $2, updated_at = now() WHERE id = $3',
      [current, temp, c.id]);
    if (req.body.heal !== undefined) await healNonlethal(client, c.id, Math.max(0, int(req.body.heal, 'Healing')));
    if (nonlethal) await hurtNonlethal(client, await loadCharacter(client, c.id), nonlethal);
    // If the character is in a fight, the tracker shows the new HP too.
    await syncCombat(client, c.id);
  });
  const character = await loadForUser(req);
  res.json({ hp: character.sheet.hp, character });
}));

// PATCH /api/characters/:id/purse { purseCp }  ->  { purseCp }: the money the character carries, in copper pieces
characters.patch('/:id/purse', wrap(async (req, res) => {
  const c = await loadForUser(req, { write: true });
  const cp = Number(req.body.purseCp);
  if (!Number.isInteger(cp) || cp < 0 || cp > 1000000000) throw new HttpError(400, 'Money must be a whole number of copper pieces, 0 or more');
  await query('UPDATE characters SET purse_cp = $1, updated_at = now() WHERE id = $2', [cp, c.id]);
  res.json({ purseCp: cp });
}));

// PATCH /api/characters/:id/mythic-power { used }  ->  { mythic: { powerUsed, powerMax } }
// Uses of mythic power spent today, from 0 up to the most the character has. 0 means fully rested.
characters.patch('/:id/mythic-power', wrap(async (req, res) => {
  const c = await loadForUser(req, { write: true });
  const m = c.sheet.mythic;
  if (!m) throw new HttpError(400, `${c.name} isn’t mythic`);
  const used = Number(req.body.used);
  if (!Number.isInteger(used) || used < 0 || used > m.powerMax) throw new HttpError(400, `Uses spent must be from 0 to ${m.powerMax}`);
  await query('UPDATE characters SET mythic_power_used = $1, updated_at = now() WHERE id = $2', [used, c.id]);
  res.json({ mythic: { powerUsed: used, powerMax: m.powerMax } });
}));

// PATCH /api/characters/:id/wear { abilityDamage?, abilityDrain?, negativeLevels?, nonlethal? }  ->  the character
// Ability damage and drain ({ str: 2 }), negative levels and nonlethal damage, set by the player or the GM.
const ABILITY_KEYS = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
const abilityPoints = (raw, what) => {
  if (raw === undefined) return undefined;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new HttpError(400, `${what} must list abilities`);
  const out = {};
  for (const [k, v] of Object.entries(raw)) {
    if (!ABILITY_KEYS.includes(k) || !Number.isInteger(v) || v < 0 || v > 60) throw new HttpError(400, `${what} must be whole numbers from 0 to 60 for each ability`);
    if (v) out[k] = v;
  }
  return out;
};
characters.patch('/:id/wear', wrap(async (req, res) => {
  const c = await loadForUser(req, { write: true });
  const b = req.body || {};
  const damage = abilityPoints(b.abilityDamage, 'Ability damage');
  const drain = abilityPoints(b.abilityDrain, 'Ability drain');
  const levels = b.negativeLevels === undefined ? undefined : Number(b.negativeLevels);
  const nonlethal = b.nonlethal === undefined ? undefined : Number(b.nonlethal);
  if (levels !== undefined && (!Number.isInteger(levels) || levels < 0 || levels > 40)) throw new HttpError(400, 'Negative levels must be from 0 to 40');
  if (nonlethal !== undefined && (!Number.isInteger(nonlethal) || nonlethal < 0 || nonlethal > 10000)) throw new HttpError(400, 'Nonlethal damage must be 0 or more');
  // nonlethal sets the nonlethal damage kept by hand (burn's is counted from the burn), so 0 clears it.
  await transaction(async (client) => {
    await client.query(
      `UPDATE characters SET ability_damage = COALESCE($2, ability_damage), ability_drain = COALESCE($3, ability_drain),
         negative_levels = COALESCE($4, negative_levels), nonlethal = COALESCE($5, nonlethal), updated_at = now() WHERE id = $1`,
      [c.id, damage ?? null, drain ?? null, levels ?? null, nonlethal ?? null]);
    await syncCombat(client, c.id);
  });
  res.json({ character: await loadForUser(req) });
}));

// PATCH /api/characters/:id/daily { key, used }  ->  { daily: [...], character }
// Uses spent today of one ability with daily uses (see dailyUses.js), from 0 up to the most it has. A stored row (an
// internal buffer) keeps the points held, so it saves the room left taken from the most.
characters.patch('/:id/daily', wrap(async (req, res) => {
  const c = await loadForUser(req, { write: true });
  const a = (c.sheet.daily || []).find((x) => x.key === req.body.key);
  if (!a) throw new HttpError(400, `${c.name} has no ability like that to count`);
  const used = Number(req.body.used);
  if (!Number.isInteger(used) || used < 0 || used > a.max) throw new HttpError(400, `Uses spent must be from 0 to ${a.max}`);
  await transaction(async (client) => {
    await client.query('UPDATE characters SET daily_used = jsonb_set(daily_used, ARRAY[$1::text], to_jsonb($2::int)), updated_at = now() WHERE id = $3', [a.key, a.stored ? a.max - used : used, c.id]);
    // Burn is nonlethal damage, which the tracker shows.
    if (a.nonlethalEach) await syncCombat(client, c.id);
  });
  res.json({ daily: c.sheet.daily.map((x) => (x.key === a.key ? { ...x, used } : x)), character: await loadForUser(req) });
}));

// PATCH /api/characters/:id/fixes { key, total, why? }  ->  { character }
// Fixes one number by hand from its Show math popup, when the app works it out wrong: the sheet shows total, with a
// "Fixed by hand" line in its math for the difference. A total that matches the app's own number takes the fix away.
characters.patch('/:id/fixes', wrap(async (req, res) => {
  const c = await loadForUser(req, { write: true });
  const math = typeof req.body?.key === 'string' ? fixableMath(c.sheet, req.body.key) : null;
  if (!math) throw new HttpError(400, 'That number can’t be fixed by hand');
  const { rows } = await query('SELECT fixes FROM characters WHERE id = $1', [c.id]);
  const { fixes, problem } = setFix(rows[0].fixes || {}, math, req.body.total, req.body.why);
  if (problem) throw new HttpError(400, problem);
  await transaction(async (client) => {
    await client.query('UPDATE characters SET fixes = $2, updated_at = now() WHERE id = $1', [c.id, fixes]);
    // The fight tracker shows its AC and hit points.
    await syncCombat(client, c.id);
  });
  res.json({ character: await loadForUser(req) });
}));

// PUT /api/characters/:id/traits { traits: [{ name, note?, bonuses?, classSkills?, bonusFeats? }] }  ->  { character }
// Traits added by hand, by the player or the campaign's GM: a campaign trait, a boon from the story, a house rule.
// No need to unlock the sheet, since a GM gives these in play.
characters.put('/:id/traits', wrap(async (req, res) => {
  const c = await loadForUser(req, { write: true });
  const { traits, problem } = cleanCustomTraits(req.body?.traits);
  if (problem) throw new HttpError(400, problem);
  await transaction(async (client) => {
    await client.query('UPDATE characters SET custom_traits = $2, updated_at = now() WHERE id = $1', [c.id, JSON.stringify(traits)]);
    await syncCombat(client, c.id);
  });
  res.json({ character: await loadForUser(req) });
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
  await transaction(async (client) => {
    await client.query(`UPDATE characters SET ${sets.join(', ')}, updated_at = now() WHERE id = $${params.length}`, params);
    // New scores can change AC and max HP, so a fight the character is in shows them.
    if (scores.length) await syncCombat(client, c.id);
  });
  res.json({ character: await loadForUser(req) });
}));

// PATCH /api/characters/:id/lock { locked } -> lock or unlock the ability scores
characters.patch('/:id/lock', wrap(async (req, res) => {
  const c = await loadForUser(req, { write: true });
  if (typeof req.body.locked !== 'boolean') throw new HttpError(400, 'locked must be true or false');
  await query('UPDATE characters SET stats_locked = $1, updated_at = now() WHERE id = $2', [req.body.locked, c.id]);
  res.json({ statsLocked: req.body.locked });
}));

// GET /api/characters/:id/progress  ->  { progress, version, sheetVersion }: level, XP and whether the Level up button shows.
// Sheets check this every few seconds, so XP the GM hands out shows up straight away.
// sheetVersion changes whenever anything on the sheet does (HP, money, gear, spells, effects), so the sheet reloads by itself.
characters.get('/:id/progress', wrap(async (req, res) => {
  const { rows } = await query(
    `SELECT ch.user_id, ch.campaign_id, ch.xp, ch.levels_ready, m.role, c.advancement, c.xp_speed, c.players_level_up,
            (SELECT coalesce(sum(levels), 0)::int FROM character_classes cc WHERE cc.character_id = ch.id AND cc.track = 1) AS level,
            md5(ch::text
              || coalesce((SELECT string_agg(x::text, '|' ORDER BY x.id) FROM character_items x WHERE x.character_id = ch.id), '')
              || coalesce((SELECT string_agg(x::text, '|' ORDER BY x.id) FROM character_effects x WHERE x.character_id = ch.id), '')
              || coalesce((SELECT string_agg(x::text, '|' ORDER BY x.id) FROM character_spells x WHERE x.character_id = ch.id), '')
              || coalesce((SELECT string_agg(x::text, '|' ORDER BY x.id) FROM character_classes x WHERE x.character_id = ch.id), '')
              || coalesce((SELECT string_agg(x::text, '|' ORDER BY x.id) FROM character_conditions x WHERE x.character_id = ch.id), '')
            ) AS sheet_version
     FROM characters ch
     LEFT JOIN campaigns c ON c.id = ch.campaign_id
     LEFT JOIN campaign_members m ON m.campaign_id = ch.campaign_id AND m.user_id = $2
     WHERE ch.id = $1`, [idParam(req.params.id), req.user.id]);
  const r = rows[0];
  // Same rule as loadForUser: no campaign means only the owner; otherwise any member.
  if (!r || (r.campaign_id === null ? r.user_id !== req.user.id : !r.role)) throw new HttpError(404, 'This character doesn’t exist any more, or it isn’t yours to open');
  const progress = levelUpStatus({
    level: r.level, xp: r.xp, levelsReady: r.levels_ready, campaign: r.campaign_id === null ? null : levelingOf(r), isGM: r.role === 'gm',
  });
  res.json({ progress, version: JSON.stringify(progress) + r.sheet_version, sheetVersion: r.sheet_version });
}));

/** Saves a whole build over a character. Damage already taken carries over, so a new level doesn't heal anyone. */
async function writeBuild(c, name, alignment, sheet, input, { levelUp = false } = {}) {
  const damage = c.sheet.hp.max - c.sheet.hp.current;
  await transaction(async (client) => {
    await client.query(
      `UPDATE characters SET name = $1, race_id = $2, racial_bonus = $3, alignment = $4,
         str = $5, dex = $6, con = $7, int = $8, wis = $9, cha = $10, hp_current = $11, gestalt = $12,
         choices = $13
       WHERE id = $14`,
      [name.trim(), input.raceId, input.racialBonus, alignment || null,
        ...ABILITY_COLUMNS.map((ab) => input.abilities[ab]), sheet.hp.max - damage, input.gestalt, input.choices, c.id],
    );
    // A level the GM handed out is used up once it's taken.
    if (levelUp) await client.query('UPDATE characters SET levels_ready = greatest(levels_ready - 1, 0) WHERE id = $1', [c.id]);
    await saveBuildParts(client, c.id, input);
    // Keep the character's HP and AC in any fight up to date with the new build.
    const { rows } = await client.query(
      `UPDATE combatants SET hp_current = $1, hp_max = $2, armor_class = $3
       WHERE character_id = $4 RETURNING encounter_id`,
      [sheet.hp.max - damage, sheet.hp.max, sheet.ac.total, c.id]);
    for (const { encounter_id: encounterId } of rows) await touchEncounter(client, encounterId);
  });
}

// PUT /api/characters/:id { a whole build }  ->  saves a new build, for retraining or fixing mistakes
// Only while unlocked. In a campaign, players gain levels with the Level up button instead, so the GM's leveling rules hold.
characters.put('/:id', wrap(async (req, res) => {
  const c = await loadForUser(req, { write: true });
  if (c.statsLocked) throw new HttpError(409, 'Unlock the sheet before changing the build');
  const { sheet, input } = await validateBuild({ query }, withSaved(c, req.body));
  if (c.viewerRole === 'player' && sheet.level > c.sheet.level) {
    throw new HttpError(403, 'Use the Level up button on the sheet to gain levels in a campaign');
  }
  await writeBuild(c, req.body.name, req.body.alignment, sheet, c.hpRule ? ownHpPick(input, c.choices?.hpMethod) : input);
  res.json({ character: await loadForUser(req) });
}));

// PATCH /api/characters/:id/skills { skills: { "Climb": 2, ... } }  ->  fixes skill ranks without changing anything else
// The owner or the GM, locked or not. The ranks are checked like a whole build (no more than the level in one skill,
// no more in all than the character has), but only problems the new ranks cause stop it, not ones the build already had.
characters.patch('/:id/skills', wrap(async (req, res) => {
  const c = await loadForUser(req, { write: true });
  const skills = req.body?.skills;
  if (!skills || typeof skills !== 'object' || Array.isArray(skills)) throw new HttpError(400, 'Send the skills as { name: ranks }');
  const build = (ranks) => ({
    name: c.name, alignment: c.alignment, raceId: c.raceId, racialBonus: c.racialBonus, abilities: c.abilities, gestalt: c.gestalt,
    classes: c.classes.map(({ id, levels, track }) => ({ id, levels, track })), feats: c.feats.map(({ id, choice }) => ({ id, choice })),
    items: c.items, choices: c.choices, skills: ranks,
  });
  const before = new Set((await buildProblems({ query }, build(c.skills))).problems);
  const { problems, input } = await buildProblems({ query }, build(skills));
  const fresh = problems.filter((p) => !before.has(p));
  if (fresh.length) throw new HttpError(400, fresh.join(' '));
  await transaction(async (client) => {
    await client.query('DELETE FROM character_skills WHERE character_id = $1', [c.id]);
    await client.query(
      `INSERT INTO character_skills (character_id, skill_name, ranks)
       SELECT $1, s.key, s.value::int FROM json_each_text($2) AS s`,
      [c.id, JSON.stringify(input?.skills ?? Object.fromEntries(Object.entries(skills).filter(([, r]) => r > 0)))]);
  });
  res.json({ character: await loadForUser(req) });
}));

// POST /api/characters/:id/level-up { a whole build, one level higher }  ->  the leveled-up character
// No need to unlock the sheet. The build must be the old one plus one level (see shared/pf1e/advancement.js),
// and the character must be allowed to level up now (the GM's settings, XP, or a level the GM handed out).
characters.post('/:id/level-up', wrap(async (req, res) => {
  const c = await loadForUser(req, { write: true });
  if (!c.progress.canLevelUp) throw new HttpError(403, c.progress.reason);
  const { sheet, input } = await validateBuild({ query }, withSaved(c, req.body));
  const before = {
    classes: c.classes, abilities: c.abilities, feats: c.feats.map(({ id, choice }) => ({ id, choice })),
    skills: c.skills, gestalt: c.gestalt, raceId: c.raceId, choices: c.choices,
  };
  const problems = levelUpProblems(before, input);
  if (problems.length) throw new HttpError(400, problems.join(' '));
  await writeBuild(c, c.name, c.alignment, sheet, c.hpRule ? ownHpPick(input, c.choices?.hpMethod) : input, { levelUp: true });
  res.json({ character: await loadForUser(req) });
}));

// PATCH /api/characters/:id/campaign { campaignId }  ->  moves my character into a campaign I play in, or out with null
characters.patch('/:id/campaign', wrap(async (req, res) => {
  const c = await loadForUser(req, { write: true });
  if (c.userId !== req.user.id) throw new HttpError(403, 'Only the character’s player can move it');
  if (c.npcOf) throw new HttpError(400, 'NPCs stay in their world book');
  const target = req.body.campaignId === null ? null : idParam(req.body.campaignId);
  if (target === c.campaignId) return res.json({ character: c });
  if (target !== null) {
    const { rows } = await query(
      "SELECT 1 FROM campaign_members WHERE campaign_id = $1 AND user_id = $2 AND role = 'player'", [target, req.user.id]);
    if (!rows[0]) throw new HttpError(404, 'Campaign not found');
  }
  await transaction(async (client) => {
    // Leaving a campaign takes the character out of its fights too, passing the turn on if it was theirs.
    await passTurnFrom(client, await combatantsOf(client, [c.id]));
    const { rows } = await client.query(
      'DELETE FROM combatants WHERE character_id = $1 RETURNING encounter_id', [c.id]);
    await client.query('UPDATE characters SET campaign_id = $1, updated_at = now() WHERE id = $2', [target, c.id]);
    for (const { encounter_id: encounterId } of rows) await touchEncounter(client, encounterId);
  });
  res.json({ character: await loadForUser(req) });
}));

// DELETE /api/characters/:id  ->  deletes the character and everything on their sheet
characters.delete('/:id', wrap(async (req, res) => {
  const c = await loadForUser(req, { write: true });
  await transaction(async (client) => {
    // Let anyone watching a fight this character was in see them leave it.
    const { rows } = await client.query('SELECT DISTINCT encounter_id FROM combatants WHERE character_id = $1', [c.id]);
    // If it was their turn, the next one down the order acts.
    await passTurnFrom(client, await combatantsOf(client, [c.id]));
    await client.query('DELETE FROM characters WHERE id = $1', [c.id]);
    for (const { encounter_id: encounterId } of rows) await touchEncounter(client, encounterId);
  });
  res.status(204).end();
}));
