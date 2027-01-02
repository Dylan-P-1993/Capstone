// Spells, potions and other usable gear, magic effects, and resting, for a character sheet.
// Every roll happens here on the server, so everyone at the table sees the same result.
import { HttpError, wrap, idParam, requireText } from '../lib/http.js';
import { query, transaction } from '../db/index.js';
import { loadCharacter, itemFromRow } from '../lib/characterSheet.js';
import { giveItem, itemFromRequest, MAX_ITEMS } from '../lib/giveItem.js';
import { usableOf } from '../../../shared/pf1e/homebrew.js';
import { displaced, freeSpot, spotsFor } from '../../../shared/pf1e/slots.js';
import { isMaterialFor } from '../../../shared/pf1e/materials.js';
import { cleanSpecial } from '../../../shared/pf1e/specialAbilities.js';
import { syncCombat, changingEffects, addCondition, finishEffects, healNonlethal } from '../lib/combat.js';
import { runOut } from '../../../shared/pf1e/time.js';
import { finishIdentityChanges } from '../lib/identity.js';
import { effectOfSpell, resolveEffect, describeBonuses, roundsIn } from '../../../shared/pf1e/magic.js';
import { USABLE_ITEMS } from '../../../shared/pf1e/items.js';
import { parseDice, roll } from '../../../shared/pf1e/dice.js';
import { saveAgainst, spellIndex } from '../lib/spiritMagic.js';
import { borrowLevel } from '../lib/spellGrants.js';
import { prepareProblem } from '../../../shared/pf1e/bonusSpells.js';
import { restCompanions } from './companions.js';

const ORDINALS = ['cantrip', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th'];
const levelName = (n) => (n === 0 ? 'cantrips' : `${ORDINALS[n]}-level spells`);
const MAX_SPELLS = 300;

/**
 * Applies a spell's effect to a character: rolls and heals, gives temporary HP, or puts on a lasting effect.
 * Returns what happened, in words.
 */
async function applyEffect(client, target, effect, cl, name, source) {
  const r = resolveEffect(effect, cl);
  const parts = [];
  const hp = target.sheet.hp;
  if (r.heal) {
    const healed = Math.max(0, Math.min(r.heal.amount, hp.max - hp.current));
    await client.query('UPDATE characters SET hp_current = $1 WHERE id = $2', [hp.current + healed, target.id]);
    // The same amount comes off nonlethal damage (but not burn's).
    const eased = Math.min(r.heal.amount, hp.nonlethal - (hp.fromBurn || 0));
    await healNonlethal(client, target.id, r.heal.amount);
    parts.push(healed < r.heal.amount
      ? `rolled ${r.heal.amount} (${r.heal.text}) and healed ${healed} HP, up to full`
      : `healed ${healed} HP (${r.heal.text})`);
    if (eased > 0) parts.push(`healed ${eased} nonlethal damage`);
  }
  if (r.temp) {
    // Temporary HP from different spells don't add up: the bigger amount counts.
    await client.query('UPDATE characters SET hp_temp = greatest(hp_temp, $1) WHERE id = $2', [r.temp.amount, target.id]);
    parts.push(`${r.temp.amount} temporary HP (${r.temp.text})`);
  }
  if (r.lasting) {
    const { bonuses, note, duration, sizeStep } = r.lasting;
    await changingEffects(client, target.id, async () => {
      // Casting it again starts it over instead of adding a second copy.
      await client.query('DELETE FROM character_effects WHERE character_id = $1 AND name = $2', [target.id, name]);
      await client.query(
        `INSERT INTO character_effects (character_id, name, source, bonuses, note, duration, rounds_left, ability)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        // Each bonus keeps the caster level it was cast at, to show in its math.
        [target.id, name, source, JSON.stringify(bonuses.map((b) => ({ ...b, cl }))), note, duration, roundsIn(duration), sizeStep ? JSON.stringify({ sizeStep }) : null]);
    });
    const what = [describeBonuses(bonuses), note].filter(Boolean).join('; ');
    if (what) parts.push(`${what}${duration ? ` for ${duration}` : ''}`);
  }
  await syncCombat(client, target.id);
  return parts.join(', and ');
}

/** A class's pick from another list, as the sheet shows it and with the rule that says which spells fit. */
function borrowRule(c, cls, key) {
  const pick = cls.borrow.find((b) => b.key === key);
  const rule = pick && c.spellRules()[cls.classId]?.borrow.find((b) => b.key === key);
  if (!rule) throw new HttpError(400, 'This character can’t add spells that way');
  return { pick, rule };
}

/** The character a spell or potion goes on: yourself, or someone in your party. */
async function targetFor(req, caster, effect, name) {
  if (req.body.targetId == null || Number(req.body.targetId) === caster.id) return caster;
  if (effect?.self) throw new HttpError(400, `${name} only works on yourself`);
  const target = await loadCharacter({ query }, idParam(req.body.targetId));
  if (!target || caster.campaignId === null || target.campaignId !== caster.campaignId) {
    throw new HttpError(404, 'That character isn’t in your party');
  }
  return target;
}

/**
 * One spell on a character, with the class that casts it and that class's spell level, or 404. ref is its row's number, or
 * the level and library id of a given spell (a domain's) that has no row yet; classId tells two classes' apart.
 */
function findSpell(c, ref, classId) {
  const rowId = /^\d~/.test(ref) ? String(ref) : idParam(ref);
  for (const cls of c.sheet.spells.filter((k) => !classId || k.classId === classId)) {
    for (const lvl of cls.levels) {
      const spell = lvl.spells.find((s) => s.id === rowId);
      if (spell) return { cls, lvl, spell };
    }
  }
  throw new HttpError(404, 'That spell isn’t on this sheet');
}

/** The row that counts a spell's prepared and cast copies, made now for a given spell that has none. */
async function rowOf(client, c, cls, spell) {
  if (typeof spell.id === 'number') return spell.id;
  const { rows } = await client.query(
    `INSERT INTO character_spells (character_id, class_id, spell_id, level, source) VALUES ($1, $2, $3, $4, 'granted')
     ON CONFLICT ON CONSTRAINT character_spells_one_each DO UPDATE SET level = EXCLUDED.level RETURNING id`,
    [c.id, cls.classId, spell.spellId, spell.level]);
  return rows[0].id;
}

/** A casting class of the character's, or a 400. */
function casterClass(c, classId) {
  const cls = c.sheet.spells.find((s) => s.classId === classId);
  if (!cls) throw new HttpError(400, `${c.name} doesn’t cast spells with that class`);
  if (cls.noTable) throw new HttpError(400, `The sheet can’t track ${cls.className} spells yet`);
  return cls;
}

const wholeIn = (v, lo, hi, message) => {
  const n = Number(v);
  if (!Number.isInteger(n) || n < lo || n > hi) throw new HttpError(400, message);
  return n;
};

/** Adds the spell, potion, inventory and rest routes to the /api/characters router. */
export function addMagicRoutes(router, loadForUser) {
  const reply = async (req, res, message) => res.json({ message, character: await loadForUser(req) });
  // Gear changes can change AC and max HP, so any fight the character is in shows the new numbers.
  const gearReply = async (req, res, c, message) => {
    await syncCombat({ query }, c.id);
    await reply(req, res, message);
  };

  // GET /:id/spell-choices?classId=&level=&q=  ->  spells on that class's list at that level, for adding to the sheet
  router.get('/:id/spell-choices', wrap(async (req, res) => {
    const c = await loadForUser(req);
    const cls = casterClass(c, String(req.query.classId || ''));
    const level = wholeIn(req.query.level, 0, 9, 'Choose a spell level');
    const q = String(req.query.q || '').trim().toLowerCase().slice(0, 60);
    const have = new Set(cls.levels.flatMap((l) => l.spells.map((sp) => sp.spellId)));
    const { byId } = await spellIndex({ query });
    const view = ({ id, name, summary }, from) => ({ id, name, summary, added: have.has(id), ...(from && { from }) });
    // ?borrow=key: spells for a pick from another class's list, like Arcane Enlightenment.
    if (req.query.borrow) {
      const { rule } = borrowRule(c, cls, String(req.query.borrow));
      const found = [...byId.values()].filter((s) => (!q || s.name.toLowerCase().includes(q)) && borrowLevel(rule, s) === level && !(s.levels[cls.list] === level && rule.key !== 'any'));
      res.json({ spells: found.sort((a, b) => a.name.localeCompare(b.name)).slice(0, 500).map((s) => view(s)) });
      return;
    }
    const { rows } = await query(
      `SELECT id, name, summary FROM rule_entries
       WHERE kind = 'spell' AND data->'levels' @> $1::jsonb AND ($2 = '' OR lower(name) LIKE '%' || $2 || '%')
       ORDER BY name LIMIT 500`,
      [JSON.stringify([{ list: cls.list, level }]), q.replace(/[\\%_]/g, '\\$&')]);
    // Spells an archetype, school or oath adds to the class's list.
    const extra = cls.extra.filter((s) => s.level === level && byId.has(s.spellId) && (!q || byId.get(s.spellId).name.toLowerCase().includes(q)));
    const found = [...rows.map((r) => view(r)), ...extra.filter((s, i) => extra.findIndex((x) => x.spellId === s.spellId) === i && !rows.some((r) => r.id === s.spellId)).map((s) => view(byId.get(s.spellId), s.from))];
    res.json({ spells: found.sort((a, b) => a.name.localeCompare(b.name)) });
  }));

  // POST /:id/spells { classId, spellId, borrow?, level? }  ->  adds a spell to the class's spells known or spellbook.
  // borrow names a pick from another class's list; level says which, for a spell on the list at more than one.
  router.post('/:id/spells', wrap(async (req, res) => {
    const c = await loadForUser(req, { write: true });
    const cls = casterClass(c, String(req.body.classId || ''));
    const { rows } = await query(
      `SELECT r.name, min((l->>'level')::int) AS level FROM rule_entries r, jsonb_array_elements(r.data->'levels') l
       WHERE r.id = $1 AND r.kind = 'spell' AND l->>'list' = $2 GROUP BY r.name`,
      [String(req.body.spellId || ''), cls.list]);
    const spell = (await spellIndex({ query })).byId.get(String(req.body.spellId || ''));
    let level = rows[0]?.level;
    let source = null;
    if (req.body.borrow) {
      const { rule, pick } = borrowRule(c, cls, String(req.body.borrow));
      // Any list: the level asked for, when one of the spell's lists has it there.
      const asked = Number(req.body.level);
      level = rule.key === 'any' && spell && Object.values(spell.levels).includes(asked) ? asked : spell && borrowLevel(rule, spell);
      if (level == null) throw new HttpError(400, `${pick.label} can’t add that spell`);
      if (level > pick.top) throw new HttpError(400, `${pick.label} can’t add ${levelName(level)} yet`);
      if (pick.count !== null && pick.used >= pick.count) throw new HttpError(409, `${pick.label} gives ${pick.count} spell${pick.count === 1 ? '' : 's'}. Remove one to change it.`);
      source = `borrow:${rule.key}`;
    } else if (spell) {
      const added = cls.extra.filter((s) => s.spellId === spell.id);
      level = added.find((s) => s.level === Number(req.body.level))?.level ?? level ?? added[0]?.level;
    }
    if (!spell || level == null) throw new HttpError(400, `That spell isn’t on the ${cls.className.toLowerCase()} spell list`);
    const { name } = spell;
    if (!cls.levels.some((l) => l.level === level)) throw new HttpError(400, `${c.name} can’t cast ${levelName(level)} yet`);
    const count = c.sheet.spells.reduce((s, k) => s + k.levels.reduce((t, l) => t + l.spells.length, 0), 0);
    if (count >= MAX_SPELLS) throw new HttpError(400, `That’s the most spells one sheet can hold (${MAX_SPELLS})`);
    await query(
      `INSERT INTO character_spells (character_id, class_id, spell_id, level, source) VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT ON CONSTRAINT character_spells_one_each DO UPDATE SET source = EXCLUDED.source WHERE character_spells.source = 'granted'`,
      [c.id, cls.classId, req.body.spellId, level, source]);
    await reply(req, res, `Added ${name}.`);
  }));

  // DELETE /:id/spells/:spellId  ->  takes a spell off the sheet
  router.delete('/:id/spells/:spellId', wrap(async (req, res) => {
    const c = await loadForUser(req, { write: true });
    const { spell } = findSpell(c, req.params.spellId);
    if (spell.given) throw new HttpError(409, `${spell.name} comes from ${spell.granted}, so it stays on the sheet`);
    await query('DELETE FROM character_spells WHERE id = $1', [spell.id]);
    await reply(req, res, `Removed ${spell.name}.`);
  }));

  // PATCH /:id/spells/:spellId { prepared?, cast? }  ->  prepares copies of a spell, or takes back a cast by mistake
  router.patch('/:id/spells/:spellId', wrap(async (req, res) => {
    const c = await loadForUser(req, { write: true });
    const { cls, lvl, spell } = findSpell(c, req.params.spellId, req.body.classId);
    if (cls.spontaneous) throw new HttpError(400, `${cls.className}s don’t prepare spells`);
    let { prepared, cast } = spell;
    if (req.body.prepared !== undefined) {
      prepared = wholeIn(req.body.prepared, 0, 20, 'Prepare from 0 to 20 copies');
      // Taking copies off is always fine, even when the sheet has more than it can hold.
      if (prepared > spell.prepared) {
        if (spell.banned) throw new HttpError(409, spell.banned);
        const why = prepareProblem(lvl, lvl.spells.map((s) => (s === spell ? { ...s, prepared } : s)), cls.slotWord);
        if (why) throw new HttpError(409, `${c.name} can’t prepare that: ${why}`);
      }
    }
    if (req.body.cast !== undefined) cast = wholeIn(req.body.cast, 0, 20, 'Cast must be from 0 to 20');
    cast = Math.min(cast, prepared);
    await query('UPDATE character_spells SET prepared = $1, times_cast = $2 WHERE id = $3', [prepared, cast, await rowOf({ query }, c, cls, spell)]);
    await reply(req, res, null);
  }));

  // PATCH /:id/spell-slots { classId, level, used }  ->  a spontaneous caster's slots used today, to fix a mistake
  router.patch('/:id/spell-slots', wrap(async (req, res) => {
    const c = await loadForUser(req, { write: true });
    const cls = casterClass(c, String(req.body.classId || ''));
    if (!cls.spontaneous) throw new HttpError(400, `${cls.className}s use prepared spells, not slots`);
    const lvl = cls.levels.find((l) => l.level === Number(req.body.level));
    if (!lvl) throw new HttpError(400, 'No slots at that level');
    const used = wholeIn(req.body.used, 0, lvl.slots, `Slots used must be from 0 to ${lvl.slots}`);
    const all = await slotsUsed(c.id);
    all[cls.classId] = { ...all[cls.classId], [lvl.level]: used };
    await query('UPDATE characters SET spell_slots_used = $1 WHERE id = $2', [JSON.stringify(all), c.id]);
    await reply(req, res, null);
  }));

  // POST /:id/spirit-magic { classId, level, spellId, targetId? }  ->  a shaman casts a spell her spirits grant, using that
  // spell level's spirit magic for the day. The daily use box of the same name counts it, so it can be put back there.
  router.post('/:id/spirit-magic', wrap(async (req, res) => {
    const c = await loadForUser(req, { write: true });
    const cls = casterClass(c, String(req.body.classId || ''));
    const lvl = cls.levels.find((l) => l.level === Number(req.body.level));
    const spell = lvl?.spirit?.spells.find((s) => s.spellId === req.body.spellId);
    if (!spell) throw new HttpError(404, 'None of this character’s spirits grant that spell');
    if (!lvl.castable) throw new HttpError(409, `${c.name}’s ${cls.ability.toUpperCase()} is too low to cast ${levelName(lvl.level)}`);
    if (lvl.spirit.left <= 0) throw new HttpError(409, `${c.name}’s ${ORDINALS[lvl.level]}-level spirit magic is used up. Rest to get it back.`);
    const effect = effectOfSpell(spell.spellId);
    const target = await targetFor(req, c, effect, spell.name);
    const message = await transaction(async (client) => {
      await client.query(
        'UPDATE characters SET daily_used = jsonb_set(daily_used, ARRAY[$1::text], to_jsonb($2::int)), updated_at = now() WHERE id = $3',
        [lvl.spirit.key, lvl.spirit.max - lvl.spirit.left + 1, c.id]);
      return finishCast(client, c, target, cls, lvl, spell, effect);
    });
    await reply(req, res, message);
  }));

  // POST /:id/spells/:spellId/cast { targetId? }  ->  uses a slot or a prepared copy, and applies what the spell does
  router.post('/:id/spells/:spellId/cast', wrap(async (req, res) => {
    const c = await loadForUser(req, { write: true });
    const { cls, lvl, spell } = findSpell(c, req.params.spellId, req.body.classId);
    if (spell.cant) throw new HttpError(409, `${spell.name}: ${spell.cant.toLowerCase()}`);
    if (!lvl.castable) throw new HttpError(409, `${c.name}’s ${cls.ability.toUpperCase()} is too low to cast ${levelName(lvl.level)}`);
    const effect = effectOfSpell(spell.spellId);
    const target = await targetFor(req, c, effect, spell.name);
    const { rows: [info] } = await query("SELECT data->>'save' AS save FROM rule_entries WHERE id = $1", [spell.spellId]);

    const message = await transaction(async (client) => {
      if (cls.spontaneous && lvl.level > 0) {
        if (lvl.left <= 0) throw new HttpError(409, `No ${levelName(lvl.level)} left today. Rest to get them back.`);
        const all = await slotsUsed(c.id, client);
        all[cls.classId] = { ...all[cls.classId], [lvl.level]: lvl.used + 1 };
        await client.query('UPDATE characters SET spell_slots_used = $1 WHERE id = $2', [JSON.stringify(all), c.id]);
      } else if (!cls.spontaneous) {
        if (spell.prepared === 0) throw new HttpError(409, `Prepare ${spell.name} first`);
        // Cantrips and orisons can be cast again and again once prepared.
        if (lvl.level > 0) {
          if (spell.cast >= spell.prepared) throw new HttpError(409, `Every prepared copy of ${spell.name} is used up. Rest to prepare again.`);
          await client.query('UPDATE character_spells SET times_cast = times_cast + 1 WHERE id = $1', [spell.id]);
        }
      }
      return finishCast(client, c, target, cls, lvl, { ...spell, save: saveAgainst(info?.save) }, effect);
    });
    await reply(req, res, message);
  }));

  // POST /:id/spells/:spellId/swap { spellId, targetId? }  ->  loses a prepared spell to cast a cure, inflict or summon
  // spell (or what an archetype allows) of the same level or lower instead
  router.post('/:id/spells/:spellId/swap', wrap(async (req, res) => {
    const c = await loadForUser(req, { write: true });
    const { cls, lvl, spell } = findSpell(c, req.params.spellId, req.body.classId);
    const swap = cls.swaps.find((s) => s.spellId === req.body.spellId);
    if (!swap) throw new HttpError(400, `${c.name} can’t swap a prepared spell for that`);
    if (swap.level > lvl.level) throw new HttpError(409, `${swap.name} needs a prepared spell of level ${swap.level} or higher`);
    if (spell.slot === 'domain') throw new HttpError(409, 'A domain spell can’t be swapped');
    const at = cls.levels.find((l) => l.level === swap.level);
    if (!at?.castable) throw new HttpError(409, `${c.name} can’t cast ${levelName(swap.level)}`);
    if (spell.cast >= spell.prepared) throw new HttpError(409, `No prepared copy of ${spell.name} is left to swap`);
    const effect = effectOfSpell(swap.spellId);
    const target = await targetFor(req, c, effect, swap.name);
    const message = await transaction(async (client) => {
      await client.query('UPDATE character_spells SET times_cast = times_cast + 1 WHERE id = $1', [spell.id]);
      return `Lost ${spell.name}. ${await finishCast(client, c, target, cls, at, swap, effect)}`;
    });
    await reply(req, res, message);
  }));

  // POST /:id/items { useId, quantity? } or { name, quantity? }  ->  adds a usable item, or any other gear
  router.post('/:id/items', wrap(async (req, res) => {
    const c = await loadForUser(req, { write: true });
    const quantity = req.body.quantity == null ? 1 : wholeIn(req.body.quantity, 1, 999, 'Add from 1 to 999 at a time');
    const known = req.body.useId != null ? USABLE_ITEMS[req.body.useId] : null;
    if (req.body.useId != null && !known) throw new HttpError(400, 'Unknown item');
    const name = known ? known.name : requireText(req.body.name, 'Item name', 100);
    // More of something already carried just adds to the pile. Wands and kits each keep their own charges.
    const same = !known?.charges && c.items.find((i) => i.category === 'gear' && i.name === name && (i.useId ?? null) === (req.body.useId ?? null));
    if (same) {
      await query('UPDATE character_items SET quantity = least(quantity + $1, 9999) WHERE id = $2', [quantity, same.id]);
    } else {
      if (c.items.length >= MAX_ITEMS) throw new HttpError(400, `That’s the most gear one sheet can hold (${MAX_ITEMS} items)`);
      await query(
        `INSERT INTO character_items (character_id, name, category, quantity, charges, use_id)
         VALUES ($1, $2, 'gear', $3, $4, $5)`,
        [c.id, name, known?.charges ? 1 : quantity, known?.charges ?? null, req.body.useId ?? null]);
    }
    await reply(req, res, `Added ${quantity > 1 && !known?.charges ? `${quantity} × ` : ''}${name}.`);
  }));

  /** One piece of gear (not a weapon, armor or shield) on the character, or 404. */
  const gearOf = (c, itemId) => {
    const item = c.items.find((i) => i.id === itemId);
    if (!item) throw new HttpError(404, 'That item isn’t on this sheet');
    if (item.category !== 'gear') throw new HttpError(400, 'Weapons, armor and shields are counted one at a time');
    return item;
  };

  /** Any item on the character, identified or not, straight from the database, or 404. */
  const anyItemOf = async (c, itemId) => {
    const { rows } = await query('SELECT * FROM character_items WHERE id = $1 AND character_id = $2', [itemId, c.id]);
    if (!rows[0]) throw new HttpError(404, 'That item isn’t on this sheet');
    return { ...itemFromRow(rows[0]), identified: rows[0].identified };
  };
  /** Only the campaign's GM can hand out loot and identify things. */
  const gmOnly = (c) => {
    if (c.viewerRole !== 'gm') throw new HttpError(403, 'Only the GM can do that');
  };

  // POST /:id/loot { homebrewId | useId | equipmentKey | magicKey | entryId | item, quantity?, identified? }  ->  adds an item
  // The GM can give anything, including the campaign's homebrew items, and can hand one over as a mystery (identified: false):
  // the player only sees its unknown name until the GM identifies it. The character's owner can add anything else.
  router.post('/:id/loot', wrap(async (req, res) => {
    const c = await loadForUser(req, { write: true });
    const gm = c.viewerRole === 'gm';
    if (!gm && req.body.homebrewId != null) throw new HttpError(403, 'Only the GM can give items from the campaign’s library');
    if (!gm && req.body.identified === false) throw new HttpError(403, 'Only the GM can give unidentified items');
    const quantity = req.body.quantity == null ? 1 : wholeIn(req.body.quantity, 1, 999, 'Add from 1 to 999 at a time');
    const item = await itemFromRequest({ query }, c.campaignId ?? c.npcOf, req.body);
    const identified = req.body.identified !== false;
    await giveItem({ query }, c.id, item, { quantity, identified });
    const shown = identified ? item.name : `${item.name} (unidentified, shown as “${item.unknownName || 'Unidentified item'}”)`;
    const count = quantity > 1 ? `${quantity} × ` : '';
    await gearReply(req, res, c, gm ? `Gave ${c.name} ${count}${shown}.` : `Added ${count}${item.name}.`);
  }));

  // POST /:id/items/:itemId/identify  ->  the GM reveals what a mystery item really is
  router.post('/:id/items/:itemId/identify', wrap(async (req, res) => {
    const c = await loadForUser(req, { write: true });
    gmOnly(c);
    const item = await anyItemOf(c, idParam(req.params.itemId));
    if (item.identified) throw new HttpError(409, `${item.name} is already identified`);
    await query('UPDATE character_items SET identified = true, equipped = $2 WHERE id = $1', [item.id, item.category === 'gear' || item.category === 'weapon']);
    await gearReply(req, res, c, `Identified: it’s ${item.name}.`);
  }));

  // POST /:id/items/:itemId/equip { equipped, at? }  ->  puts an item on at a place on the body, or takes it off
  // at is a spot from slots.js, like "ring2" or "main-hand"; left out, the item goes in the first free spot it fits.
  // Whatever was in that spot comes off: armor, shields and worn items go back to the pack, and a weapon stays ready
  // (still on the Attacks list) but out of hand.
  router.post('/:id/items/:itemId/equip', wrap(async (req, res) => {
    const c = await loadForUser(req, { write: true });
    const item = await anyItemOf(c, idParam(req.params.itemId));
    if (!item.identified) throw new HttpError(409, 'Identify it before using it');
    const equipped = req.body.equipped === true;
    // Where everything is now, with spots filled in for items saved before there were spots.
    const placed = c.items;
    const me = placed.find((i) => i.id === item.id) || item;
    let message = null;
    await transaction(async (client) => {
      for (const i of placed) {
        await client.query('UPDATE character_items SET worn_at = $1 WHERE id = $2 AND worn_at IS DISTINCT FROM $1', [i.wornAt || null, i.id]);
      }
      if (!equipped) {
        await client.query('UPDATE character_items SET equipped = false, worn_at = NULL WHERE id = $1', [item.id]);
        return;
      }
      const spots = spotsFor(me);
      if (!spots.length) throw new HttpError(400, `${item.name} isn’t worn anywhere`);
      const at = req.body.at == null ? freeSpot(me, placed) : String(req.body.at);
      if (!spots.includes(at)) throw new HttpError(400, `${item.name} can’t be worn there`);
      const off = displaced(me, at, placed);
      for (const o of off) {
        // A weapon stays ready (on the Attacks list) but out of hand; anything else goes back in the pack.
        if (o.category === 'weapon') await client.query("UPDATE character_items SET worn_at = 'ready' WHERE id = $1", [o.id]);
        else await client.query('UPDATE character_items SET equipped = false, worn_at = NULL WHERE id = $1', [o.id]);
      }
      // Only one suit of armor counts, wherever it was.
      if (item.category === 'armor') {
        await client.query("UPDATE character_items SET equipped = false, worn_at = NULL WHERE character_id = $1 AND category = 'armor' AND id <> $2", [c.id, item.id]);
      }
      await client.query('UPDATE character_items SET equipped = true, worn_at = $1 WHERE id = $2', [at, item.id]);
      if (off.length) message = `${item.name} replaces ${off.map((o) => o.name).join(' and ')}.`;
    });
    await gearReply(req, res, c, message);
  }));

  // PATCH /:id/items/:itemId { quantity }  ->  how many of it the character carries
  // PATCH /:id/items/:itemId { enhancement?, material? }  ->  makes a weapon, armor or shield +1 to +5, or of a special material
  router.patch('/:id/items/:itemId', wrap(async (req, res) => {
    const c = await loadForUser(req, { write: true });
    if (req.body.enhancement !== undefined || req.body.material !== undefined || req.body.special !== undefined) {
      const item = c.items.find((i) => i.id === idParam(req.params.itemId));
      if (!item) throw new HttpError(404, 'That item isn’t on this sheet');
      if (item.category === 'gear') throw new HttpError(400, 'Only weapons, armor and shields have an enhancement and material');
      const enhancement = req.body.enhancement === undefined ? item.enhancement : wholeIn(req.body.enhancement, -5, 10, 'Enhancement must be from −5 to +10');
      const material = req.body.material === undefined ? item.material : req.body.material || null;
      if (!isMaterialFor(material, item.category)) throw new HttpError(400, `This ${item.category} can’t be made of that`);
      // Special abilities (flaming, fortification) need the enhancement bonus they ride on.
      const { special, problem } = cleanSpecial(req.body.special === undefined ? item.special : req.body.special, item.category, enhancement);
      if (problem) throw new HttpError(400, problem);
      await query('UPDATE character_items SET enhancement = $1, material = $2, special = $3 WHERE id = $4', [enhancement, material, JSON.stringify(special), item.id]);
      await gearReply(req, res, c, null);
      return;
    }
    const item = gearOf(c, idParam(req.params.itemId));
    const quantity = wholeIn(req.body.quantity, 1, 9999, 'Carry from 1 to 9,999');
    await query('UPDATE character_items SET quantity = $1 WHERE id = $2', [quantity, item.id]);
    await gearReply(req, res, c, null);
  }));

  // DELETE /:id/items/:itemId  ->  drops an item
  router.delete('/:id/items/:itemId', wrap(async (req, res) => {
    const c = await loadForUser(req, { write: true });
    const item = await anyItemOf(c, idParam(req.params.itemId));
    if (!item.identified) item.name = item.unknownName || 'the unidentified item';
    await query('DELETE FROM character_items WHERE id = $1', [item.id]);
    await gearReply(req, res, c, `Removed ${item.name}.`);
  }));

  // POST /:id/items/:itemId/shoot  ->  uses up one arrow, bolt or bullet; the last one leaves the inventory
  router.post('/:id/items/:itemId/shoot', wrap(async (req, res) => {
    const c = await loadForUser(req, { write: true });
    const item = await anyItemOf(c, idParam(req.params.itemId));
    if (item.category !== 'gear') throw new HttpError(400, 'Only ammunition can be shot');
    if (item.quantity > 1) await query('UPDATE character_items SET quantity = quantity - 1 WHERE id = $1', [item.id]);
    else await query('DELETE FROM character_items WHERE id = $1', [item.id]);
    await reply(req, res, item.quantity > 1 ? `${item.quantity - 1} ${item.name} left.` : `That was the last of the ${item.name}.`);
  }));

  // POST /:id/items/:itemId/use { targetId? }  ->  drinks, throws or uses an item, applies what it does, and uses it up
  router.post('/:id/items/:itemId/use', wrap(async (req, res) => {
    const c = await loadForUser(req, { write: true });
    const item = await anyItemOf(c, idParam(req.params.itemId));
    if (item.category !== 'gear') throw new HttpError(400, 'Only gear can be used');
    const known = usableOf(item);
    // Drinking a mystery potion is one way to find out what it is.
    const mystery = !item.identified;
    if (mystery && !known) throw new HttpError(409, 'Nobody knows how to use it yet. Ask your GM to identify it.');
    if (item.charges != null && item.charges <= 0) throw new HttpError(409, `${item.name} has no charges left`);
    const effect = known?.spell ? effectOfSpell(known.spell) : null;
    const target = await targetFor(req, c, effect, item.name);

    const found = mystery ? `It was ${item.name}! ` : '';
    const message = await transaction(async (client) => {
      if (mystery) await client.query('UPDATE character_items SET identified = true WHERE id = $1', [item.id]);
      // Use it up: a charge from a wand or kit, otherwise one of the pile.
      let left;
      if (item.charges != null) {
        left = item.charges - 1;
        await client.query('UPDATE character_items SET charges = $1 WHERE id = $2', [left, item.id]);
      } else {
        left = item.quantity - 1;
        if (left > 0) await client.query('UPDATE character_items SET quantity = $1 WHERE id = $2', [left, item.id]);
        else await client.query('DELETE FROM character_items WHERE id = $1', [item.id]);
      }
      const remaining = item.charges != null ? `${left} charge${left === 1 ? '' : 's'} left` : `${left} left`;

      if (effect) {
        // Named after the spell, so a potion and the spell itself don't both count at once.
        const done = await applyEffect(client, target, effect, known.cl, await spellName(known.spell, client), item.name);
        return `${lead(known, item, target, c)}: ${done}. ${remaining}.`;
      }
      if (known?.thrown) {
        const t = known.thrown;
        const hit = t.dice ? roll(parseDice(t.dice)) : null;
        const dmg = hit ? ` ${hit.total} ${t.kind} damage on a hit (${t.dice}: ${hit.rolls.join(' + ')}), and 1 ${t.kind} damage to everything next to the target.` : '';
        return `Threw ${item.name}. Roll a ranged touch attack.${dmg}${known.note ? ` ${known.note}` : ''} ${remaining}.`;
      }
      if (known?.lasting) {
        await client.query('DELETE FROM character_effects WHERE character_id = $1 AND name = $2', [target.id, item.name]);
        await client.query(
          'INSERT INTO character_effects (character_id, name, source, note, duration, rounds_left) VALUES ($1, $2, $3, $4, $5, $6)',
          [target.id, item.name, item.name, known.lasting.note, known.lasting.duration, roundsIn(known.lasting.duration)]);
        return `${lead(known, item, target, c)}: ${known.lasting.note} for ${known.lasting.duration}. ${remaining}.`;
      }
      return `Used ${item.name}.${known?.note ? ` ${known.note}` : ''} ${remaining}.`;
    });
    await reply(req, res, found + message);
  }));

  // POST /:id/conditions { name, rounds? }  ->  puts a condition on the character, in a fight or not
  // Fear and fatigue get worse when piled on (shaken twice is frightened). Leave rounds blank for one that lasts until removed.
  router.post('/:id/conditions', wrap(async (req, res) => {
    const c = await loadForUser(req, { write: true });
    const name = requireText(req.body.name, 'Condition', 40).toLowerCase();
    const r = req.body.rounds;
    const rounds = r === undefined || r === null || r === '' ? null : wholeIn(r, 1, 1000, 'Rounds must be from 1 to 1,000');
    const note = await transaction((client) => addCondition(client, { characterId: c.id }, name, rounds));
    await reply(req, res, note);
  }));

  // DELETE /:id/conditions/:conditionId  ->  ends a condition
  router.delete('/:id/conditions/:conditionId', wrap(async (req, res) => {
    const c = await loadForUser(req, { write: true });
    await transaction(async (client) => {
      const { rowCount } = await client.query(
        'DELETE FROM character_conditions WHERE id = $1 AND character_id = $2', [idParam(req.params.conditionId), c.id]);
      if (!rowCount) throw new HttpError(404, 'That condition isn’t on this sheet');
      await syncCombat(client, c.id);
    });
    await reply(req, res, null);
  }));

  // DELETE /:id/effects/:effectId  ->  ends a spell, potion or switched-on ability (rage leaves the character fatigued)
  router.delete('/:id/effects/:effectId', wrap(async (req, res) => {
    const c = await loadForUser(req, { write: true });
    const effect = c.sheet.effects.find((e) => e.id === idParam(req.params.effectId));
    if (!effect) throw new HttpError(404, 'That effect already ended');
    await transaction(async (client) => {
      await changingEffects(client, c.id, () => finishEffects(client, c.id, [effect]));
      await syncCombat(client, c.id);
    });
    const after = effect.ability?.afterEnd;
    await reply(req, res, `${effect.name} ended.${after ? ` ${c.name} is ${after.condition} now.` : ''}`);
  }));

  // POST /:id/hour  ->  an hour passes: 1 nonlethal damage per level heals (burn's stays), spells, abilities and
  // conditions with an hour or less left run out, and rage or a song kept up spends its rounds until it runs out.
  router.post('/:id/hour', wrap(async (req, res) => {
    const c = await loadForUser(req, { write: true });
    const HOUR = 600;
    const message = await transaction(async (client) => {
      const eased = Math.min(c.sheet.level, c.sheet.hp.nonlethal - (c.sheet.hp.fromBurn || 0));
      await healNonlethal(client, c.id, c.sheet.level);
      const { ending: done, spent, ran } = runOut(c.sheet.effects, c.sheet.daily || [], HOUR);
      for (const [key, n] of Object.entries(spent)) {
        await client.query(
          "UPDATE characters SET daily_used = jsonb_set(daily_used, ARRAY[$1::text], to_jsonb(COALESCE((daily_used->>$1)::int, 0) + $2)) WHERE id = $3", [key, n, c.id]);
      }
      await changingEffects(client, c.id, () => finishEffects(client, c.id, done));
      // A vigilante's change of identity is done well within the hour.
      await finishIdentityChanges(client, c.id, done);
      const { rows: gone } = await client.query(
        'DELETE FROM character_conditions WHERE character_id = $1 AND rounds_remaining <= $2 RETURNING name', [c.id, HOUR]);
      await syncCombat(client, c.id);
      const parts = [
        eased > 0 ? `heals ${eased} nonlethal damage` : null,
        ...done.filter((e) => e.ability?.identityTo).map((e) => `finishes changing to the ${e.ability.identityTo} identity`),
        ...done.filter((e) => e.id in ran).map((e) => `${e.name} runs out${ran[e.id] ? ` after ${ran[e.id]} more round${ran[e.id] === 1 ? '' : 's'}` : ''}`),
        ...[done.filter((e) => !(e.id in ran) && !e.ability?.identityTo)].filter((d) => d.length).map((d) => `${listWords(d.map((e) => e.name))} ${d.length === 1 ? 'ends' : 'end'}`),
        gone.length ? `${listWords(gone.map((k) => k.name))} ${gone.length === 1 ? 'wears' : 'wear'} off` : null,
      ].filter(Boolean);
      return parts.length ? `An hour passes for ${c.name}: ${listWords(parts)}.` : `An hour passes for ${c.name}.`;
    });
    await reply(req, res, message);
  }));

  // POST /:id/rest  ->  a night's rest: spells, mythic power and daily abilities come back, effects end, and 1 HP per level heals
  router.post('/:id/rest', wrap(async (req, res) => {
    const c = await loadForUser(req, { write: true });
    const message = await transaction(async (client) => {
      await changingEffects(client, c.id, () => client.query('DELETE FROM character_effects WHERE character_id = $1', [c.id]));
      await finishIdentityChanges(client, c.id, c.sheet.effects);
      const { hp, level } = (await loadCharacter(client, c.id)).sheet;
      const healed = Math.max(0, Math.min(level, hp.max - hp.current));
      // Points a kineticist stored in her internal buffer stay until she spends them.
      const kept = Object.fromEntries((c.sheet.daily || []).filter((d) => d.lasting && d.used < d.max).map((d) => [d.key, d.max - d.used]));
      await client.query(
        `UPDATE characters SET hp_current = hp_current + $1, hp_temp = 0, spell_slots_used = '{}', mythic_power_used = 0, daily_used = $3, nonlethal = 0,
           ability_damage = (SELECT COALESCE(jsonb_object_agg(key, value::int - 1) FILTER (WHERE value::int > 1), '{}') FROM jsonb_each_text(ability_damage)),
           updated_at = now() WHERE id = $2`, [healed, c.id, JSON.stringify(kept)]);
      await client.query('UPDATE character_spells SET times_cast = 0 WHERE character_id = $1', [c.id]);
      await syncCombat(client, c.id);
      const companions = await restCompanions(client, c);
      const changed = c.sheet.effects.find((e) => e.ability?.identityTo)?.ability.identityTo;
      // The effects that end, by name ("Mage Armor and Bless end"), up to four; past that, how many.
      const endedNames = [...new Set(c.sheet.effects.filter((e) => !e.ability?.identityTo).map((e) => e.name))];
      const parts = [
        healed ? `heals ${healed} HP` : null,
        c.sheet.spells.length ? 'gets every spell back' : null,
        c.sheet.mythic ? 'gets mythic power back' : null,
        c.sheet.daily?.some((a) => a.used > 0 && !a.stored) ? 'gets daily abilities back' : null,
        c.sheet.hp.nonlethal ? 'shakes off nonlethal damage' : null,
        Object.keys(c.sheet.wear?.damage || {}).length ? 'heals 1 point of each ability damage' : null,
        companions ? `${companions === 1 ? 'a companion heals' : 'companions heal'}` : null,
        endedNames.length > 4 ? `${endedNames.length} effects end` : endedNames.length ? `${listWords(endedNames)} ${endedNames.length === 1 ? 'ends' : 'end'}` : null,
        changed ? `finishes changing to the ${changed} identity` : null,
      ].filter(Boolean);
      return parts.length ? `${c.name} rests for the night: ${listWords(parts)}.` : `${c.name} rests for the night.`;
    });
    await reply(req, res, message);
  }));
}

/** Applies what a cast spell does and says so, with the save against it: "Cast Hold Person. Will negates, DC 16." */
async function finishCast(client, c, target, cls, lvl, spell, effect) {
  const save = spell.save ? ` ${spell.save}, DC ${lvl.dc}.` : '';
  const done = effect ? await applyEffect(client, target, effect, cls.casterLevel, spell.name, `${c.name}’s spell`) : '';
  const on = target.id !== c.id ? ` on ${target.name}` : '';
  return done ? `Cast ${spell.name}${on}: ${done}.${save}` : `Cast ${spell.name}${on}.${save}`;
}

/** How a message about using an item starts: "Drank …", "Gave Ysolde …" or "Used … on Ysolde". */
function lead(known, item, target, user) {
  const other = target.id !== user.id;
  if (known.verb === 'Drink') return other ? `Gave ${target.name} ${item.name}` : `Drank ${item.name}`;
  return `Used ${item.name}${other ? ` on ${target.name}` : ''}`;
}

/** "a, b and c" */
const listWords = (parts) => (parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`);

/** A spell's name in the rules library, from the last part of its id, like 'mage-armor'. */
async function spellName(key, client) {
  const { rows } = await client.query("SELECT name FROM rule_entries WHERE kind = 'spell' AND id LIKE 'pf1e:crb:spells/' || $1", [key]);
  return rows[0]?.name || key;
}

/** A character's spontaneous slots used today, straight from the database. */
async function slotsUsed(id, client = { query }) {
  const { rows } = await client.query('SELECT spell_slots_used FROM characters WHERE id = $1', [id]);
  return rows[0]?.spell_slots_used || {};
}
