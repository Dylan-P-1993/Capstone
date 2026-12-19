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
 * no NPC stats, and no shop sales log. visibleIds is every page id players can see.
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
    ...(page.shop && { shop: { items: page.shop.items } }),
  };
}
