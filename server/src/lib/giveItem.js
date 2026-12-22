// Puts items on a character: loot from the GM, things bought in shops. Homebrew and core items go in the same way.
import { HttpError, idParam } from './http.js';
import { cleanItem, coreEquipment, coreUsable } from '../../../shared/pf1e/homebrew.js';
import { magicItem } from '../../../shared/pf1e/magicItems.js';
import { freeSpot, displaced } from '../../../shared/pf1e/slots.js';
import { catalogItem } from './itemCatalog.js';

export const MAX_ITEMS = 100;

/**
 * Works out which item a request means: { homebrewId } from the campaign's library, { useId } for a core potion or wand,
 * { equipmentKey, material?, enhancement? } for core armor or a weapon, { magicKey } for a core worn magic item, { entryId } for any other item in the rules library, or { item } for one made on the spot.
 */
export async function itemFromRequest(db, campaignId, body) {
  if (body.homebrewId != null) {
    const { rows } = await db.query('SELECT item FROM campaign_items WHERE id = $1 AND campaign_id = $2', [idParam(body.homebrewId), campaignId]);
    if (!rows[0]) throw new HttpError(404, 'That item isn’t in this campaign’s library');
    return rows[0].item;
  }
  if (body.useId != null) {
    const item = coreUsable(String(body.useId));
    if (!item) throw new HttpError(400, 'Unknown item');
    return item;
  }
  if (body.entryId != null) {
    const item = await catalogItem(db, String(body.entryId));
    if (!item) throw new HttpError(400, 'That item isn’t in the rules library');
    return item;
  }
  if (body.magicKey != null) {
    const item = magicItem(String(body.magicKey));
    if (!item) throw new HttpError(400, 'Unknown magic item');
    return item;
  }
  if (body.equipmentKey != null) {
    const item = coreEquipment(String(body.equipmentKey), body.material || null, body.enhancement == null ? 0 : Number(body.enhancement));
    if (!item) throw new HttpError(400, 'Unknown weapon or armor');
    if (item.problem) throw new HttpError(400, item.problem);
    return item;
  }
  const { item, problem } = cleanItem(body.item);
  if (problem) throw new HttpError(400, problem);
  return item;
}

/**
 * Adds quantity of an item to a character's sheet. Plain gear joins a pile of the same thing;
 * wands and kits each keep their own charges. Armor and shields are only put on if nothing like them is worn yet.
 */
export async function giveItem(db, characterId, item, { quantity = 1, identified = true } = {}) {
  const charged = item.charges != null;
  const plain = item.category === 'gear' && !charged && !item.customUse && !item.bonuses?.length && !item.slot;
  if (plain && identified) {
    const { rows } = await db.query(
      `UPDATE character_items SET quantity = least(quantity + $1, 9999)
       WHERE id = (SELECT id FROM character_items WHERE character_id = $2 AND category = 'gear' AND identified AND name = $3
                   AND use_id IS NOT DISTINCT FROM $4 AND custom_use IS NULL AND charges IS NULL AND bonuses = '[]' AND slot IS NULL LIMIT 1)
       RETURNING id`, [quantity, characterId, item.name, item.useId ?? null]);
    if (rows[0]) return;
  }
  const rows = charged ? quantity : 1;
  const { rows: count } = await db.query('SELECT count(*)::int AS n FROM character_items WHERE character_id = $1', [characterId]);
  if (count[0].n + rows > MAX_ITEMS) throw new HttpError(400, `That’s the most gear one sheet can hold (${MAX_ITEMS} items)`);
  // New gear goes on if its place on the body is free: armor, a shield, a ring on a free finger. Weapons are always ready.
  // Plain gear and potions are just carried.
  let equipped = identified && (item.category === 'weapon' || (item.category === 'gear' && !item.slot && !item.bonuses?.length));
  let wornAt = null;
  if (identified && (item.category !== 'gear' || item.slot || item.bonuses?.length)) {
    const { rows: worn } = await db.query(
      'SELECT id, category, two_handed AS "twoHanded", ranged, worn_at AS "wornAt" FROM character_items WHERE character_id = $1 AND identified AND worn_at IS NOT NULL', [characterId]);
    const spot = freeSpot(item, worn);
    if (spot && !displaced(item, spot, worn).length) {
      equipped = true;
      wornAt = spot;
    } else if (item.category === 'weapon') {
      // No free hand: the weapon is ready but out of hand.
      wornAt = 'ready';
    }
  }
  for (let n = 0; n < rows; n++) {
    await db.query(
      `INSERT INTO character_items (character_id, name, category, armor_bonus, max_dex, armor_check, enhancement, damage_dice, crit,
         attack_ability, ranged, two_handed, equipped, quantity, charges, use_id, description, bonuses, custom_use, identified, unknown_name, entry_id, material, slot, worn_at, weight, special)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21,
               (SELECT id FROM rule_entries WHERE id = $22), $23, $24, $25, $26, $27)`,
      [characterId, item.name, item.category, item.armorBonus ?? 0, item.maxDex ?? null, item.armorCheck ?? 0, item.enhancement ?? 0,
        item.damageDice ?? null, item.crit ?? null, item.attackAbility ?? null, Boolean(item.ranged), Boolean(item.twoHanded), equipped,
        charged ? 1 : quantity, item.charges ?? null, item.useId ?? null, item.description ?? '', JSON.stringify(item.bonuses ?? []),
        item.customUse ? JSON.stringify(item.customUse) : null, identified, item.unknownName ?? '', item.entryId ?? null, item.material || null, item.slot || null, n === 0 ? wornAt : null, item.pounds ?? null, JSON.stringify(item.special ?? [])]);
  }
}
