import express from 'express';
import compression from 'compression';
import cors from 'cors';
import morgan from 'morgan';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import authRouter from './routes/auth.js';
import campaignsRouter from './routes/campaigns.js';
import rulesRouter from './routes/rules.js';
import bookmarksRouter from './routes/bookmarks.js';
import homebrewRouter from './routes/homebrew.js';
import billingRouter, { stripeWebhook } from './routes/billing.js';
import { renderPage, sitemapXml } from './lib/pages.js';
import clientErrorsRouter from './routes/clientErrors.js';
import { appUrl, wrap } from './lib/http.js';
import { campaignCharacters, characters } from './routes/characters.js';
import { campaignEncounters, encounters, combatants, conditions } from './routes/encounters.js';
import { campaignNotes, personalNotes } from './routes/notes.js';
import { campaignMaps } from './routes/maps.js';
import { campaignItems } from './routes/items.js';
import { campaignWorld } from './routes/world.js';
import { query } from './db/index.js';

const app = express();
const clientDist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');

// On Render the app sits behind its proxy, so the visitor's address is the last one the proxy adds. Behind a second
// proxy as well (like Cloudflare's orange cloud), set TRUST_PROXY=2.
if (process.env.RENDER || process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY) || 1);
if (process.env.NODE_ENV !== 'test') app.use(morgan('dev'));
// Browser safety settings: no guessing file types, no showing the site inside another site's frame, no camera or
// microphone, and HTTPS only once a visit has used it.
app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  });
  if (req.secure) res.set('Strict-Transport-Security', 'max-age=15552000');
  next();
});
// With a domain of its own, the Render address sends pages there, so search engines and AdSense see one site.
app.use((req, res, next) => {
  const own = process.env.APP_URL;
  if (!own || req.method !== 'GET' || req.path.startsWith('/api/') || !req.hostname?.endsWith('.onrender.com')) return next();
  // APP_URL left on the Render address itself mustn't send pages round in a circle.
  if (own.includes(`//${req.hostname}`)) return next();
  res.redirect(301, `${own.replace(/\/$/, '')}${req.originalUrl}`);
});
// Zips answers, so big ones like the creator's classes and archetypes load fast.
app.use(compression());
if (process.env.CLIENT_ORIGIN) app.use(cors({ origin: process.env.CLIENT_ORIGIN }));
// Stripe's signature covers the exact bytes it sent, so this one route skips the JSON parser.
app.post('/api/billing/webhook', express.raw({ type: 'application/json', limit: '1mb' }), stripeWebhook);
app.use(express.json({ limit: '100kb' }));
// The browser must never reuse an old API answer. A saved copy of the running fight made an ended fight look running again.
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

// Render checks this before sending visitors to a new deploy; it fails if the database can't be reached.
app.get('/api/health', wrap(async (req, res) => {
  await query('SELECT 1');
  res.json({ ok: true });
}));
app.use('/api/auth', authRouter);
app.use('/api/campaigns/:campaignId/characters', campaignCharacters);
app.use('/api/campaigns/:campaignId/encounters', campaignEncounters);
app.use('/api/campaigns/:campaignId/notes', campaignNotes);
app.use('/api/campaigns/:campaignId/maps', campaignMaps);
app.use('/api/campaigns/:campaignId/items', campaignItems);
app.use('/api/campaigns/:campaignId/world', campaignWorld);
app.use('/api/campaigns', campaignsRouter);
app.use('/api/characters', characters);
app.use('/api/encounters', encounters);
app.use('/api/combatants', combatants);
app.use('/api/conditions', conditions);
app.use('/api/notes', personalNotes);
app.use('/api/rules', rulesRouter);
app.use('/api/bookmarks', bookmarksRouter);
app.use('/api/homebrew', homebrewRouter);
app.use('/api/billing', billingRouter);
app.use('/api/client-errors', clientErrorsRouter);
app.use('/api', (req, res) => res.status(404).json({ error: 'No such API route' }));

// Google AdSense checks this file to confirm the site's ads are really ours.
app.get('/ads.txt', (req, res) => {
  const publisher = process.env.ADSENSE_CLIENT?.replace(/^ca-/, '');
  if (!publisher) return res.status(404).type('text').send('');
  res.type('text').send(`google.com, ${publisher}, DIRECT, f08c47fec0942fa0\n`);
});

// Tells search engines what to read: the front page, the rules library and the public pages, not anyone's book.
app.get('/robots.txt', (req, res) => {
  res.type('text').send([
    'User-agent: *', 'Disallow: /api/', 'Disallow: /play', 'Disallow: /gm', 'Disallow: /campaigns', '',
    `Sitemap: ${appUrl()}/sitemap.xml`, '',
  ].join('\n'));
});
app.get('/sitemap.xml', wrap(async (req, res) => {
  res.type('application/xml').send(await sitemapXml());
}));

// When deployed, Express also serves the built React app.
if (existsSync(clientDist)) {
  // index: false sends the front page through renderPage too, so it gets its title and description.
  app.use(express.static(clientDist, { index: false }));
  app.get('*', wrap(async (req, res) => {
    const page = await renderPage(path.join(clientDist, 'index.html'), req.path);
    // The service worker shouldn't keep a page that has one rule's text in it as its copy of the app.
    if (page.prerendered) res.set('X-Grimoire-Prerendered', '1');
    res.status(page.status).type('html').send(page.html);
  }));
}

// Turns thrown errors and database errors into JSON error responses.
const UNIQUE_MESSAGES = {
  users_username_key: 'That username is taken',
  users_username_lower_key: 'That username is taken',
  users_email_key: 'An account with that email already exists. Log in, or reset the password if you’ve forgotten it',
};
// Express only treats this as an error handler if it takes all four arguments, so `next` stays.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
  if (err.code === '23505') return res.status(409).json({ error: UNIQUE_MESSAGES[err.constraint] || 'That already exists' });
  if (err.code === '23503') return res.status(400).json({ error: 'That refers to something that doesn’t exist' });
  if (err.code === '23514' || err.code === '22001') return res.status(400).json({ error: 'A value is out of range' });
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Something went wrong on our end' : err.message });
});

export default app;
