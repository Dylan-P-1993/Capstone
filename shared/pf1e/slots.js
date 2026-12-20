// Where gear is worn: the Core Rulebook's magic item slots, plus armor and the two hands.
// An item's `slot` says what it fits, like "ring" or "head". Its `wornAt` says where it's worn now, like "ring2".

// Every place on the body, in the order the sheet lists them, with what fits there.
export const BODY_SPOTS = [
  { key: 'head', label: 'Head', fits: 'head' },
  { key: 'headband', label: 'Headband', fits: 'headband' },
  { key: 'eyes', label: 'Eyes', fits: 'eyes' },
  { key: 'neck', label: 'Neck', fits: 'neck' },
  { key: 'shoulders', label: 'Shoulders', fits: 'shoulders' },
  { key: 'chest', label: 'Chest', fits: 'chest' },
  { key: 'body', label: 'Body', fits: 'body' },
  { key: 'armor', label: 'Armor', fits: 'armor' },
  { key: 'belt', label: 'Belt', fits: 'belt' },
  { key: 'wrists', label: 'Wrists', fits: 'wrists' },
  { key: 'hands', label: 'Hands', fits: 'hands' },
  { key: 'ring1', label: 'Left ring', fits: 'ring' },
  { key: 'ring2', label: 'Right ring', fits: 'ring' },
  { key: 'feet', label: 'Feet', fits: 'feet' },
  { key: 'main-hand', label: 'Main hand', fits: 'hand' },
  { key: 'off-hand', label: 'Off hand', fits: 'hand' },
];
const SPOT = Object.fromEntries(BODY_SPOTS.map((s) => [s.key, s]));
// Slotless items, like ioun stones, can all be worn at once.
export const SLOTLESS = 'slotless';
// A weapon that's ready to use (on the Attacks list) but not in a hand, like a sword in its sheath.
export const READY = 'ready';

// What an item can fit, for the homebrew form. Weapons, armor and shields fit their own places.
export const SLOT_KINDS = {
  head: 'Head', headband: 'Headband', eyes: 'Eyes', neck: 'Neck', shoulders: 'Shoulders', chest: 'Chest', body: 'Body',
  belt: 'Belt', wrists: 'Wrists', hands: 'Hands', ring: 'Ring', feet: 'Feet', slotless: 'Slotless (worn, no slot)',
};

/** A slot as the rules write it, like "wrist", "Neck" or "none (see below)", in the words the sheet uses. Null if unclear. */
export function normalizeSlot(raw) {
  const s = String(raw || '').toLowerCase().replace(/&mdash;|—/g, 'none').trim();
  if (!s) return null;
  if (/^none/.test(s)) return SLOTLESS;
  const word = s.split(/[\s(;,]/)[0];
  const known = { wrist: 'wrists', wrists: 'wrists', arm: 'wrists', arms: 'wrists', ring: 'ring', rings: 'ring', face: 'eyes', ears: 'head' };
  if (known[word]) return known[word];
  return word in SLOT_KINDS ? word : word === 'armor' ? 'armor' : word === 'shield' ? 'shield' : null;
}

/**
 * The places this item can be worn, as spot keys. Weapons go in a hand, shields in the off hand, armor on the body.
 * Gear goes where its slot says; gear with no slot (older homebrew and plain gear) starts slotless and can go anywhere the player picks.
 */
export function spotsFor(item) {
  if (!item) return [];
  if (item.category === 'weapon') return ['main-hand', 'off-hand'];
  if (item.category === 'shield' || item.slot === 'shield') return ['off-hand'];
  if (item.category === 'armor' || item.slot === 'armor') return ['armor'];
  if (item.slot === SLOTLESS) return [SLOTLESS];
  if (item.slot) return BODY_SPOTS.filter((s) => s.fits === item.slot).map((s) => s.key);
  // Slotless first, so gear nobody gave a slot isn't put on the head by default. The player can move it.
  return [SLOTLESS, ...BODY_SPOTS.filter((s) => s.fits !== 'hand' && s.key !== 'armor').map((s) => s.key)];
}

/** True if a two-handed weapon is here, which fills both hands. */
const twoHands = (item) => item?.category === 'weapon' && item.twoHanded && !item.ranged;

/**
 * Which worn items have to come off to put this one on at that spot: whatever is there already, and for hands,
 * a two-handed weapon in the other hand (or anything in the other hand, if this one is two-handed).
 * `worn` is the character's items with their wornAt.
 */
export function displaced(item, spot, worn) {
  if (spot === SLOTLESS) return [];
  const same = (w) => w === item || (w.id != null && w.id === item.id);
  const others = worn.filter((w) => !same(w) && w.wornAt && w.wornAt !== READY);
  const out = others.filter((w) => w.wornAt === spot);
  if (spot === 'main-hand' || spot === 'off-hand') {
    const other = spot === 'main-hand' ? 'off-hand' : 'main-hand';
    out.push(...others.filter((w) => w.wornAt === other && (twoHands(item) || twoHands(w))));
  }
  return out;
}

/** The first free spot this item fits, for gear put on without picking one. Falls back to the first spot it fits. */
export function freeSpot(item, worn) {
  const spots = spotsFor(item);
  return spots.find((s) => s === SLOTLESS || !displaced(item, s, worn).length) || spots[0] || null;
}

/**
 * Gives every worn item a spot, for builds and older sheets saved before spots: armor on the body, a shield in the
 * off hand, magic items in their slot, weapons in free hands. Items it can't place stay worn with no spot.
 */
export function placeWorn(items) {
  const placed = [];
  const order = (i) => ({ armor: 0, shield: 1, weapon: 3 }[i.category] ?? 2);
  const out = items.map((i) => ({ ...i }));
  const todo = [];
  // Items already in a spot keep it first, so nothing new can take it from them.
  for (const item of [...out].sort((a, b) => order(a) - order(b))) {
    if (item.equipped === false) { item.wornAt = null; continue; }
    if (item.wornAt === READY && item.category === 'weapon') continue;
    if (item.wornAt && spotsFor(item).includes(item.wornAt) && !displaced(item, item.wornAt, placed).length) { placed.push(item); continue; }
    todo.push(item);
  }
  for (const item of todo) {
    const spot = spotsFor(item).find((s) => s === SLOTLESS || !displaced(item, s, placed).length);
    // Plain gear with no slot and no bonuses is just carried, not worn somewhere.
    const plain = item.category === 'gear' && !item.slot && !item.bonuses?.length;
    item.wornAt = plain ? null : spot || (item.category === 'weapon' ? READY : null);
    if (item.wornAt) placed.push(item);
  }
  return out;
}

/** "Ring" or "Main hand" for a spot key. */
export const spotLabel = (key) => (key === SLOTLESS ? 'Slotless' : key === READY ? 'Ready, not in hand' : SPOT[key]?.label || key);
