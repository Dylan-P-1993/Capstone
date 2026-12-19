// The campaign's world book: the kinds of page, the sections a new page starts with, and what players may see.

export const PAGE_KINDS = { page: 'Page', town: 'Town', npc: 'Person', shop: 'Shop' };
// Tabs a GM can start with, and rename or delete later.
export const STARTER_TABS = ['Places', 'People', 'Shops', 'Lore'];
// [heading, shown to players]. Secrets start hidden.
export const STARTER_BLOCKS = {
  page: [['', true]],
  town: [['Overview', true], ['Places to visit', true], ['Rumors', false], ['Secrets', false]],
  npc: [['Appearance', true], ['Personality', true], ['Secrets', false]],
  shop: [['Description', true], ['The owner’s secrets', false]],
};

/**
 * A page as players see it: only shown blocks with something written in them, only links to pages they can see,
 * no NPC stats, no shop sales log or customer discounts, and no haggling DC. visibleIds is every page id players can see.
 */
export function pageForPlayers(page, visibleIds) {
  return {
    id: page.id,
    tabId: page.tabId,
    title: page.title,
    kind: page.kind,
    // Empty sections are left out, so players don't see a heading with nothing under it.
    blocks: page.blocks.filter((b) => b.visible && b.body.trim()).map(({ id, heading, body }) => ({ id, heading, body })),
    links: page.links.filter((l) => visibleIds.has(l.page.id)).map((l) => ({ ...l, page: { ...l.page, visible: true } })),
    // Players know a shop haggles, and over what, but not the DC until they try.
    ...(page.shop && { shop: { items: page.shop.items, discount: page.shop.discount, haggle: page.shop.haggle && { skill: page.shop.haggle.skill } } }),
  };
}

// Discounts go in steps of 5%, from 5% to 80% off. Prices can still be set to 0 to make something free.
export const MAX_DISCOUNT = 80;
export const DISCOUNT_STEPS = Array.from({ length: MAX_DISCOUNT / 5 }, (_, i) => (i + 1) * 5);
export const HAGGLE_SKILLS = ['Diplomacy', 'Bluff', 'Intimidate', 'Appraise', 'Sense Motive'];
/** Whether a number is a discount the GM can set: 0 for none, or a step from 5% to 80%. */
export const isDiscount = (n, { zero = true } = {}) => (zero && n === 0) || DISCOUNT_STEPS.includes(n);

/**
 * What something costs one customer. A sale on the item and a sale on the whole shop don't stack, so the bigger counts;
 * the customer's own discount and a won haggle add to it. Never more than 80% off in all.
 * Returns { priceCp, pct, off: [{ label, pct }] }.
 */
export function dealPrice(priceCp, { item = 0, shop = 0, customer = 0, haggle = 0 } = {}) {
  const off = [];
  const sale = Math.max(item, shop);
  if (sale) off.push({ label: item >= shop ? 'Sale' : 'Shop sale', pct: sale });
  if (customer) off.push({ label: 'Your discount', pct: customer });
  if (haggle) off.push({ label: 'Haggled', pct: haggle });
  const pct = Math.min(MAX_DISCOUNT, off.reduce((sum, o) => sum + o.pct, 0));
  return { priceCp: Math.round((priceCp * (100 - pct)) / 100), pct, off };
}
