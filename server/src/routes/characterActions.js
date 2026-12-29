// Abilities switched on in play: rage, smite evil, inspire courage, Power Attack and the rest (see actions.js).
// Starting one puts an effect on the sheet and spends its daily use; the End button on the effect stops it.
import { HttpError, wrap, requireText } from '../lib/http.js';
import { query, transaction } from '../db/index.js';
import { loadCharacter } from '../lib/characterSheet.js';
import { syncCombat, changingEffects, finishEffects, healNonlethal } from '../lib/combat.js';
import { parseDice, roll } from '../../../shared/pf1e/dice.js';
import { describeBonuses } from '../../../shared/pf1e/magic.js';
import { formGrants } from '../../../shared/pf1e/forms.js';
import { countOf } from '../../../shared/pf1e/words.js';

const MAX_ALLIES = 12;
// A note as a sentence: capital first letter, no trailing full stop (the message adds one).
// What took burn off a blast: " (gathering power took off 2; the internal buffer took off 1)".
const took = (gathered, buffer) => {
  const parts = [gathered && `gathering power took off ${gathered}`, buffer && 'the internal buffer took off 1'].filter(Boolean);
  return parts.length ? ` (${parts.join('; ')})` : '';
};
const upper = (s) => `${s.charAt(0).toUpperCase()}${s.slice(1).replace(/\.$/, '')}`;

/** Adds the actions route to the /api/characters router. */
export function addActionRoutes(router, loadForUser) {
  // POST /:id/actions { key, choice?, target?, allies?, creature?, gather?, buffer? }  ->  { message, character }
  // choice: one of the action's options (a judgment, a mutagen's score); target: who it's aimed at (smite, challenge);
  // allies: party members who share it (inspire courage); creature: the rules id of the animal or plant a form becomes;
  // gather: how a kineticist gathered power before a blast, which takes burn off it; buffer: true to spend a point of
  // her internal buffer in place of 1 burn.
  router.post('/:id/actions', wrap(async (req, res) => {
    const c = await loadForUser(req, { write: true });
    const a = (c.sheet.actions || []).find((x) => x.key === req.body.key);
    if (!a) throw new HttpError(400, `${c.name} has no ability like that`);
    const blocked = (a.blockedBy || []).find((n) => c.sheet.conditions.includes(n));
    if (blocked) throw new HttpError(400, `${c.name} can’t start ${a.name.toLowerCase()} while ${blocked}`);
    // A rage power works only while raging, and one used once per rage waits for the next rage.
    let parent = null;
    if (a.needs) {
      ({ rows: [parent] } = await query(
        "SELECT id, bonuses, ability FROM character_effects WHERE character_id = $1 AND ability->>'key' = ANY($2) LIMIT 1", [c.id, a.needs]));
      if (!parent) throw new HttpError(400, `${a.name} only works while ${a.needs.includes('bloodrage') ? 'bloodraging' : 'raging'}`);
      if (a.oncePer && (parent.ability.spent || []).includes(a.key)) throw new HttpError(400, `${a.name} was already used this rage`);
    }

    let option = null;
    if (a.options) {
      option = a.options.find((o) => o.value === req.body.choice);
      if (!option) throw new HttpError(400, `Pick which ${a.name.toLowerCase()}`);
    }
    const gathered = a.gather ? a.gather.find((g) => g.value === (req.body.gather || 'none')) : null;
    if (a.gather && !gathered) throw new HttpError(400, 'Pick how power was gathered');
    const fromBuffer = Boolean(a.buffer && req.body.buffer === true);
    if (fromBuffer && a.buffer.left < 1) throw new HttpError(400, `${c.name}’s internal buffer is empty`);
    const store = a.fills && (c.sheet.daily || []).find((d) => d.key === a.fills);
    if (a.fills && (!store || store.used === 0)) throw new HttpError(400, `${c.name}’s internal buffer is already full`);
    // Deeds can cost more than one point, or all of them; regaining one needs a point spent; an infusion costs its burn,
    // less what gathering power and a buffer point took off; some picks have their own cost (inspiration on an attack roll costs 2).
    const burn = a.burnCost ? Math.max(0, (option?.burn || 0) - (gathered?.less || 0)) : 0;
    if (fromBuffer && !burn) throw new HttpError(400, 'There’s no burn for the internal buffer to take off');
    const cost = a.regain ? -1 : option?.cost != null ? option.cost : a.burnCost ? burn - (fromBuffer ? 1 : 0)
      : a.cost === 'all' ? Math.max(1, a.daily?.left || 0) : Number(a.cost) || 1;
    if (a.regain && a.daily && a.daily.left >= a.daily.max) throw new HttpError(400, `${c.name}’s ${a.daily.unit === 'points' ? 'points are' : 'uses are'} already full`);
    if (a.daily && !a.regain && a.daily.left < cost) {
      throw new HttpError(400, a.burnCost ? `${option.label.replace(/\s*\(.*$/, '')} would take ${c.name} past the most burn (${a.daily.left} left)`
        : a.fills && a.cost ? `${c.name} can’t accept any more burn today`
        : cost > 1 ? `${option?.label.replace(/\s*\(.*$/, '') || a.name} takes ${cost} ${a.daily.unit}; ${c.name} has ${a.daily.left}` : `${c.name} has no ${a.daily.unit} of ${a.name.toLowerCase()} left today`);
    }
    const target = a.target ? requireText(req.body.target, 'What it’s aimed at', 60) : null;
    // A form brings the creature's natural attacks, speeds and senses (a wolf, or the elemental of that size).
    let grants = null;
    if (option?.creature || option?.creatureName) {
      const { rows: [row] } = option.creatureName
        ? await query("SELECT name, data FROM rule_entries WHERE kind = 'creature' AND name = $1 AND owner_id IS NULL ORDER BY id LIMIT 1", [option.creatureName])
        : await query("SELECT name, data FROM rule_entries WHERE kind = 'creature' AND id = $1 AND (owner_id IS NULL OR owner_id = $2)",
          [String(req.body.creature || '').slice(0, 200), req.user.id]);
      if (option.creature) {
        if (!row) throw new HttpError(400, `Pick which ${option.creature.type} to become`);
        if (String(row.data?.type || '').toLowerCase() !== option.creature.type || row.data?.size !== option.creature.size) {
          throw new HttpError(400, `${row.name} isn’t a ${option.creature.size} ${option.creature.type}`);
        }
      }
      if (row) grants = formGrants(row.name, row.data, option);
    }
    const shape = grants && option.creature ? grants.creature : option?.label.replace(/\s*\(.*$/, '');
    const name = [a.name, shape, target].filter(Boolean).join(': ').slice(0, 100);
    // Moment of clarity and the calm stance take away the rage's bonuses and penalties (its temporary hit points stay).
    const undo = a.undoRage && parent ? (parent.bonuses || []).filter((x) => !/^(dr|resist:)/.test(x.stat)).map((x) => ({ stat: x.stat, type: 'untyped', value: -x.value })) : [];
    const bonuses = [...(a.bonuses || []), ...(option?.bonuses || []), ...(grants?.bonuses || []), ...undo];
    // What it brings besides bonuses: a form's attacks and senses, a rage's rage powers, a rolling dodge's note.
    const given = grants || option?.grants || a.grants || (a.situational ? { situational: a.situational } : null);
    const note = [option?.note, a.note].filter(Boolean).join('; ').slice(0, 300) || null;

    // Who shares it: party members in the same campaign.
    const allyIds = a.party ? [...new Set((Array.isArray(req.body.allies) ? req.body.allies : []).map(Number))].filter((n) => n !== c.id).slice(0, MAX_ALLIES) : [];
    const allies = [];
    for (const id of allyIds) {
      const ally = Number.isInteger(id) && await loadCharacter({ query }, id);
      if (!ally || c.campaignId === null || ally.campaignId !== c.campaignId) throw new HttpError(404, 'That character isn’t in your party');
      allies.push(ally);
    }

    const group = a.party ? `${c.id}:${a.key}:${Date.now()}` : null;
    const ability = {
      key: a.key, daily: a.daily?.key || null, perRound: Boolean(a.perRound), untilTurn: Boolean(a.untilTurn),
      afterEnd: a.afterEnd || null, tempHp: a.tempHp || 0, dice: [a.dice, option?.dice].filter(Boolean).join(' + ') || null, rounds: 1, ...(group && { group, owner: true }),
      // A shape change's size (wild shape into a Large animal).
      ...(option?.size && { size: option.size }),
      ...(option?.meld && { meld: true }),
      ...(given && { grants: given }),
      ...(a.needs && { needs: a.needs }),
      ...(a.stance && { stance: true }),
      ...(a.sizeStep && { sizeStep: a.sizeStep }),
    };
    const duration = a.untilTurn ? 'until your next turn' : a.rounds ? `${a.rounds} round${a.rounds === 1 ? '' : 's'}` : a.perRound ? 'while you keep it up' : 'until ended';

    let healed = null;
    let rolled = null;
    let tries = [];
    await transaction(async (client) => {
      const { rows: on } = await client.query(
        "SELECT id, name FROM character_effects WHERE character_id = $1 AND ability->>'key' = $2", [c.id, a.key]);
      // A studied target can be several foes at once; everything else is on or off.
      if (on.some((e) => e.name === name) || (on.length && !a.most)) throw new HttpError(400, `${a.name} is already on: end it first`);
      if (a.most && on.length >= a.most) throw new HttpError(400, `${a.name} works on ${a.most} at a time: end one first`);
      // One stance at a time: a new one ends the last.
      if (a.stance) {
        const { rows: stances } = await client.query(
          "SELECT id, ability FROM character_effects WHERE character_id = $1 AND ability->>'stance' = 'true'", [c.id]);
        await changingEffects(client, c.id, () => finishEffects(client, c.id, stances));
      }
      // Something used at once (a powerful blow, renewed vigor) spends its use and leaves no effect behind.
      if (!a.instant) {
        await changingEffects(client, c.id, () => client.query(
          `INSERT INTO character_effects (character_id, name, source, bonuses, note, duration, rounds_left, ability)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [c.id, name, a.from, JSON.stringify(bonuses), note, duration, a.rounds || null, JSON.stringify(ability)]));
      }
      if (a.oncePer && parent) {
        await client.query("UPDATE character_effects SET ability = jsonb_set(ability, '{spent}', COALESCE(ability->'spent', '[]'::jsonb) || to_jsonb($1::text)) WHERE id = $2", [a.key, parent.id]);
      }
      // Derring-do: 1d6, and another each time it comes up 6, up to the Dex modifier. Inspiration: its die, rolled twice
      // with the better kept for tenacious inspiration.
      const die = option && 'roll' in option ? option.roll : a.roll;
      if (die && a.explode) {
        const rolls = [roll(parseDice(die)).total];
        while (rolls.at(-1) === 6 && rolls.length <= a.explode) rolls.push(roll(parseDice(die)).total);
        rolled = rolls;
      } else if (die) {
        tries = Array.from({ length: option?.best || 1 }, () => roll(parseDice(die)).total);
        rolled = [Math.max(...tries)];
      }
      // Healing: dice (renewed vigor), or a set amount (wholeness of body heals the monk level).
      const dice = typeof a.heal === 'string' && parseDice(a.heal);
      if (dice || Number.isInteger(a.heal)) {
        healed = dice ? roll(dice).total : a.heal;
        await client.query('UPDATE characters SET hp_current = least($1, COALESCE(hp_current, $1) + $2) WHERE id = $3', [c.sheet.hp.max, healed, c.id]);
        await healNonlethal(client, c.id, healed);
      }
      // A hunter's second aspect at the same time is paid for by the first.
      if (a.daily && cost !== 0 && !(a.sharedUse && on.length)) {
        await client.query(
          "UPDATE characters SET daily_used = jsonb_set(daily_used, ARRAY[$1::text], to_jsonb(greatest(0, COALESCE((daily_used->>$1)::int, 0) + $3))) WHERE id = $2",
          [a.daily.key, c.id, cost]);
      }
      // The internal buffer holds its points under its own key: one stored, or one spent in place of burn.
      if (a.fills || fromBuffer) {
        await client.query(
          "UPDATE characters SET daily_used = jsonb_set(daily_used, ARRAY[$1::text], to_jsonb(greatest(0, COALESCE((daily_used->>$1)::int, 0) + $3))) WHERE id = $2",
          [a.fills || a.buffer.key, c.id, a.fills ? 1 : -1]);
      }
      // Temporary hit points from different sources don't add up: the bigger amount counts.
      if (a.tempHp) await client.query('UPDATE characters SET hp_temp = greatest(hp_temp, $1) WHERE id = $2', [a.tempHp, c.id]);
      for (const ally of allies) {
        await changingEffects(client, ally.id, async () => {
          await client.query("DELETE FROM character_effects WHERE character_id = $1 AND ability->>'key' = $2", [ally.id, a.key]);
          await client.query(
            `INSERT INTO character_effects (character_id, name, source, bonuses, note, duration, ability)
             VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [ally.id, name, c.name, JSON.stringify(bonuses), note, `while ${c.name} keeps it up`, JSON.stringify({ key: a.key, group, owner: false, ...(given && { grants: given }) })]);
        });
        await syncCombat(client, ally.id);
      }
      await syncCombat(client, c.id);
    });
    const what = [option?.size && `${option.size}`, describeBonuses(bonuses), a.dice && `+${a.dice} damage`, a.tempHp && `${a.tempHp} temporary HP`].filter(Boolean).join(', ');
    const spent = a.daily ? ` (${countOf(Math.min(a.daily.max ?? Infinity, a.daily.left - cost), a.daily.unit)} left${a.regain ? '' : ' today'})` : '';
    const shared = allies.length ? ` ${allies.map((x) => x.name).join(', ')} ${allies.length === 1 ? 'shares' : 'share'} it.` : '';
    const result = healed != null ? ` Heals ${healed} hit points.`
      : rolled ? ` Add ${rolled.reduce((n, x) => n + x, 0)} to the ${option?.rollOn || 'check'}${rolled.length > 1 ? ` (${rolled.join(' + ')})` : ''}${tries.length > 1 ? ` (rolled ${tries.join(' and ')}, keeps the better)` : ''}.`
        : a.fills ? ` Stores 1 point in the internal buffer (${store.max - store.used + 1} of ${store.max}).`
        : a.burnCost ? ` ${cost ? `Accepts ${cost} burn` : 'No burn'}${took(gathered?.less && option?.burn ? Math.min(gathered.less, option.burn) : 0, fromBuffer)}.${fromBuffer ? ` ${a.buffer.left - 1} left in the internal buffer.` : ''}${option?.note ? ` ${option.note}` : ''}`
        : a.instant && (option?.note || a.note) ? ` ${upper(option?.note || a.note)}.` : '';
    res.json({ message: `${c.name}: ${name}${what ? `, ${what}` : ''}${spent}.${result}${shared}`, character: await loadForUser(req) });
  }));
}
