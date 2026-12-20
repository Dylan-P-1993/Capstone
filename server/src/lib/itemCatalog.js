// Every item a character can add, in one searchable list: core weapons, armor and shields, the worn magic items
// the sheet knows the numbers for, potions and wands, and every other item in the rules library.
import { EQUIPMENT } from '../../../shared/pf1e/equipment.js';
import { MAGIC_ITEMS } from '../../../shared/pf1e/magicItems.js';
import { USABLE_ITEMS } from '../../../shared/pf1e/items.js';
import { normalizeSlot } from '../../../shared/pf1e/slots.js';

// Rules entries that aren't things you carry, like weapon special abilities and siege engines.
const NOT_ITEMS = /weapon-special-abilit|armor-special-abilit|siege|construct-modifications|power-generators|special-materials|primitive-materials|spellcasting-and-services|transport|\/mounts/;
// Which group an entry goes in, from where it sits in the rules library. The first match wins.
const GROUPS = [
  [/cursed/, 'Cursed items'], [/artifact/, 'Artifacts'], [/intelligent-items/, 'Intelligent items'], [/mythic-items/, 'Mythic items'],
  [/wondrous-items/, 'Wondrous items'], [/\/rings\/rings|rings\/ring-of|magic-items\/rings/, 'Rings'], [/rods/, 'Rods'], [/staves/, 'Staves'],
  [/firearm/, 'Firearms'], [/weapon/, 'Weapons'], [/armor|shield/, 'Armor and shields'],
  [/technological|technology/, 'Technology'], [/alchemical|special-substances/, 'Alchemical items'],
  [/tools-and-skill-kits/, 'Tools and kits'], [/clothing/, 'Clothing'], [/gear|goods-and-services|equipment/, 'Adventuring gear'],
];
// The book an item is shown from when the same item is in several books: the Core Rulebook first, then Ultimate Equipment.
const BOOK_ORDER = ['crb', 'ue', 'apg', 'uc', 'um', 'arg', 'acg'];

/** "1,000 gp (+1), 4,000 gp (+2)" -> 100000 (copper for the first price). Null if there's no price. */
function priceCp(raw) {
  const m = String(raw || '').replace(/,/g, '').match(/([\d.]+)\s*(gp|sp|cp)/);
  if (!m) return null;
  return Math.round(Number(m[1]) * { gp: 100, sp: 10, cp: 1 }[m[2]]);
}

/** The slot an entry fits: from its data, or from the folder it's in (rings, or wondrous items by slot). */
function slotOf(row) {
  const fromData = normalizeSlot(row.data?.slot);
  if (fromData) return fromData;
  if (/rings?\/ring|\/rings\//.test(row.id) && !/rods|staves/.test(row.id)) return 'ring';
  const m = /wondrous-items\/([a-z]+)\//.exec(row.id);
  if (m) return normalizeSlot(m[1] === 'headbands' ? 'headband' : m[1]);
  return null;
}

let catalog = null;

/** The whole catalog, made once: [{ ref, name, group, slot, priceCp, book, entryId }]. */
export async function itemCatalog(db) {
  if (catalog) return catalog;
  const list = [];
  const taken = new Set();
  const push = (entry) => {
    taken.add(entry.name.toLowerCase());
    list.push(entry);
  };
  for (const e of EQUIPMENT) {
    push({ ref: `eq:${e.key}`, name: e.name, group: { weapon: 'Weapons', armor: 'Armor and shields', shield: 'Armor and shields' }[e.category], slot: null, priceCp: Math.round((e.price || 0) * 100), entryId: e.entryId, category: e.category });
  }
  for (const m of Object.values(MAGIC_ITEMS)) {
    push({ ref: `magic:${m.key}`, name: m.name, group: 'Wondrous items', slot: m.slot, priceCp: m.price * 100, entryId: m.entryId, category: 'gear', bonuses: true });
  }
  for (const [id, u] of Object.entries(USABLE_ITEMS)) {
    push({ ref: `use:${id}`, name: u.name, group: u.group === 'Potions' || u.group === 'Wands' ? `${u.group}` : 'Alchemical items', slot: null, priceCp: u.price * 100, category: 'gear' });
  }
  // The rules entries for the magic items above are covered by their +1, +2 and so on.
  const covered = new Set(Object.values(MAGIC_ITEMS).map((m) => m.entryId));
  const { rows } = await db.query("SELECT id, name, data FROM rule_entries WHERE kind = 'item'");
  const book = (id) => {
    const i = BOOK_ORDER.indexOf(id.split(':')[1]);
    return i < 0 ? BOOK_ORDER.length : i;
  };
  rows.sort((a, b) => book(a.id) - book(b.id));
  for (const r of rows) {
    if (NOT_ITEMS.test(r.id) || covered.has(r.id)) continue;
    const name = r.name.replace(/\s+\(\d+\)$/, '').trim();
    if (!name || taken.has(name.toLowerCase())) continue;
    const group = GROUPS.find(([re]) => re.test(r.id))?.[1] || 'Other items';
    push({ ref: `entry:${r.id}`, name, group, slot: slotOf(r), priceCp: priceCp(r.data?.price), entryId: r.id, category: 'gear' });
  }
  catalog = list.sort((a, b) => a.name.localeCompare(b.name));
  return catalog;
}

/** Up to `limit` catalog items whose name has these words, names starting with them first. */
export async function searchCatalog(db, q, { group = null, limit = 60 } = {}) {
  const all = await itemCatalog(db);
  const words = String(q || '').toLowerCase().split(/\s+/).filter(Boolean);
  const matches = all.filter((i) => (!group || i.group === group) && words.every((w) => i.name.toLowerCase().includes(w)));
  const first = words.join(' ');
  matches.sort((a, b) => Number(!a.name.toLowerCase().startsWith(first)) - Number(!b.name.toLowerCase().startsWith(first)));
  return matches.slice(0, limit);
}

/** A rules library item as a sheet item: carried gear that fits its slot and links to its rules. Null if it isn't in the catalog. */
export async function catalogItem(db, entryId) {
  const found = (await itemCatalog(db)).find((i) => i.ref === `entry:${entryId}`);
  if (!found) return null;
  return {
    name: found.name, category: 'gear', slot: found.slot, entryId: found.entryId, priceCp: found.priceCp ?? 0,
    enhancement: 0, description: '', unknownName: '', bonuses: [],
  };
}

/** The group names, for the catalog's filter. */
export const catalogGroups = async (db) => [...new Set((await itemCatalog(db)).map((i) => i.group))].sort();
