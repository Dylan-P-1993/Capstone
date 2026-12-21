// Fills in each page's title and description before it's sent, so search engines and link previews see them.
// Rule pages also carry the rule's text, which the app replaces as soon as it starts.
import { readFile } from 'node:fs/promises';
import { query } from '../db/index.js';
import { appUrl } from './http.js';

const SITE = 'Grimoire';
const HOME_TITLE = 'Grimoire: Pathfinder 1e character sheets, encounter builder and rules';
const HOME_TEXT = 'A table companion for Pathfinder 1st Edition. Character sheets that do the math, a live initiative '
  + 'tracker your players follow on their phones, an encounter builder, and 28,000 rules to search. Free for players.';

// Pages that are the same for everyone.
const FIXED = {
  '/': { title: HOME_TITLE, description: HOME_TEXT },
  '/rules': {
    title: `Pathfinder 1e rules library: spells, feats, classes and monsters · ${SITE}`,
    description: 'Search over 28,000 Pathfinder 1st Edition rules: spells, feats, classes, races, items and monsters.',
  },
  '/privacy': { title: `Privacy policy · ${SITE}`, description: 'What Grimoire collects, who it shares it with, and how to delete it.' },
  '/terms': { title: `Terms of service · ${SITE}`, description: 'The rules for using Grimoire and paying for a GM plan.' },
  '/tools': {
    title: `Free Pathfinder 1e tools: encounter and point-buy calculators · ${SITE}`,
    description: 'Free Pathfinder 1st Edition calculators for GMs and players. No account needed.',
  },
  '/tools/encounter': {
    title: `Pathfinder 1e encounter calculator: XP, CR and difficulty · ${SITE}`,
    description: 'Work out a Pathfinder 1st Edition fight’s total XP, CR and difficulty for your party, and the XP each character earns.',
  },
  '/tools/point-buy': {
    title: `Pathfinder 1e point-buy calculator · ${SITE}`,
    description: 'Spend 10, 15, 20 or 25 points on Pathfinder 1st Edition ability scores, with racial adjustments and modifiers.',
  },
  '/register': { title: `Sign up · ${SITE}`, description: HOME_TEXT },
  '/login': { title: `Log in · ${SITE}`, description: HOME_TEXT },
};

/** Makes text safe to put inside HTML. */
export const escapeHtml = (text) => String(text)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The words of some HTML, without tags, cut to about this many characters. */
export function plainText(html, max = 160) {
  const text = String(html).replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ').trim();
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).replace(/\s+\S*$/, '')}…`;
}

const KIND_WORDS = { creature: 'monster', rule: 'rule', class: 'class', race: 'race', spell: 'spell', feat: 'feat', item: 'item' };

/** The title, description and text of one rule's page, or null if there's no such rule. */
async function rulePage(id) {
  const { rows } = await query(
    'SELECT name, kind, source_book, summary, body_html, attribution FROM rule_entries WHERE id = $1 AND owner_id IS NULL',
    [id],
  );
  const e = rows[0];
  if (!e) return null;
  const kind = KIND_WORDS[e.kind] ?? e.kind;
  return {
    title: `${e.name} (${kind}) · Pathfinder 1e rules · ${SITE}`,
    description: plainText(e.summary || e.body_html),
    body: `<article class="prerendered"><h1>${escapeHtml(e.name)}</h1>`
      + `<p>${escapeHtml(kind)} · ${escapeHtml(e.source_book)}</p>${e.body_html}`
      + `<p><small>${escapeHtml(e.attribution)}</small></p></article>`,
  };
}

/** What to fill in for an address: title, description, optional text, and whether it exists (404 if not). */
export async function pageFor(pathname) {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (FIXED[path]) return FIXED[path];
  const rule = path.match(/^\/rules\/entry\/(.+)$/);
  if (rule) {
    let id;
    try {
      id = decodeURIComponent(rule[1]);
    } catch {
      return { missing: true };
    }
    return (await rulePage(id)) ?? { missing: true };
  }
  return {};
}

/** Cloudflare's cookie-free visit counter, once CF_ANALYTICS_TOKEN is set. */
function analytics() {
  const token = process.env.CF_ANALYTICS_TOKEN;
  if (!token || !/^[\w-]+$/.test(token)) return '';
  return `\n    <script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token": "${token}", "spa": true}'></script>`;
}

let shell;
/** The built app page, read once. */
const loadShell = async (file) => (shell ??= await readFile(file, 'utf8'));

/** The app page with this address's title, description and link preview filled in. */
export async function renderPage(file, pathname) {
  const html = await loadShell(file);
  const page = await pageFor(pathname);
  if (!page.title) return { html: html.replace('</head>', () => `${analytics()}\n  </head>`), status: page.missing ? 404 : 200 };
  const url = `${appUrl()}${pathname === '/' ? '' : pathname}`;
  const head = [
    `<title>${escapeHtml(page.title)}</title>`,
    `<meta name="description" content="${escapeHtml(page.description)}" />`,
    `<link rel="canonical" href="${escapeHtml(url || '/')}" />`,
    `<meta property="og:site_name" content="${SITE}" />`,
    `<meta property="og:title" content="${escapeHtml(page.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(page.description)}" />`,
    `<meta property="og:url" content="${escapeHtml(url || '/')}" />`,
    '<meta property="og:type" content="website" />',
  ].join('\n    ');
  let out = html
    .replace(/<title>[^<]*<\/title>/, () => head + analytics())
    .replace(/<meta name="description"[^>]*>\s*/, '');
  if (page.body) out = out.replace('<div id="root"></div>', () => `<div id="root">${page.body}</div>`);
  return { html: out, status: 200, prerendered: Boolean(page.body) };
}

let sitemap = { xml: null, at: 0 };
/** Every public address, for search engines. Rebuilt at most once a day. */
export async function sitemapXml() {
  if (sitemap.xml && Date.now() - sitemap.at < 24 * 60 * 60 * 1000) return sitemap.xml;
  const { rows } = await query('SELECT id FROM rule_entries WHERE owner_id IS NULL ORDER BY id');
  const base = appUrl();
  const paths = ['/', '/rules', '/tools', '/tools/encounter', '/tools/point-buy', '/privacy', '/terms',
    ...rows.map((r) => `/rules/entry/${r.id}`)];
  const urls = paths.map((p) => `<url><loc>${escapeHtml(encodeURI(`${base}${p}`))}</loc></url>`);
  sitemap = {
    xml: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`,
    at: Date.now(),
  };
  return sitemap.xml;
}
