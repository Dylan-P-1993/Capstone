import { Router } from 'express';
import { randomInt } from 'node:crypto';
import { query, transaction } from '../db/index.js';
import { HttpError, wrap, idParam, requireText } from '../lib/http.js';
import { requireUser, requireMember, requireGM } from '../middleware/auth.js';
import { loadCharacter } from '../lib/characterSheet.js';
import { syncCombat } from '../lib/combat.js';
import { giveItem, itemFromRequest } from '../lib/giveItem.js';
import { createCharacter } from './characters.js';
import { HAGGLE_SKILLS, PAGE_KINDS, STARTER_BLOCKS, STARTER_TABS, dealPrice, isDiscount, pageForPlayers } from '../../../shared/world.js';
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
  id: row.id, priceCp: row.price_cp, stock: row.stock, discount: row.discount, name: row.item.name, category: row.item.category,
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
    'SELECT id, tab_id, title, kind, visible, character_id, shop_discount, haggle FROM world_pages WHERE id = $1 AND campaign_id = $2', [pageId, campaignId]);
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
    const [items, sales, customers] = await Promise.all([
      query('SELECT * FROM shop_items WHERE page_id = $1 ORDER BY position, id', [p.id]),
      query(
        `SELECT id, character_name AS "characterName", item_name AS "itemName", quantity, total_cp AS "totalCp", discount, created_at AS "at"
         FROM shop_sales WHERE page_id = $1 ORDER BY id DESC LIMIT 50`, [p.id]),
      query(
        `SELECT s.character_id AS "characterId", c.name, s.discount, s.permanent FROM shop_customers s
         JOIN characters c ON c.id = s.character_id WHERE s.page_id = $1 ORDER BY lower(c.name)`, [p.id]),
    ]);
    page.shop = { discount: p.shop_discount, haggle: p.haggle, items: items.rows.map(stockFrom), sales: sales.rows, customers: customers.rows };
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

/** The character in the request, checked to be in this campaign's party and to be the user's own (or the GM's to act for). */
async function customerFor(req, db = { query }, lock = false) {
  const { rows } = await db.query(
    `SELECT id, name, user_id, campaign_id, purse_cp FROM characters WHERE id = $1${lock ? ' FOR UPDATE' : ''}`, [idParam(req.body?.characterId ?? req.query.characterId)]);
  const c = rows[0];
  if (!c || c.campaign_id !== req.campaignId || (c.user_id !== req.user.id && req.role !== 'gm')) {
    throw new HttpError(404, 'Pick one of your characters in this campaign');
  }
  return c;
}

/** A shop page players can use, or 404. */
async function shopRow(req, id) {
  const page = await pageRow(req, id);
  if (page.kind !== 'shop' || (!page.visible && req.role !== 'gm')) throw new HttpError(404, 'Page not found');
  return page;
}

/**
 * What everything in a shop costs one character: sales, their own discount and any haggle they've won,
 * plus how each haggle went. Returns { customer, deals: [{ stockId, priceCp, pct, off, haggle }] }.
 */
async function dealsFor(db, page, characterId) {
  const [items, customer, haggles] = await Promise.all([
    db.query('SELECT id, price_cp, discount FROM shop_items WHERE page_id = $1', [page.id]),
    db.query('SELECT discount, permanent FROM shop_customers WHERE page_id = $1 AND character_id = $2', [page.id, characterId]),
    db.query(
      `SELECT h.stock_id, h.skill, h.roll, h.total, h.dc, h.success, h.pct, h.used FROM shop_haggles h
       JOIN shop_items s ON s.id = h.stock_id WHERE s.page_id = $1 AND h.character_id = $2`, [page.id, characterId]),
  ]);
  const mine = customer.rows[0] ?? null;
  const tries = new Map(haggles.rows.map((h) => [h.stock_id, h]));
  return {
    customer: mine,
    deals: items.rows.map((i) => {
      const h = tries.get(i.id);
      const deal = dealPrice(i.price_cp, {
        item: i.discount, shop: page.shop_discount, customer: mine?.discount ?? 0, haggle: h?.success && !h.used ? h.pct : 0,
      });
      return { stockId: i.id, ...deal, haggle: h ? { skill: h.skill, roll: h.roll, total: h.total, dc: h.dc, success: h.success, pct: h.pct, used: h.used } : null };
    }),
  };
}

// GET /pages/:pageId/deals?characterId=  ->  { customer, deals }: what everything in a shop costs this character
campaignWorld.get('/pages/:pageId/deals', wrap(async (req, res) => {
  const page = await shopRow(req, req.params.pageId);
  const c = await customerFor(req);
  res.json(await dealsFor({ query }, page, c.id));
}));

// POST /stock/:stockId/haggle { characterId }  ->  rolls d20 + the character's skill against the shop's DC
// A success takes the shop's haggle discount off their next purchase of that item. One try each, until the GM resets it.
campaignWorld.post('/stock/:stockId/haggle', wrap(async (req, res) => {
  const { rows } = await query(
    'SELECT s.id, s.item, s.page_id FROM shop_items s JOIN world_pages p ON p.id = s.page_id WHERE s.id = $1 AND p.campaign_id = $2',
    [idParam(req.params.stockId), req.campaignId]);
  if (!rows[0]) throw new HttpError(404, 'That isn’t for sale here');
  const page = await shopRow(req, rows[0].page_id);
  if (!page.haggle) throw new HttpError(409, 'This shop doesn’t haggle');
  const c = await customerFor(req);
  const sheet = (await loadCharacter({ query }, c.id)).sheet;
  const bonus = sheet.skills.find((k) => k.name === page.haggle.skill)?.total ?? 0;
  const roll = randomInt(1, 21);
  const total = roll + bonus;
  const success = total >= page.haggle.dc;
  const { rowCount } = await query(
    `INSERT INTO shop_haggles (stock_id, character_id, skill, roll, total, dc, success, pct) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     ON CONFLICT DO NOTHING`, [rows[0].id, c.id, page.haggle.skill, roll, total, page.haggle.dc, success, page.haggle.pct]);
  if (!rowCount) throw new HttpError(409, `${c.name} has already haggled over ${rows[0].item.name}`);
  const sign = bonus < 0 ? '−' : '+';
  const outcome = success ? `Success! ${page.haggle.pct}% off ${rows[0].item.name}.` : 'No luck. The price stays.';
  const message = `${c.name} haggles with ${page.haggle.skill}: ${roll} ${sign} ${Math.abs(bonus)} = ${total} against DC ${page.haggle.dc}. ${outcome}`;
  res.json({ message, ...(await dealsFor({ query }, page, c.id)) });
}));

// POST /stock/:stockId/buy { characterId, quantity? }  ->  a player buys from a shop with their character's money
// The money comes off the character, the item goes on their sheet and the shop's stock goes down, all at once.
campaignWorld.post('/stock/:stockId/buy', wrap(async (req, res) => {
  const quantity = req.body.quantity == null ? 1 : wholeIn(req.body.quantity, 1, 99, 'Buy from 1 to 99 at a time');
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
    const c = await customerFor(req, client, true);
    const { rows: pages } = await client.query('SELECT id, shop_discount FROM world_pages WHERE id = $1', [s.page]);
    const { deals, customer } = await dealsFor(client, pages[0], c.id);
    const deal = deals.find((d) => d.stockId === s.id);
    const total = deal.priceCp * quantity;
    const what = `${quantity > 1 ? `${quantity} × ` : ''}${s.item.name}`;
    if (c.purse_cp < total) {
      throw new HttpError(409, `${c.name} has ${formatCoins(c.purse_cp)}, but ${what} costs ${formatCoins(total)}.`);
    }
    await client.query('UPDATE characters SET purse_cp = purse_cp - $1, updated_at = now() WHERE id = $2', [total, c.id]);
    if (s.stock !== null) await client.query('UPDATE shop_items SET stock = stock - $1 WHERE id = $2', [quantity, s.id]);
    await giveItem(client, c.id, s.item, { quantity });
    // Armor or a shield can go straight on, so a fight the buyer is in shows the new AC.
    await syncCombat(client, c.id);
    // A won haggle and a one-time discount are used up by this purchase.
    if (deal.haggle?.success && !deal.haggle.used) {
      await client.query('UPDATE shop_haggles SET used = true WHERE stock_id = $1 AND character_id = $2', [s.id, c.id]);
    }
    if (customer && !customer.permanent) await client.query('DELETE FROM shop_customers WHERE page_id = $1 AND character_id = $2', [s.page, c.id]);
    await client.query(
      'INSERT INTO shop_sales (page_id, character_id, character_name, item_name, quantity, total_cp, discount) VALUES ($1, $2, $3, $4, $5, $6, $7)',
      [s.page, c.id, c.name, s.item.name, quantity, total, deal.pct]);
    const off = deal.pct ? ` (${deal.pct}% off)` : '';
    return { page: s.page, characterId: c.id, purseCp: c.purse_cp - total, message: `${c.name} bought ${what} for ${formatCoins(total)}${off}. ${formatCoins(c.purse_cp - total)} left.` };
  });
  const page = await shopRow(req, result.page);
  await replyPage(req, res, result.page, { message: result.message, purseCp: result.purseCp, ...(await dealsFor({ query }, page, result.characterId)) });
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

/** A discount from the request: 0 for none, or 5% to 80% in steps of 5. */
const discountFrom = (value, { zero = true } = {}) => {
  const n = Number(value);
  if (!isDiscount(n, { zero })) throw new HttpError(400, `Discounts go from 5% to 80% in steps of 5${zero ? ', or 0 for none' : ''}`);
  return n;
};

// PATCH /pages/:pageId/shop { discount?, haggle? }  ->  a sale on the whole shop, and haggling ({ skill, dc, pct }, or null for none)
campaignWorld.patch('/pages/:pageId/shop', wrap(async (req, res) => {
  const page = await pageRow(req);
  if (page.kind !== 'shop') throw new HttpError(400, 'Only shop pages sell things');
  const discount = req.body.discount === undefined ? page.shop_discount : discountFrom(req.body.discount);
  let haggle = page.haggle;
  if (req.body.haggle !== undefined) {
    const h = req.body.haggle;
    if (h === null) haggle = null;
    else {
      if (!HAGGLE_SKILLS.includes(h?.skill)) throw new HttpError(400, `Haggling uses one of ${HAGGLE_SKILLS.join(', ')}`);
      haggle = { skill: h.skill, dc: wholeIn(h.dc, 1, 60, 'The DC must be from 1 to 60'), pct: discountFrom(h.pct, { zero: false }) };
    }
  }
  await query('UPDATE world_pages SET shop_discount = $1, haggle = $2 WHERE id = $3', [discount, haggle && JSON.stringify(haggle), page.id]);
  await replyPage(req, res, page.id);
}));

// PUT /pages/:pageId/customers/:characterId { discount, permanent }  ->  a discount for one character at this shop
// A permanent one lasts; otherwise it's used up on their next purchase here.
campaignWorld.put('/pages/:pageId/customers/:characterId', wrap(async (req, res) => {
  const page = await pageRow(req);
  if (page.kind !== 'shop') throw new HttpError(400, 'Only shop pages sell things');
  const { rows } = await query('SELECT id FROM characters WHERE id = $1 AND campaign_id = $2', [idParam(req.params.characterId), req.campaignId]);
  if (!rows[0]) throw new HttpError(404, 'That character isn’t in this campaign');
  await query(
    `INSERT INTO shop_customers (page_id, character_id, discount, permanent) VALUES ($1, $2, $3, $4)
     ON CONFLICT (page_id, character_id) DO UPDATE SET discount = $3, permanent = $4`,
    [page.id, rows[0].id, discountFrom(req.body.discount, { zero: false }), req.body.permanent === true]);
  await replyPage(req, res, page.id);
}));

// DELETE /pages/:pageId/customers/:characterId  ->  ends a character's discount here
campaignWorld.delete('/pages/:pageId/customers/:characterId', wrap(async (req, res) => {
  const page = await pageRow(req);
  await query('DELETE FROM shop_customers WHERE page_id = $1 AND character_id = $2', [page.id, idParam(req.params.characterId)]);
  await replyPage(req, res, page.id);
}));

// POST /pages/:pageId/haggles/reset  ->  lets everyone haggle over everything in this shop again
campaignWorld.post('/pages/:pageId/haggles/reset', wrap(async (req, res) => {
  const page = await pageRow(req);
  await query('DELETE FROM shop_haggles WHERE stock_id IN (SELECT id FROM shop_items WHERE page_id = $1)', [page.id]);
  await replyPage(req, res, page.id);
}));

// PATCH /stock/:stockId { priceCp?, stock?, discount? }  ->  changes the price, a sale on it, or how many are left (null for plenty)
campaignWorld.patch('/stock/:stockId', wrap(async (req, res) => {
  const s = await stockRow(req);
  const price = req.body.priceCp === undefined ? s.price_cp : wholeIn(req.body.priceCp, 0, 100000000, 'Price must be 0 or more');
  const stock = req.body.stock === undefined ? s.stock
    : req.body.stock === null || req.body.stock === '' ? null : wholeIn(req.body.stock, 0, 9999, 'Stock must be from 0 to 9,999, or blank for plenty');
  const discount = req.body.discount === undefined ? s.discount : discountFrom(req.body.discount);
  await query('UPDATE shop_items SET price_cp = $1, stock = $2, discount = $3 WHERE id = $4', [price, stock, discount, s.id]);
  await replyPage(req, res, s.page_id);
}));

// DELETE /stock/:stockId  ->  takes it off the shelf
campaignWorld.delete('/stock/:stockId', wrap(async (req, res) => {
  const s = await stockRow(req);
  await query('DELETE FROM shop_items WHERE id = $1', [s.id]);
  await replyPage(req, res, s.page_id);
}));
