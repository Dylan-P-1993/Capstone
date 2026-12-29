// A vigilante's dual identity (see shared/pf1e/identity.js): switching between identities, and each one's name,
// alignment and look.
import { HttpError, wrap } from '../lib/http.js';
import { transaction } from '../db/index.js';
import { switchIdentity } from '../lib/identity.js';
import { syncCombat } from '../lib/combat.js';
import { closeAlignments, GRACE_SKILLS, IDENTITY_NAMES } from '../../../shared/pf1e/identity.js';
import { ALIGNMENTS } from '../../../shared/pf1e/build.js';

// Free text kept short: a name and a line or two on how the identity looks and acts.
const text = (value, field, max) => {
  if (value == null) return '';
  if (typeof value !== 'string') throw new HttpError(400, `${field} must be text`);
  const t = value.trim();
  if (t.length > max) throw new HttpError(400, `${field} must be ${max} characters or fewer`);
  return t;
};
const andList = (parts) => (parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`);

/** Adds the identity routes to the /api/characters router. */
export function addIdentityRoutes(router, loadForUser) {
  const reply = async (req, res, message) => res.json({ message, character: await loadForUser(req) });
  const identityOf = (c) => {
    if (!c.sheet.identity) throw new HttpError(400, `${c.name} doesn’t have a dual identity`);
    return c.sheet.identity;
  };

  // POST /:id/identity { to: 'social' | 'vigilante' | 'mundane' }  ->  { message, character }
  // Changing takes a minute out of sight (a full-round action with quick change, a move action with immediate
  // change). In a running fight a minute-long change counts down on the sheet and is done when the minute's up.
  router.post('/:id/identity', wrap(async (req, res) => {
    const c = await loadForUser(req, { write: true });
    const id = identityOf(c);
    const to = req.body.to;
    if (!['social', 'vigilante', 'mundane'].includes(to)) throw new HttpError(400, 'Choose the social, vigilante or mundane identity');
    if (to === 'mundane' && !id.mundane) throw new HttpError(400, 'A mundane identity needs the Many Guises social talent');
    if (to === id.now) throw new HttpError(400, `${c.name} is already in the ${to} identity`);
    const message = await transaction(async (client) => {
      const { rows: [changing] } = await client.query(
        "SELECT id FROM character_effects WHERE character_id = $1 AND ability->>'key' = 'identity-change'", [c.id]);
      if (changing) throw new HttpError(409, `${c.name} is already changing identity. End that first to stop it.`);
      const { rows: [fight] } = await client.query(
        `SELECT 1 FROM combatants x JOIN encounters e ON e.id = x.encounter_id
         WHERE x.character_id = $1 AND e.status = 'active' LIMIT 1`, [c.id]);
      const label = IDENTITY_NAMES[to].toLowerCase();
      if (fight && id.change.rounds) {
        await client.query(
          `INSERT INTO character_effects (character_id, name, source, bonuses, note, duration, rounds_left, ability)
           VALUES ($1, $2, 'Dual Identity', '[]', $3, '1 minute', $4, $5)`,
          [c.id, `Changing to ${label} identity`, 'out of sight; done when the minute is up', id.change.rounds,
            JSON.stringify({ key: 'identity-change', identityTo: to })]);
        await syncCombat(client, c.id);
        return `${c.shownName} starts changing to the ${label} identity: done in 1 minute (10 rounds), out of sight.`;
      }
      const before = c.shownName;
      const { off, on } = await switchIdentity(client, c.id, to);
      const after = to === 'social' ? c.name : to === 'vigilante' ? (id.vigilante.name || 'The Vigilante') : 'a stranger';
      const gear = [off.length && `took off ${andList(off)}`, on.length && `put on ${andList(on)}`].filter(Boolean);
      const check = id.change.check ? ' Anyone who knows both identities gets a Disguise check to see through it, unless 1 more round is spent on it.' : '';
      return `${before} became ${after} (${id.change.label})${gear.length ? `, and ${andList(gear)}` : ''}.${check}`;
    });
    await reply(req, res, message);
  }));

  // PATCH /:id/identity { vigilante?: { name?, alignment?, look? }, social?: { look? }, grace?: [skill] }
  // The social identity's name and alignment are the character's own, changed with the build.
  router.patch('/:id/identity', wrap(async (req, res) => {
    const c = await loadForUser(req, { write: true });
    const id = identityOf(c);
    const stored = { ...(c.identity || {}) };
    const v = req.body.vigilante;
    if (v) {
      const next = { ...(stored.vigilante || {}) };
      if (v.name !== undefined) next.name = text(v.name, 'Vigilante name', 80);
      if (v.look !== undefined) next.look = text(v.look, 'How the vigilante looks', 500);
      if (v.alignment !== undefined) {
        if (!ALIGNMENTS.includes(v.alignment)) throw new HttpError(400, 'Unknown alignment');
        if (!closeAlignments(c.alignment, v.alignment)) {
          throw new HttpError(400, `The vigilante identity’s alignment can be at most one step from ${c.alignment} on each axis`);
        }
        next.alignment = v.alignment;
      }
      stored.vigilante = next;
    }
    if (req.body.social?.look !== undefined) stored.social = { ...(stored.social || {}), look: text(req.body.social.look, 'How the social identity looks', 500) };
    if (req.body.grace !== undefined) {
      const grace = Array.isArray(req.body.grace) ? [...new Set(req.body.grace.map(String))] : [];
      if (grace.length > id.graceSlots) throw new HttpError(400, `Social Grace covers ${id.graceSlots} skill${id.graceSlots === 1 ? '' : 's'} at this level`);
      const bad = grace.find((s) => !GRACE_SKILLS.some((g) => s === g || s.startsWith(`${g} (`)));
      if (bad) throw new HttpError(400, `Social Grace can’t be used on ${bad}: pick an Int, Wis or Cha skill other than Perception or Use Magic Device`);
      stored.grace = grace;
    }
    await transaction(async (client) => {
      await client.query('UPDATE characters SET identity = $1, updated_at = now() WHERE id = $2', [JSON.stringify(stored), c.id]);
      await syncCombat(client, c.id);
    });
    await reply(req, res, null);
  }));
}
