import { Router } from 'express';
import { randomInt } from 'node:crypto';
import { query, transaction } from '../db/index.js';
import { HttpError, wrap, idParam, requireText } from '../lib/http.js';
import { requireUser, requireMember, requireGM, requireAccount } from '../middleware/auth.js';
import { loadCharacter } from '../lib/characterSheet.js';
import { parseMonster, healthWord } from '../../../shared/pf1e/monster.js';
import { touchEncounter, tickEffects, addCondition, tickConditions, startTurn, syncCombat, healNonlethal, hurtNonlethal } from '../lib/combat.js';
import { nonlethalCondition, takeNonlethal } from '../../../shared/pf1e/nonlethal.js';
import { describeConditions, monsterAc } from '../../../shared/pf1e/conditions.js';
import { SITUATIONS, checkBonus, concentrationDc, describeCheck, monsterCasting } from '../../../shared/pf1e/concentration.js';

export { touchEncounter };

const d20 = () => randomInt(1, 21);
// Turn order: highest initiative first, and whoever was added first wins a tie. Anyone not rolled yet goes last.
const ORDER = 'ORDER BY c.initiative DESC NULLS LAST, c.id';


/** The condition a combatant's nonlethal damage gives, as a list of none or one, unless it already has it. */
function autoCondition(c) {
  const name = nonlethalCondition(c.hp_current, c.nonlethal || 0);
  return name && !c.conditions.some((k) => k.name === name) ? [{ id: `auto-${name}`, name, why: 'nonlethal damage' }] : [];
}

/** Loads an encounter with its combatants in turn order, each with their conditions. */
async function loadEncounter(db, id) {
  const { rows } = await db.query('SELECT *, updated_at::text AS version FROM encounters WHERE id = $1', [id]);
  if (!rows[0]) return null;
  const combatants = await db.query(
    `SELECT c.*, ch.user_id AS owner_id, u.username AS owner,
            -- A character's conditions are on the character; a monster's are on its place in the fight.
            CASE WHEN c.character_id IS NOT NULL
              THEN coalesce((SELECT json_agg(json_build_object('id', k.id, 'name', k.name, 'roundsRemaining', k.rounds_remaining) ORDER BY k.id)
                             FROM character_conditions k WHERE k.character_id = c.character_id), '[]')
              ELSE coalesce((SELECT json_agg(json_build_object('id', k.id, 'name', k.name, 'roundsRemaining', k.rounds_remaining) ORDER BY k.id)
                             FROM combatant_conditions k WHERE k.combatant_id = c.id), '[]') END AS conditions,
            r.data->'stats'->>'dexterity' AS monster_dex,
            coalesce((SELECT json_agg(json_build_object('id', f.id, 'name', f.name, 'roundsLeft', f.rounds_left) ORDER BY f.id)
                      FROM character_effects f WHERE f.character_id = c.character_id), '[]') AS effects,
            (SELECT greatest(sum(levels) FILTER (WHERE track = 1), coalesce(sum(levels) FILTER (WHERE track = 2), 0))
             FROM character_classes WHERE character_id = c.character_id)::int AS level,
            r.data->'stats'->>'xp' AS monster_xp,
            -- Whether it casts spells, for the concentration button: a spellcasting class, or a stat block with a caster level.
            CASE WHEN c.monster_id IS NOT NULL THEN r.body_html ~ '[(]CL [0-9]'
                 ELSE EXISTS (SELECT 1 FROM character_classes cc JOIN rule_entries k ON k.id = cc.class_id
                              WHERE cc.character_id = c.character_id AND k.data->'progression'->>'spellStat' IS NOT NULL
                                AND cc.class_id NOT LIKE '%/kineticist') END AS caster
     FROM combatants c
     LEFT JOIN rule_entries r ON r.id = c.monster_id
     LEFT JOIN characters ch ON ch.id = c.character_id
     LEFT JOIN users u ON u.id = ch.user_id
     WHERE c.encounter_id = $1 ${ORDER}`, [id]);
  const e = rows[0];
  return {
    id: e.id,
    campaignId: e.campaign_id,
    gmId: e.gm_id,
    name: e.name,
    status: e.status,
    round: e.round,
    currentCombatantId: e.current_combatant_id,
    version: e.version,
    combatants: combatants.rows.map((c) => ({
      id: c.id,
      name: c.name,
      initiative: c.initiative,
      characterId: c.character_id,
      monsterId: c.monster_id,
      ownerId: c.owner_id,
      owner: c.owner,
      hpCurrent: c.hp_current,
      hpMax: c.hp_max,
      armorClass: c.armor_class,
      hpHidden: c.hp_hidden,
      nonlethal: c.nonlethal || 0,
      // Staggered or unconscious from nonlethal damage, which comes and goes with the damage.
      conditions: [...c.conditions, ...autoCondition(c)],
      effects: c.effects,
      level: c.level,
      xp: c.monster_xp ? parseMonster({ stats: { xp: c.monster_xp } }).xp : null,
      caster: Boolean(c.caster),
      // What the conditions do, in words, and a monster's AC with them (a character's sheet already counts them).
      conditionEffects: describeConditions([...c.conditions, ...autoCondition(c)].map((k) => k.name)),
      acWithConditions: c.monster_id && c.armor_class !== null
        ? monsterAc(c.armor_class, [...c.conditions, ...autoCondition(c)].map((k) => k.name), Math.floor(((Number(c.monster_dex) || 10) - 10) / 2)) : null,
    })),
  };
}

/** What players see: hidden monster HP becomes a word like Bloodied, and monster AC is left out. */
function forPlayers(enc) {
  return {
    ...enc,
    combatants: enc.combatants.map((c) => {
      if (c.characterId) return c;
      const hidden = c.hpHidden
        ? { hpCurrent: null, hpMax: null, nonlethal: null, health: healthWord(c.hpCurrent, c.hpMax) }
        : {};
      return { ...c, ...hidden, armorClass: null, acWithConditions: null, xp: null, caster: false };
    }),
  };
}

/** Sends back the encounter, in the GM's or the players' version. */
async function reply(res, id, isGM, status = 200, extra = {}) {
  const enc = await loadEncounter({ query }, id);
  res.status(status).json({ encounter: isGM ? enc : forPlayers(enc), ...extra });
}

/** Loads the encounter in the URL and checks the user is in its campaign. A prepared encounter is only for the GM who made it. */
async function encounterFor(req, { gm = false } = {}) {
  const enc = await loadEncounter({ query }, idParam(req.params.id));
  if (!enc) throw new HttpError(404, 'Encounter not found');
  if (enc.campaignId === null) {
    if (enc.gmId !== req.user.id) throw new HttpError(404, 'Encounter not found');
    return { enc, isGM: true };
  }
  const { rows } = await query(
    'SELECT role FROM campaign_members WHERE campaign_id = $1 AND user_id = $2', [enc.campaignId, req.user.id]);
  if (!rows[0]) throw new HttpError(404, 'Encounter not found');
  if (gm && rows[0].role !== 'gm') throw new HttpError(403, 'Only the GM can do that');
  return { enc, isGM: rows[0].role === 'gm' };
}

/** Loads the combatant in the URL and checks the user is in its campaign. */
async function combatantFor(req) {
  const { rows } = await query(
    `SELECT c.*, e.campaign_id, ch.user_id AS owner_id, ch.hp_temp,
            CASE WHEN e.campaign_id IS NULL THEN (CASE WHEN e.gm_id = $2 THEN 'gm' END) ELSE m.role END AS role
     FROM combatants c
     JOIN encounters e ON e.id = c.encounter_id
     LEFT JOIN characters ch ON ch.id = c.character_id
     LEFT JOIN campaign_members m ON m.campaign_id = e.campaign_id AND m.user_id = $2
     WHERE c.id = $1`, [idParam(req.params.id), req.user.id]);
  const c = rows[0];
  if (!c || !c.role) throw new HttpError(404, 'Combatant not found');
  return { c, isGM: c.role === 'gm', isOwner: c.owner_id === req.user.id };
}

/** Checks a number from the request is a whole number within limits. */
function wholeNumber(value, name, min, max) {
  const n = Number(value);
  if (value === '' || value === null || !Number.isInteger(n) || n < min || n > max) {
    throw new HttpError(400, `${name} must be a whole number from ${min} to ${max}`);
  }
  return n;
}

/** A character's row in a fight, with their HP and AC from their sheet. */
const characterRow = (ch, initiative) => ({
  monster_id: null, character_id: ch.id, name: (ch.shownName || ch.name).slice(0, 100), initiative,
  hp_current: ch.sheet.hp.current, hp_max: ch.sheet.hp.max, armor_class: ch.sheet.ac.total, hp_hidden: false, nonlethal: ch.sheet.hp.nonlethal,
});

/** Adds rows to a fight in one go. */
const insertCombatants = (db, encounterId, rows) =>
  db.query(
    `INSERT INTO combatants (encounter_id, character_id, monster_id, name, initiative, hp_current, hp_max, armor_class, hp_hidden, nonlethal)
     SELECT $1, x.character_id, x.monster_id, x.name, x.initiative, x.hp_current, x.hp_max, x.armor_class, x.hp_hidden, coalesce(x.nonlethal, 0)
     FROM json_to_recordset($2::json) AS x(character_id INT, monster_id TEXT, name TEXT, initiative INT,
       hp_current INT, hp_max INT, armor_class INT, hp_hidden BOOLEAN, nonlethal INT)`,
    [encounterId, JSON.stringify(rows)]);

/** The campaign's characters who aren't in this fight yet, loaded with their sheets. */
async function missingParty(db, campaignId, encounterId) {
  const { rows } = await db.query(
    `SELECT id FROM characters WHERE campaign_id = $1
       AND id NOT IN (SELECT character_id FROM combatants WHERE encounter_id = $2 AND character_id IS NOT NULL)
     ORDER BY id`, [campaignId, encounterId]);
  const party = [];
  for (const { id } of rows) party.push(await loadCharacter(db, id));
  return party.filter(Boolean);
}

/** Puts the whole party into a fight, without initiative until the GM rolls it. */
async function addParty(db, campaignId, encounterId) {
  const party = await missingParty(db, campaignId, encounterId);
  if (party.length) await insertCombatants(db, encounterId, party.map((ch) => characterRow(ch, null)));
  return party.length;
}

// Routes under /api/campaigns/:campaignId/encounters
export const campaignEncounters = Router({ mergeParams: true });
campaignEncounters.use(requireUser, requireMember);

// GET /active?since=<version>  ->  the running fight, for everyone in the campaign
// Answers 304 when nothing has changed since that version, so polling every few seconds stays cheap.
campaignEncounters.get('/active', wrap(async (req, res) => {
  const { rows } = await query(
    "SELECT id, updated_at::text AS version FROM encounters WHERE campaign_id = $1 AND status = 'active'",
    [req.campaignId]);
  const version = rows[0]?.version ?? 'none';
  if (req.query.since && req.query.since === version) return res.status(304).end();
  if (!rows[0]) return res.json({ encounter: null, version });
  const enc = await loadEncounter({ query }, rows[0].id);
  res.json({ encounter: req.role === 'gm' ? enc : forPlayers(enc), version: enc.version });
}));

// GET  ->  the campaign's encounters for the GM, running fight first, then drafts, then ended ones
campaignEncounters.get('/', requireGM, wrap(async (req, res) => {
  const { rows } = await query(
    `SELECT e.id, e.name, e.status, e.round,
            (SELECT count(*)::int FROM combatants c WHERE c.encounter_id = e.id) AS "combatantCount"
     FROM encounters e WHERE e.campaign_id = $1
     ORDER BY (e.status = 'active') DESC, (e.status = 'draft') DESC, e.updated_at DESC`, [req.campaignId]);
  res.json({ encounters: rows });
}));

// POST { name }  ->  creates a draft encounter with the whole party already in it
campaignEncounters.post('/', requireGM, wrap(async (req, res) => {
  const name = requireText(req.body.name, 'Encounter name', 100);
  const id = await transaction(async (client) => {
    const { rows } = await client.query(
      'INSERT INTO encounters (campaign_id, gm_id, name) VALUES ($1, $2, $3) RETURNING id', [req.campaignId, req.user.id, name]);
    await addParty(client, req.campaignId, rows[0].id);
    return rows[0].id;
  });
  await reply(res, id, true, 201);
}));

// Routes under /api/encounters
export const encounters = Router();
encounters.use(requireUser);

// GET  ->  every encounter I've made as a GM: prepared ones first, then ones in my campaigns
encounters.get('/', requireAccount('gm'), wrap(async (req, res) => {
  const { rows } = await query(
    `SELECT e.id, e.name, e.status, e.round, e.campaign_id AS "campaignId", c.name AS "campaignName",
            (SELECT count(*)::int FROM combatants x WHERE x.encounter_id = e.id) AS "combatantCount"
     FROM encounters e LEFT JOIN campaigns c ON c.id = e.campaign_id
     WHERE e.gm_id = $1
     ORDER BY (e.campaign_id IS NULL) DESC, (e.status = 'active') DESC, e.updated_at DESC`, [req.user.id]);
  res.json({ encounters: rows });
}));

// POST { name }  ->  a prepared encounter that isn't in a campaign yet (GM accounts only)
encounters.post('/', requireAccount('gm'), wrap(async (req, res) => {
  const { rows } = await query(
    'INSERT INTO encounters (gm_id, name) VALUES ($1, $2) RETURNING id',
    [req.user.id, requireText(req.body.name, 'Encounter name', 100)]);
  await reply(res, rows[0].id, true, 201);
}));

// GET  ->  the full encounter for the GM page
encounters.get('/:id', wrap(async (req, res) => {
  const { enc } = await encounterFor(req, { gm: true });
  res.json({ encounter: enc });
}));

// PATCH { name?, status?, campaignId? }
// status 'active' starts the fight with the highest initiative, 'ended' ends it, 'draft' resets it to run again.
// campaignId moves a fight that isn't running into one of my campaigns, or back to my prepared fights with null.
encounters.patch('/:id', wrap(async (req, res) => {
  const { enc } = await encounterFor(req, { gm: true });
  const { name, status } = req.body;
  if (status !== undefined && !['draft', 'active', 'ended'].includes(status)) throw new HttpError(400, 'Unknown status');
  let campaignId = enc.campaignId;
  if (req.body.campaignId !== undefined) {
    if (enc.status === 'active') throw new HttpError(400, 'End the fight before moving it');
    campaignId = req.body.campaignId === null ? null : idParam(req.body.campaignId);
    if (campaignId !== null) {
      const { rows } = await query('SELECT 1 FROM campaigns WHERE id = $1 AND gm_id = $2', [campaignId, req.user.id]);
      if (!rows[0]) throw new HttpError(404, 'Campaign not found');
    }
  }
  if (status === 'active' && campaignId === null) throw new HttpError(400, 'Choose a campaign to run this fight in first');
  if (status === 'active' && !enc.combatants.length) throw new HttpError(400, 'Add combatants before starting the fight');

  await transaction(async (client) => {
    if (campaignId !== enc.campaignId) {
      await client.query('UPDATE encounters SET campaign_id = $1 WHERE id = $2', [campaignId, enc.id]);
      // Characters only come along if they're in the new campaign.
      await client.query(
        `DELETE FROM combatants WHERE encounter_id = $1 AND character_id IS NOT NULL
           AND character_id NOT IN (SELECT id FROM characters WHERE campaign_id IS NOT DISTINCT FROM $2)`,
        [enc.id, campaignId]);
      // The new campaign's party joins the fight.
      if (campaignId !== null) await addParty(client, campaignId, enc.id);
    }
    if (name !== undefined) {
      await client.query('UPDATE encounters SET name = $1 WHERE id = $2', [requireText(name, 'Encounter name', 100), enc.id]);
    }
    if (status === 'active') {
      // Everyone needs an initiative, including any party members who just joined by moving the fight.
      const { rows: unrolled } = await client.query(
        'SELECT 1 FROM combatants WHERE encounter_id = $1 AND initiative IS NULL LIMIT 1', [enc.id]);
      if (unrolled[0]) throw new HttpError(400, 'Roll initiative before starting the fight');
      await client.query(
        "UPDATE encounters SET status = 'active', round = 1, current_combatant_id = $1 WHERE id = $2",
        [enc.combatants[0].id, enc.id]);
    } else if (status !== undefined) {
      await client.query('UPDATE encounters SET status = $1, current_combatant_id = NULL WHERE id = $2', [status, enc.id]);
      // Running it again starts with fresh initiative.
      if (status === 'draft') {
        await client.query('UPDATE combatants SET initiative = NULL WHERE encounter_id = $1', [enc.id]);
      }
      // Conditions don't outlast the fight.
      if (status === 'ended') {
        await client.query(
          'DELETE FROM combatant_conditions WHERE combatant_id IN (SELECT id FROM combatants WHERE encounter_id = $1)',
          [enc.id]);
      }
    }
    await touchEncounter(client, enc.id);
  }).catch((err) => {
    if (err.constraint === 'encounters_one_active_per_campaign') {
      throw new HttpError(409, 'Another fight is already running in this campaign. End it first.');
    }
    throw err;
  });
  await reply(res, enc.id, true);
}));

// DELETE  ->  deletes the encounter and everyone in it
encounters.delete('/:id', wrap(async (req, res) => {
  const { enc } = await encounterFor(req, { gm: true });
  await query('DELETE FROM encounters WHERE id = $1', [enc.id]);
  res.status(204).end();
}));

// POST { monsterId, count? } adds monsters, numbered Goblin 1, Goblin 2...
// POST { characterId } adds one character, and { party: true } adds every character not already in.
// Before the fight starts nobody has initiative until Roll initiative; once it's running, newcomers roll as they join.
encounters.post('/:id/combatants', wrap(async (req, res) => {
  const { enc } = await encounterFor(req, { gm: true });
  if (enc.status === 'ended') throw new HttpError(400, 'This fight has ended. Run it again to add more.');
  const given = req.body.initiative;
  const fixedInit = given === undefined || given === null || given === '' ? null : wholeNumber(given, 'Initiative', -50, 99);
  const running = enc.status === 'active';
  // A typed initiative wins; otherwise roll d20 + bonus only if the fight is already running.
  const initFor = (bonus) => fixedInit ?? (running ? d20() + bonus : null);
  const rows = [];

  if (req.body.monsterId) {
    const { rows: found } = await query(
      "SELECT id, name, data FROM rule_entries WHERE id = $1 AND kind = 'creature' AND (owner_id IS NULL OR owner_id = $2)", [String(req.body.monsterId), req.user.id]);
    if (!found[0]) throw new HttpError(404, 'That creature isn’t in the bestiary');
    if (!found[0].data?.hp) throw new HttpError(400, `${found[0].name} has no stat block of its own. Pick a specific one.`);
    const count = req.body.count === undefined ? 1 : wholeNumber(req.body.count, 'Count', 1, 20);
    const m = parseMonster(found[0].data);
    const { rows: same } = await query(
      'SELECT count(*)::int AS n FROM combatants WHERE encounter_id = $1 AND monster_id = $2', [enc.id, found[0].id]);
    const before = same[0].n;
    for (let i = 1; i <= count; i++) {
      // A lone monster keeps its plain name; once there are more than one, they get numbers.
      const number = count > 1 || before > 0 ? ` ${before + i}` : '';
      rows.push({
        monster_id: found[0].id, character_id: null, name: `${found[0].name}${number}`.slice(0, 100),
        initiative: initFor(m.init), hp_current: m.hp, hp_max: m.hp, armor_class: m.ac, hp_hidden: true,
      });
    }
  } else {
    if (enc.campaignId === null) throw new HttpError(400, 'Move this fight into a campaign before adding characters');
    let party;
    if (req.body.party === true) {
      party = await missingParty({ query }, enc.campaignId, enc.id);
      if (!party.length) throw new HttpError(400, 'Everyone in the party is already in this fight');
    } else if (req.body.characterId !== undefined) {
      const ch = await loadCharacter({ query }, idParam(req.body.characterId));
      if (!ch || ch.campaignId !== enc.campaignId) throw new HttpError(404, 'That character isn’t in this campaign');
      if (enc.combatants.some((c) => c.characterId === ch.id)) throw new HttpError(409, `${ch.name} is already in this fight`);
      party = [ch];
    } else {
      throw new HttpError(400, 'Choose a monster or a character to add');
    }
    for (const ch of party) rows.push(characterRow(ch, initFor(ch.sheet.initiative)));
  }

  await transaction(async (client) => {
    await insertCombatants(client, enc.id, rows);
    await touchEncounter(client, enc.id);
  });
  await reply(res, enc.id, true, 201);
}));

// POST  ->  rolls initiative for everyone in the fight at once: d20 + each one's bonus (GM only, before it starts)
encounters.post('/:id/roll-initiative', wrap(async (req, res) => {
  const { enc } = await encounterFor(req, { gm: true });
  if (enc.status !== 'draft') throw new HttpError(400, 'Initiative is rolled before the fight starts');
  if (!enc.combatants.length) throw new HttpError(400, 'Add someone to the fight first');

  const monsterIds = [...new Set(enc.combatants.map((c) => c.monsterId).filter(Boolean))];
  const { rows: monsters } = await query('SELECT id, data FROM rule_entries WHERE id = ANY($1)', [monsterIds]);
  const monsterBonus = new Map(monsters.map((m) => [m.id, parseMonster(m.data).init]));
  const rolls = [];
  for (const c of enc.combatants) {
    let bonus = 0;
    if (c.monsterId) bonus = monsterBonus.get(c.monsterId) ?? 0;
    else if (c.characterId) bonus = (await loadCharacter({ query }, c.characterId))?.sheet.initiative ?? 0;
    rolls.push({ id: c.id, initiative: d20() + bonus });
  }

  await transaction(async (client) => {
    await client.query(
      `UPDATE combatants c SET initiative = x.initiative
       FROM json_to_recordset($1::json) AS x(id INT, initiative INT) WHERE c.id = x.id`, [JSON.stringify(rolls)]);
    await touchEncounter(client, enc.id);
  });
  await reply(res, enc.id, true);
}));

// POST { expectCurrent? }  ->  ends the current turn
// The acting combatant's conditions count down a round, and any that reach 0 are removed.
// After the last combatant a new round starts. The GM can end anyone's turn; a player only their own.
// expectCurrent is who the button showed as acting, so a double tap can't skip someone (409).
encounters.post('/:id/next-turn', wrap(async (req, res) => {
  const { enc, isGM } = await encounterFor(req);
  if (enc.status !== 'active') throw new HttpError(400, 'This fight isn’t running');
  const current = enc.combatants.find((c) => c.id === enc.currentCombatantId);
  if (!isGM && current?.ownerId !== req.user.id) throw new HttpError(403, 'It isn’t your turn');
  if (req.body.expectCurrent !== undefined && Number(req.body.expectCurrent) !== enc.currentCombatantId) {
    throw new HttpError(409, 'The turn already moved on');
  }

  await transaction(async (client) => {
    if (current) {
      // Spells and potions on a character count down at the end of their turn, like conditions.
      if (current.characterId) {
        await tickEffects(client, current.characterId);
        await tickConditions(client, current.characterId);
      }
      await client.query('DELETE FROM combatant_conditions WHERE combatant_id = $1 AND rounds_remaining = 1', [current.id]);
      await client.query(
        'UPDATE combatant_conditions SET rounds_remaining = rounds_remaining - 1 WHERE combatant_id = $1 AND rounds_remaining > 1',
        [current.id]);
    }
    const order = enc.combatants.map((c) => c.id);
    const next = current ? (order.indexOf(current.id) + 1) % order.length : 0;
    const round = current && next === 0 ? enc.round + 1 : enc.round;
    await client.query('UPDATE encounters SET current_combatant_id = $1, round = $2 WHERE id = $3', [order[next], round, enc.id]);
    // A character starting their turn: a charge's penalty ends, and rage spends another round.
    const up = enc.combatants.find((c) => c.id === order[next]);
    if (up?.characterId) await startTurn(client, up.characterId);
    await touchEncounter(client, enc.id);
  });
  await reply(res, enc.id, isGM);
}));

// Routes under /api/combatants/:id
export const combatants = Router();
combatants.use(requireUser);

// PATCH { initiative?, name?, armorClass?, hpHidden?, hpCurrent?, hpMax?, damage?, heal?, nonlethal? }  (GM only)
// A character's HP change is saved to their sheet too, and damage comes off their temporary HP first. nonlethal is
// nonlethal damage taken (past max HP it's lethal), and healing takes as much off it (see nonlethal.js).
combatants.patch('/:id', wrap(async (req, res) => {
  const { c, isGM } = await combatantFor(req);
  if (!isGM) throw new HttpError(403, 'Only the GM can do that');
  const b = req.body;
  const next = {
    initiative: c.initiative, name: c.name, armor_class: c.armor_class, hp_hidden: c.hp_hidden,
    hp_current: c.hp_current, hp_max: c.hp_max, hp_temp: c.hp_temp ?? 0, nonlethal: c.nonlethal || 0,
  };
  const heal = b.heal === undefined ? 0 : wholeNumber(b.heal, 'Healing', 0, 9999);
  const hurt = b.nonlethal === undefined ? 0 : wholeNumber(b.nonlethal, 'Nonlethal damage', 0, 9999);
  if (b.initiative !== undefined) next.initiative = wholeNumber(b.initiative, 'Initiative', -50, 99);
  if (b.name !== undefined) next.name = requireText(b.name, 'Name', 100);
  if (b.armorClass !== undefined) next.armor_class = wholeNumber(b.armorClass, 'AC', 0, 99);
  if (b.hpHidden !== undefined) next.hp_hidden = Boolean(b.hpHidden);
  // A character's max HP comes from their sheet, so only a monster's can be changed here.
  if (b.hpMax !== undefined && !c.character_id) next.hp_max = wholeNumber(b.hpMax, 'Max HP', 1, 9999);
  if (b.hpCurrent !== undefined) next.hp_current = Math.min(next.hp_max, wholeNumber(b.hpCurrent, 'HP', -9999, 9999));
  if (b.damage !== undefined) {
    let damage = wholeNumber(b.damage, 'Damage', 0, 9999);
    if (c.character_id) {
      const fromTemp = Math.min(next.hp_temp, damage);
      next.hp_temp -= fromTemp;
      damage -= fromTemp;
    }
    next.hp_current -= damage;
  }
  if (b.heal !== undefined) next.hp_current = Math.min(next.hp_max, next.hp_current + heal);
  // A monster keeps its nonlethal damage here; a character's is on their sheet (below).
  if (!c.character_id) {
    next.nonlethal = Math.max(0, next.nonlethal - heal);
    const r = takeNonlethal(next.hp_max, next.nonlethal, hurt);
    next.nonlethal += r.nonlethal;
    next.hp_current -= r.lethal;
  }

  await transaction(async (client) => {
    await client.query(
      `UPDATE combatants SET initiative = $1, name = $2, armor_class = $3, hp_hidden = $4, hp_current = $5, hp_max = $6, nonlethal = $8
       WHERE id = $7`,
      [next.initiative, next.name, next.armor_class, next.hp_hidden, next.hp_current, next.hp_max, c.id, next.nonlethal]);
    if (c.character_id) {
      await client.query(
        'UPDATE characters SET hp_current = $1, hp_temp = $2, updated_at = now() WHERE id = $3',
        [next.hp_current, next.hp_temp, c.character_id]);
      // The same character might be waiting in another encounter, so keep that one in step too.
      await client.query(
        "UPDATE combatants SET hp_current = $1 WHERE character_id = $2 AND id <> $3", [next.hp_current, c.character_id, c.id]);
      await healNonlethal(client, c.character_id, heal);
      if (hurt) await hurtNonlethal(client, await loadCharacter(client, c.character_id), hurt);
      if (heal || hurt) await syncCombat(client, c.character_id);
    }
    await touchEncounter(client, c.encounter_id);
  });
  await reply(res, c.encounter_id, true);
}));

// DELETE  ->  removes a combatant, passing the turn on first if it was theirs
combatants.delete('/:id', wrap(async (req, res) => {
  const { c, isGM } = await combatantFor(req);
  if (!isGM) throw new HttpError(403, 'Only the GM can do that');
  await transaction(async (client) => {
    const { rows } = await client.query('SELECT current_combatant_id FROM encounters WHERE id = $1', [c.encounter_id]);
    if (rows[0].current_combatant_id === c.id) {
      // The next one down the order acts, or the top of the order if they were last.
      const { rows: after } = await client.query(
        `SELECT id FROM combatants c WHERE encounter_id = $1 AND id <> $2
           AND (initiative < $3 OR (initiative = $3 AND id > $2)) ${ORDER} LIMIT 1`,
        [c.encounter_id, c.id, c.initiative]);
      const { rows: first } = await client.query(
        `SELECT id FROM combatants c WHERE encounter_id = $1 AND id <> $2 ${ORDER} LIMIT 1`, [c.encounter_id, c.id]);
      await client.query('UPDATE encounters SET current_combatant_id = $1 WHERE id = $2',
        [after[0]?.id ?? first[0]?.id ?? null, c.encounter_id]);
    }
    await client.query('DELETE FROM combatants WHERE id = $1', [c.id]);
    await touchEncounter(client, c.encounter_id);
  });
  await reply(res, c.encounter_id, true);
}));

// POST { name, rounds? }  ->  adds a condition; leave rounds blank for one that lasts until removed
// The GM can add one to anyone, and a player to their own character. Fear and fatigue get worse when piled on.
// Any name works, so a GM can track something of their own; the Core Rulebook ones change the numbers.
combatants.post('/:id/conditions', wrap(async (req, res) => {
  const { c, isGM, isOwner } = await combatantFor(req);
  if (!isGM && !isOwner) throw new HttpError(403, 'You can only change your own conditions');
  const name = requireText(req.body.name, 'Condition', 40).toLowerCase();
  const r = req.body.rounds;
  const rounds = r === undefined || r === null || r === '' ? null : wholeNumber(r, 'Rounds', 1, 1000);
  // A character's conditions go on the character, so they last after the fight.
  const note = await transaction(async (client) => {
    const said = await addCondition(client, c.character_id ? { characterId: c.character_id } : { combatantId: c.id }, name, rounds);
    await touchEncounter(client, c.encounter_id);
    return said;
  });
  await reply(res, c.encounter_id, isGM, 201, { message: note });
}));

/** How a combatant casts: each spellcasting class of a character, or each casting section of a monster's stat block. */
async function castingOf(c) {
  if (c.character_id) {
    const ch = await loadCharacter({ query }, c.character_id);
    const combatCasting = ch.feats.some((f) => f.id.endsWith('/combat-casting'));
    return ch.sheet.spells.map((s) => ({ label: s.className, cl: s.casterLevel, bonus: s.concentration, combatCasting }));
  }
  const { rows } = await query('SELECT body_html, data FROM rule_entries WHERE id = $1', [c.monster_id]);
  return rows[0] ? monsterCasting(rows[0].body_html, rows[0].data?.stats) : [];
}

/** Only the GM, or the character's own player, rolls a combatant's concentration. */
async function casterFor(req) {
  const { c, isGM, isOwner } = await combatantFor(req);
  if (!isGM && !isOwner) throw new HttpError(403, 'You can only roll for your own character');
  return c;
}

// GET  ->  { casting: [{ label, cl, bonus, combatCasting }] }: what the concentration button rolls with
combatants.get('/:id/concentration', wrap(async (req, res) => {
  res.json({ casting: await castingOf(await casterFor(req)) });
}));

// POST { casting?, situation, spellLevel, number? }  ->  rolls a concentration check
// casting picks which class or stat block section (0 for the first). number is the damage, the grappler's CMB or a DC,
// for the situations that need one. Everyone's roll happens here, so nobody can fudge it.
combatants.post('/:id/concentration', wrap(async (req, res) => {
  const c = await casterFor(req);
  const casting = (await castingOf(c))[Number(req.body.casting ?? 0)];
  if (!casting) throw new HttpError(400, `${c.name} doesn’t cast spells`);
  const { situation, spellLevel, number } = req.body;
  const dc = concentrationDc(situation, spellLevel, number);
  if (dc === null) {
    const needs = SITUATIONS[situation]?.needs;
    throw new HttpError(400, needs ? `Fill in the spell level (0 to 9) and ${needs.toLowerCase()}` : 'Pick what’s happening and a spell level from 0 to 9');
  }
  const roll = randomInt(1, 21);
  const bonus = checkBonus(casting, situation);
  const success = roll + bonus >= dc;
  const message = `${c.name} (${casting.label}), ${SITUATIONS[situation].label.toLowerCase()}: ${describeCheck({ roll, bonus, dc })}`;
  res.json({ roll, bonus, dc, total: roll + bonus, success, message });
}));

// Routes under /api/conditions/:id
export const conditions = Router();
conditions.use(requireUser);

// DELETE  ->  removes a monster's condition (the GM). Characters' conditions are removed through /api/characters.
conditions.delete('/:id', wrap(async (req, res) => {
  const { rows } = await query(
    `SELECT k.id, c.encounter_id, ch.user_id AS owner_id,
            CASE WHEN e.campaign_id IS NULL THEN (CASE WHEN e.gm_id = $2 THEN 'gm' END) ELSE m.role END AS role
     FROM combatant_conditions k
     JOIN combatants c ON c.id = k.combatant_id
     JOIN encounters e ON e.id = c.encounter_id
     LEFT JOIN characters ch ON ch.id = c.character_id
     LEFT JOIN campaign_members m ON m.campaign_id = e.campaign_id AND m.user_id = $2
     WHERE k.id = $1`, [idParam(req.params.id), req.user.id]);
  const k = rows[0];
  if (!k || !k.role) throw new HttpError(404, 'Condition not found');
  if (k.role !== 'gm' && k.owner_id !== req.user.id) throw new HttpError(403, 'You can only change your own conditions');
  await transaction(async (client) => {
    await client.query('DELETE FROM combatant_conditions WHERE id = $1', [k.id]);
    await touchEncounter(client, k.encounter_id);
  });
  await reply(res, k.encounter_id, k.role === 'gm');
}));
