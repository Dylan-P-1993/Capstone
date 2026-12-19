import { Router } from 'express';
import { query, transaction } from '../db/index.js';
import { HttpError, wrap, idParam, requireText } from '../lib/http.js';
import { requireUser, requireMember, requireGM } from '../middleware/auth.js';
import { loadCharacter } from '../lib/characterSheet.js';
import { giveItem, itemFromRequest } from '../lib/giveItem.js';
import { createCharacter } from './characters.js';
import { PAGE_KINDS, STARTER_BLOCKS, STARTER_TABS, pageForPlayers } from '../../../shared/world.js';
import { describeItem } from '../../../shared/pf1e/homebrew.js';
import { formatCoins } from '../../../shared/money.js';

const MAX_TABS = 30;
const MAX_PAGES = 1000;
const MAX_BLOCKS = 50;
const MAX_LINKS = 100;
const MAX_STOCK = 200;
const BODY_MAX = 20000;

/** Checks a whole number is within limits. */
function wholeIn(value, min, max, message) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) throw new HttpError(400, message);
  return n;
}

/** The next free spot at the end of a list. */
async function nextPosition(db, table, column, value) {
  const { rows } = await db.query(`SELECT coalesce(max(position) + 1, 0) AS p FROM ${table} WHERE ${column} = $1`, [value]);
  return rows[0].p;
}

/** Moves one row a step up (-1) or down (1) its list, and numbers the list again from 0. */
async function move(db, table, column, value, id, step) {
  const { rows } = await db.query(`SELECT id FROM ${table} WHERE ${column} = $1 ORDER BY position, id`, [value]);
  const ids = rows.map((r) => r.id);
  const at = ids.indexOf(id);
  const to = at + step;
  if (at < 0 || to < 0 || to >= ids.length) return;
  [ids[at], ids[to]] = [ids[to], ids[at]];
  await db.query(
    `UPDATE ${table} t SET position = x.n FROM unnest($1::int[]) WITH ORDINALITY AS x(id, n) WHERE t.id = x.id`, [ids]);
}

/** A step from the request: -1 or 1. */
const stepFrom = (value) => {
  if (value !== -1 && value !== 1) throw new HttpError(400, 'move must be -1 or 1');
  return value;
};

/** A stock item as the shop shows it. */
const stockFrom = (row) => ({
  id: row.id, priceCp: row.price_cp, stock: row.stock, name: row.item.name, category: row.item.category,
  description: row.item.description || '', summary: describeItem(row.item),
});

/** Every page in the campaign that players can see. */
async function visiblePageIds(campaignId) {
  const { rows } = await query('SELECT id FROM world_pages WHERE campaign_id = $1 AND visible', [campaignId]);
  return new Set(rows.map((r) => r.id));
}

/** Loads a whole page: its blocks, links both ways, the NPC's numbers and the shop. Null if it isn't in this campaign. */
async function loadPage(campaignId, pageId) {
  const { rows } = await query(
    'SELECT id, tab_id, title, kind, visible, character_id FROM world_pages WHERE id = $1 AND campaign_id = $2', [pageId, campaignId]);
  const p = rows[0];
  if (!p) return null;
  const [blocks, links] = await Promise.all([
    query('SELECT id, heading, body, visible FROM world_blocks WHERE page_id = $1 ORDER BY position, id', [p.id]),
    query(
      `SELECT l.id, l.label, l.from_page = $1 AS outgoing, o.id AS other_id, o.title, o.kind, o.visible
       FROM world_links l JOIN world_pages o ON o.id = CASE WHEN l.from_page = $1 THEN l.to_page ELSE l.from_page END
       WHERE l.from_page = $1 OR l.to_page = $1 ORDER BY o.kind, lower(o.title)`, [p.id]),
  ]);
  const page = {
    id: p.id, tabId: p.tab_id, title: p.title, kind: p.kind, visible: p.visible, characterId: p.character_id,
    blocks: blocks.rows,
    links: links.rows.map((l) => ({
      id: l.id, label: l.label, outgoing: l.outgoing, page: { id: l.other_id, title: l.title, kind: l.kind, visible: l.visible },
    })),
  };
  if (p.character_id) {
    const c = await loadCharacter({ query }, p.character_id);
    if (c) {
      page.character = {
        id: c.id, name: c.name, race: c.sheet.race, level: c.sheet.level, hp: c.sheet.hp.max, ac: c.sheet.ac.total,
        classes: c.classes.map((k) => `${k.name} ${k.levels}`).join(' / '),
      };
    }
  }
  if (p.kind === 'shop') {
    const [items, sales] = await Promise.all([
      query('SELECT * FROM shop_items WHERE page_id = $1 ORDER BY position, id', [p.id]),
      query(
        `SELECT id, character_name AS "characterName", item_name AS "itemName", quantity, total_cp AS "totalCp", created_at AS "at"
         FROM shop_sales WHERE page_id = $1 ORDER BY id DESC LIMIT 50`, [p.id]),
    ]);
    page.shop = { items: items.rows.map(stockFrom), sales: sales.rows };
  }
  return page;
}

/** Sends a page back, in the GM's or the players' version. Players get 404 for a hidden page. */
async function replyPage(req, res, pageId, extra = {}, status = 200) {
  const page = await loadPage(req.campaignId, pageId);
  if (!page || (req.role !== 'gm' && !page.visible)) throw new HttpError(404, 'Page not found');
  const shown = req.role === 'gm' ? page : pageForPlayers(page, await visiblePageIds(req.campaignId));
  res.status(status).json({ page: shown, ...extra });
}

/** The page in the URL, checked to be in this campaign. */
async function pageRow(req, id = req.params.pageId) {
  const { rows } = await query('SELECT * FROM world_pages WHERE id = $1 AND campaign_id = $2', [idParam(id), req.campaignId]);
  if (!rows[0]) throw new HttpError(404, 'Page not found');
  return rows[0];
}

/** Adds a page with the starting sections for its kind. Returns its id. */
async function addPage(db, campaignId, tabId, title, kind, characterId = null) {
  const { rows: count } = await db.query('SELECT count(*)::int AS n FROM world_pages WHERE campaign_id = $1', [campaignId]);
  if (count[0].n >= MAX_PAGES) throw new HttpError(400, `A world book holds up to ${MAX_PAGES} pages`);
  const { rows } = await db.query(
    `INSERT INTO world_pages (campaign_id, tab_id, title, kind, position, character_id) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
    [campaignId, tabId, title, kind, await nextPosition(db, 'world_pages', 'tab_id', tabId), characterId]);
  const id = rows[0].id;
  for (const [position, [heading, visible]] of STARTER_BLOCKS[kind].entries()) {
    await db.query('INSERT INTO world_blocks (page_id, heading, visible, position) VALUES ($1, $2, $3, $4)', [id, heading, visible, position]);
  }
  return id;
}

/** A tab in this campaign, or 404. */
async function tabRow(req, id) {
  const { rows } = await query('SELECT * FROM world_tabs WHERE id = $1 AND campaign_id = $2', [idParam(id), req.campaignId]);
  if (!rows[0]) throw new HttpError(404, 'Tab not found');
  return rows[0];
}

/** NPC sheets made for these pages go when the pages do. */
const deleteNpcsOf = (db, campaignId, where, params) => db.query(
  `DELETE FROM characters WHERE npc_of = $1 AND id IN (SELECT character_id FROM world_pages WHERE ${where})`, [campaignId, ...params]);

// Routes under /api/campaigns/:campaignId/world
export const campaignWorld = Router({ mergeParams: true });
campaignWorld.use(requireUser, requireMember);

// GET  ->  { tabs: [{ id, name, pages: [{ id, title, kind, visible }] }] }
// Players only get pages the GM shows them, and tabs with at least one of those.
campaignWorld.get('/', wrap(async (req, res) => {
  const gm = req.role === 'gm';
  const [tabs, pages] = await Promise.all([
    query('SELECT id, name FROM world_tabs WHERE campaign_id = $1 ORDER BY position, id', [req.campaignId]),
    query(
      `SELECT id, tab_id, title, kind, visible FROM world_pages WHERE campaign_id = $1 ${gm ? '' : 'AND visible'}
       ORDER BY position, id`, [req.campaignId]),
  ]);
  const out = tabs.rows.map((t) => ({
    ...t,
    pages: pages.rows.filter((p) => p.tab_id === t.id).map(({ tab_id: _tab, ...p }) => p),
  }));
  res.json({ tabs: gm ? out : out.filter((t) => t.pages.length) });
}));

// GET /pages/:pageId  ->  { page }
campaignWorld.get('/pages/:pageId', wrap(async (req, res) => {
  await replyPage(req, res, idParam(req.params.pageId));
}));

// POST /stock/:stockId/buy { characterId, quantity? }  ->  a player buys from a shop with their character's money
// The money comes off the character, the item goes on their sheet and the shop's stock goes down, all at once.
campaignWorld.post('/stock/:stockId/buy', wrap(async (req, res) => {
  const quantity = req.body.quantity == null ? 1 : wholeIn(req.body.quantity, 1, 99, 'Buy from 1 to 99 at a time');
  const characterId = idParam(req.body.characterId);
  const result = await transaction(async (client) => {
    const { rows } = await client.query(
      `SELECT s.*, p.campaign_id, p.visible, p.kind, p.id AS page FROM shop_items s JOIN world_pages p ON p.id = s.page_id
       WHERE s.id = $1 FOR UPDATE OF s`, [idParam(req.params.stockId)]);
    const s = rows[0];
    if (!s || s.campaign_id !== req.campaignId || s.kind !== 'shop' || (!s.visible && req.role !== 'gm')) {
      throw new HttpError(404, 'That isn’t for sale here');
    }
    if (s.stock !== null && s.stock < quantity) {
      throw new HttpError(409, s.stock ? `Only ${s.stock} left` : `${s.item.name} is sold out`);
    }
    const { rows: chars } = await client.query(
      'SELECT id, name, user_id, campaign_id, purse_cp FROM characters WHERE id = $1 FOR UPDATE', [characterId]);
    const c = chars[0];
    if (!c || c.campaign_id !== req.campaignId || (c.user_id !== req.user.id && req.role !== 'gm')) {
      throw new HttpError(404, 'Pick one of your characters in this campaign');
    }
    const total = s.price_cp * quantity;
    const what = `${quantity > 1 ? `${quantity} × ` : ''}${s.item.name}`;
    if (c.purse_cp < total) {
      throw new HttpError(409, `${c.name} has ${formatCoins(c.purse_cp)}, but ${what} costs ${formatCoins(total)}.`);
    }
    await client.query('UPDATE characters SET purse_cp = purse_cp - $1, updated_at = now() WHERE id = $2', [total, c.id]);
    if (s.stock !== null) await client.query('UPDATE shop_items SET stock = stock - $1 WHERE id = $2', [quantity, s.id]);
    await giveItem(client, c.id, s.item, { quantity });
    await client.query(
      'INSERT INTO shop_sales (page_id, character_id, character_name, item_name, quantity, total_cp) VALUES ($1, $2, $3, $4, $5, $6)',
      [s.page, c.id, c.name, s.item.name, quantity, total]);
    return { page: s.page, purseCp: c.purse_cp - total, message: `${c.name} bought ${what} for ${formatCoins(total)}. ${formatCoins(c.purse_cp - total)} left.` };
  });
  await replyPage(req, res, result.page, { message: result.message, purseCp: result.purseCp });
}));

// Everything below is for the GM only.
campaignWorld.use(requireGM);

// POST /tabs { name } or { starter: true }  ->  adds a tab, or the starter tabs to an empty world book
campaignWorld.post('/tabs', wrap(async (req, res) => {
  const { rows: count } = await query('SELECT count(*)::int AS n FROM world_tabs WHERE campaign_id = $1', [req.campaignId]);
  const names = req.body.starter === true ? STARTER_TABS : [requireText(req.body.name, 'Tab name', 40)];
  if (req.body.starter === true && count[0].n) throw new HttpError(409, 'This world book already has tabs');
  if (count[0].n + names.length > MAX_TABS) throw new HttpError(400, `A world book holds up to ${MAX_TABS} tabs`);
  const start = await nextPosition({ query }, 'world_tabs', 'campaign_id', req.campaignId);
  const { rows } = await query(
    `INSERT INTO world_tabs (campaign_id, name, position)
     SELECT $1, t.name, $3 + t.n - 1 FROM unnest($2::text[]) WITH ORDINALITY AS t(name, n) RETURNING id, name`,
    [req.campaignId, names, start]);
  res.status(201).json({ tabs: rows.map((t) => ({ ...t, pages: [] })) });
}));

// PATCH /tabs/:tabId { name?, move? }
campaignWorld.patch('/tabs/:tabId', wrap(async (req, res) => {
  const tab = await tabRow(req, req.params.tabId);
  if (req.body.name !== undefined) {
    await query('UPDATE world_tabs SET name = $1 WHERE id = $2', [requireText(req.body.name, 'Tab name', 40), tab.id]);
  }
  if (req.body.move !== undefined) await move({ query }, 'world_tabs', 'campaign_id', req.campaignId, tab.id, stepFrom(req.body.move));
  res.status(204).end();
}));

// DELETE /tabs/:tabId  ->  deletes the tab and every page in it
campaignWorld.delete('/tabs/:tabId', wrap(async (req, res) => {
  const tab = await tabRow(req, req.params.tabId);
  await transaction(async (client) => {
    await deleteNpcsOf(client, req.campaignId, 'tab_id = $2', [tab.id]);
    await client.query('DELETE FROM world_tabs WHERE id = $1', [tab.id]);
  });
  res.status(204).end();
}));

// POST /pages { tabId, title, kind }  ->  a new page with the starting sections for its kind (hidden from players)
campaignWorld.post('/pages', wrap(async (req, res) => {
  const tab = await tabRow(req, req.body.tabId);
  const kind = req.body.kind ?? 'page';
  if (!PAGE_KINDS[kind]) throw new HttpError(400, 'Unknown kind of page');
  const id = await transaction((client) => addPage(client, req.campaignId, tab.id, requireText(req.body.title, 'Title', 120), kind));
  await replyPage(req, res, id, {}, 201);
}));

// POST /npcs { a character build, tabId?, pageId? }  ->  an NPC made with the character creator
// It gets its own page in tabId, or joins the page pageId. NPCs are only ever seen by the GM, and never join the party.
campaignWorld.post('/npcs', wrap(async (req, res) => {
  const page = req.body.pageId != null ? await pageRow(req, req.body.pageId) : null;
  const tab = page ? null : await tabRow(req, req.body.tabId);
  const characterId = await createCharacter(req, null, req.campaignId);
  const pageId = await transaction(async (client) => {
    if (page) {
      if (page.character_id) await client.query('DELETE FROM characters WHERE id = $1 AND npc_of = $2', [page.character_id, req.campaignId]);
      await client.query("UPDATE world_pages SET character_id = $1, kind = 'npc' WHERE id = $2", [characterId, page.id]);
      return page.id;
    }
    return addPage(client, req.campaignId, tab.id, req.body.name.trim().slice(0, 120), 'npc', characterId);
  });
  await replyPage(req, res, pageId, { characterId }, 201);
}));

// PATCH /pages/:pageId { title?, kind?, visible?, tabId?, move? }
campaignWorld.patch('/pages/:pageId', wrap(async (req, res) => {
  const page = await pageRow(req);
  const b = req.body;
  if (b.kind !== undefined && !PAGE_KINDS[b.kind]) throw new HttpError(400, 'Unknown kind of page');
  if (b.visible !== undefined && typeof b.visible !== 'boolean') throw new HttpError(400, 'visible must be true or false');
  const tab = b.tabId !== undefined ? await tabRow(req, b.tabId) : null;
  await transaction(async (client) => {
    const title = b.title === undefined ? null : requireText(b.title, 'Title', 120);
    await client.query(
      `UPDATE world_pages SET title = coalesce($2, title), kind = coalesce($3, kind), visible = coalesce($4, visible) WHERE id = $1`,
      [page.id, title, b.kind ?? null, b.visible ?? null]);
    if (tab && tab.id !== page.tab_id) {
      await client.query('UPDATE world_pages SET tab_id = $1, position = $2 WHERE id = $3',
        [tab.id, await nextPosition(client, 'world_pages', 'tab_id', tab.id), page.id]);
    }
    if (b.move !== undefined) await move(client, 'world_pages', 'tab_id', page.tab_id, page.id, stepFrom(b.move));
  });
  await replyPage(req, res, page.id);
}));

// DELETE /pages/:pageId  ->  deletes the page, and its NPC's sheet if it has one
campaignWorld.delete('/pages/:pageId', wrap(async (req, res) => {
  const page = await pageRow(req);
  await transaction(async (client) => {
    await deleteNpcsOf(client, req.campaignId, 'id = $2', [page.id]);
    await client.query('DELETE FROM world_pages WHERE id = $1', [page.id]);
  });
  res.status(204).end();
}));

// POST /pages/:pageId/blocks { heading?, body?, visible? }  ->  adds a block of text at the end
campaignWorld.post('/pages/:pageId/blocks', wrap(async (req, res) => {
  const page = await pageRow(req);
  const { rows: count } = await query('SELECT count(*)::int AS n FROM world_blocks WHERE page_id = $1', [page.id]);
  if (count[0].n >= MAX_BLOCKS) throw new HttpError(400, `A page holds up to ${MAX_BLOCKS} blocks`);
  await query('INSERT INTO world_blocks (page_id, heading, body, visible, position) VALUES ($1, $2, $3, $4, $5)', [
    page.id, String(req.body.heading ?? '').slice(0, 120), String(req.body.body ?? '').slice(0, BODY_MAX),
    req.body.visible !== false, await nextPosition({ query }, 'world_blocks', 'page_id', page.id)]);
  await replyPage(req, res, page.id, {}, 201);
}));

/** The block in the URL, checked to be on a page in this campaign. */
async function blockRow(req) {
  const { rows } = await query(
    `SELECT b.* FROM world_blocks b JOIN world_pages p ON p.id = b.page_id WHERE b.id = $1 AND p.campaign_id = $2`,
    [idParam(req.params.blockId), req.campaignId]);
  if (!rows[0]) throw new HttpError(404, 'Block not found');
  return rows[0];
}

// PATCH /blocks/:blockId { heading?, body?, visible?, move? }
campaignWorld.patch('/blocks/:blockId', wrap(async (req, res) => {
  const block = await blockRow(req);
  const b = req.body;
  if (b.visible !== undefined && typeof b.visible !== 'boolean') throw new HttpError(400, 'visible must be true or false');
  if (typeof b.body === 'string' && b.body.length > BODY_MAX) throw new HttpError(400, `A block holds up to ${BODY_MAX} characters`);
  await transaction(async (client) => {
    await client.query(
      'UPDATE world_blocks SET heading = coalesce($2, heading), body = coalesce($3, body), visible = coalesce($4, visible) WHERE id = $1',
      [block.id, b.heading === undefined ? null : String(b.heading).slice(0, 120), b.body === undefined ? null : String(b.body), b.visible ?? null]);
    if (b.move !== undefined) await move(client, 'world_blocks', 'page_id', block.page_id, block.id, stepFrom(b.move));
  });
  await replyPage(req, res, block.page_id);
}));

// DELETE /blocks/:blockId
campaignWorld.delete('/blocks/:blockId', wrap(async (req, res) => {
  const block = await blockRow(req);
  await query('DELETE FROM world_blocks WHERE id = $1', [block.id]);
  await replyPage(req, res, block.page_id);
}));

// POST /pages/:pageId/links { toPageId, label? }  ->  says how this page relates to another, like "lives in"
campaignWorld.post('/pages/:pageId/links', wrap(async (req, res) => {
  const page = await pageRow(req);
  const other = await pageRow(req, req.body.toPageId);
  if (other.id === page.id) throw new HttpError(400, 'A page can’t be related to itself');
  const { rows: count } = await query('SELECT count(*)::int AS n FROM world_links WHERE from_page = $1 OR to_page = $1', [page.id]);
  if (count[0].n >= MAX_LINKS) throw new HttpError(400, `A page can have up to ${MAX_LINKS} related pages`);
  const { rows: already } = await query(
    'SELECT 1 FROM world_links WHERE (from_page = $1 AND to_page = $2) OR (from_page = $2 AND to_page = $1)', [page.id, other.id]);
  if (already[0]) throw new HttpError(409, `${page.title} and ${other.title} are already related`);
  await query('INSERT INTO world_links (from_page, to_page, label) VALUES ($1, $2, $3)',
    [page.id, other.id, String(req.body.label ?? '').trim().slice(0, 60)]);
  await replyPage(req, res, page.id, {}, 201);
}));

// DELETE /links/:linkId?page=<pageId>  ->  removes a relation, and sends back the page it was removed from
campaignWorld.delete('/links/:linkId', wrap(async (req, res) => {
  const { rows } = await query(
    `DELETE FROM world_links l USING world_pages p WHERE l.id = $1 AND p.id = l.from_page AND p.campaign_id = $2
     RETURNING l.from_page, l.to_page`, [idParam(req.params.linkId), req.campaignId]);
  if (!rows[0]) throw new HttpError(404, 'Relation not found');
  const from = Number(req.query.page) === rows[0].to_page ? rows[0].to_page : rows[0].from_page;
  await replyPage(req, res, from);
}));

// POST /pages/:pageId/stock { homebrewId | useId | equipmentKey | item, priceCp?, stock? }  ->  puts an item up for sale
// The shop keeps its own copy, so changing the library item later doesn't change what's already on the shelf.
campaignWorld.post('/pages/:pageId/stock', wrap(async (req, res) => {
  const page = await pageRow(req);
  if (page.kind !== 'shop') throw new HttpError(400, 'Only shop pages sell things');
  const { rows: count } = await query('SELECT count(*)::int AS n FROM shop_items WHERE page_id = $1', [page.id]);
  if (count[0].n >= MAX_STOCK) throw new HttpError(400, `A shop sells up to ${MAX_STOCK} different things`);
  const item = await itemFromRequest({ query }, req.campaignId, req.body);
  const price = req.body.priceCp == null ? item.priceCp ?? 0 : wholeIn(req.body.priceCp, 0, 100000000, 'Price must be 0 or more');
  const stock = req.body.stock == null || req.body.stock === '' ? null : wholeIn(req.body.stock, 0, 9999, 'Stock must be from 0 to 9,999, or blank for plenty');
  await query('INSERT INTO shop_items (page_id, item, price_cp, stock, position) VALUES ($1, $2, $3, $4, $5)',
    [page.id, JSON.stringify(item), price, stock, await nextPosition({ query }, 'shop_items', 'page_id', page.id)]);
  await replyPage(req, res, page.id, {}, 201);
}));

/** A shop item in this campaign, or 404. */
async function stockRow(req) {
  const { rows } = await query(
    'SELECT s.* FROM shop_items s JOIN world_pages p ON p.id = s.page_id WHERE s.id = $1 AND p.campaign_id = $2',
    [idParam(req.params.stockId), req.campaignId]);
  if (!rows[0]) throw new HttpError(404, 'That isn’t for sale here');
  return rows[0];
}

// PATCH /stock/:stockId { priceCp?, stock? }  ->  changes the price or how many are left (null for plenty)
campaignWorld.patch('/stock/:stockId', wrap(async (req, res) => {
  const s = await stockRow(req);
  const price = req.body.priceCp === undefined ? s.price_cp : wholeIn(req.body.priceCp, 0, 100000000, 'Price must be 0 or more');
  const stock = req.body.stock === undefined ? s.stock
    : req.body.stock === null || req.body.stock === '' ? null : wholeIn(req.body.stock, 0, 9999, 'Stock must be from 0 to 9,999, or blank for plenty');
  await query('UPDATE shop_items SET price_cp = $1, stock = $2 WHERE id = $3', [price, stock, s.id]);
  await replyPage(req, res, s.page_id);
}));

// DELETE /stock/:stockId  ->  takes it off the shelf
campaignWorld.delete('/stock/:stockId', wrap(async (req, res) => {
  const s = await stockRow(req);
  await query('DELETE FROM shop_items WHERE id = $1', [s.id]);
  await replyPage(req, res, s.page_id);
}));
