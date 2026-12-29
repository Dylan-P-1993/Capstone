// Reads every class archetype in the rules library: its features, the level each comes at, and which class features
// it replaces. Older books keep each feature in its own entry, linked from the archetype; newer ones write them inline
// under headings. Some archetypes only have an introduction, so they're listed with no features to swap.
import { readFeature } from '../../../shared/pf1e/featureEffects.js';

const ENTITIES = { amp: '&', nbsp: ' ', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', times: '×' };
export const plain = (html) => String(html || '')
  .replace(/<strike>[\s\S]*?<\/strike>/g, '')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&([a-z]+);/g, (m, n) => ENTITIES[n] ?? m)
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/\s+/g, ' ')
  // Tags taken out leave a space before commas and full stops.
  .replace(/\s+([,.;:!?)\]])/g, '$1')
  .trim();

/**
 * The level a feature comes at, from its first sentence: "At 3rd level, ..." -> 3, or null for 1st level.
 * "+1d6 at 3rd level and every two levels thereafter" is how it grows, not when it starts.
 */
export function levelOf(text) {
  const first = String(text).split(/(?<=\.)\s+(?=[A-Z])/)[0];
  const m = /\b(?:at|beginning at|starting at|upon reaching) (\d+)(?:st|nd|rd|th) level(?!,? and every| and every)/i.exec(first);
  return m && !/\bthereafter\b/i.test(first.slice(m.index, m.index + 80)) ? Number(m[1]) : null;
}

/**
 * The class features a feature's text says it replaces: "This ability replaces armor training 1, 2, 3, and 4"
 * -> ['armor training 1', 'armor training 2', 'armor training 3', 'armor training 4'].
 */
export function replacesOf(text) {
  const out = [];
  for (const m of String(text).matchAll(/\b(?:replaces?|replacing)\s+([^.;]+?)(?:\.|;|$)/gi)) {
    const words = m[1].replace(/\b(the|class features?|abilit(?:y|ies)|feature)\b/gi, ' ').replace(/\s+/g, ' ').trim();
    let base = '';
    for (const part of words.split(/,\s*(?:and\s+)?|\s+and\s+/)) {
      // "a samurai's mount" -> "mount".
      let p = part.trim().toLowerCase().replace(/[’‘]/g, "'").replace(/^(the|an?)\s+/, '').replace(/^[a-z]+'s\s+/, '');
      // "armor training 1, 2 and 3": the numbers after the first belong to the same feature.
      if (/^\d+$/.test(p) && base) p = `${base} ${p}`;
      const ranked = /^(.*?)\s+\d+$/.exec(p);
      if (ranked) base = ranked[1];
      if (p && p.length < 60 && !/^\d/.test(p)) out.push(p);
    }
  }
  return [...new Set(out)];
}

/** The class an archetype belongs to, from where it sits in the rules library, as a slug like "fighter". */
// Ultimate Combat's ids read "class-archetypes/fighter/fighter-archetypes/...", so the last match is the class.
export function classSlug(id) {
  return [...id.matchAll(/\/([a-z-]+)-archetypes\//g)].pop()?.[1] || /:archetypes\/([a-z-]+)\//.exec(id)?.[1] || null;
}

// Archetypes filed under the wrong class in the rules library.
const MOVED = { 'pf1e:uc:rules/class-archetypes/paladin/paladin-archetypes/knight-of-the-sepulcher': 'antipaladin' };
// Unchained classes with no archetypes of their own take the original class's (Pathfinder Unchained allows most).
const SHARES = { 'barbarian-unchained': 'barbarian', 'rogue-unchained': 'rogue' };

let cache = null;

/** Drops the saved archetypes, after new ones are loaded. */
export function forgetArchetypes() {
  cache = null;
}

/** Every archetype, grouped by class id: { classId: [{ id, name, book, summary, features: [{ name, level, replaces, id? }] }] }. */
export async function archetypesByClass(db, classes) {
  if (cache) return cache;
  const { rows } = await db.query(
    "SELECT id, kind, name, source_book, body_html FROM rule_entries WHERE id LIKE '%archetypes/%' OR kind = 'archetype'");
  const byId = new Map(rows.map((r) => [r.id, r]));
  const classBySlug = Object.fromEntries(classes.map((c) => [c.id.split('/').pop(), c.id]));
  const out = {};
  for (const a of rows.filter((r) => r.kind === 'archetype' && !/archetypes\/(companion|familiar)\//.test(r.id))) {
    const classId = classBySlug[MOVED[a.id] || classSlug(a.id)];
    if (!classId) continue;
    // Features linked from the archetype, its own child entries, or headings in its text.
    const linked = [...a.body_html.matchAll(/data-entry-id="([^"]+)"/g)].map((m) => byId.get(m[1])).filter(Boolean);
    const depth = a.id.split('/').length + 1;
    const kids = linked.length ? linked : rows.filter((r) => r.id.startsWith(`${a.id}/`) && r.id.split('/').length === depth);
    let features = kids.map((k) => ({ name: k.name, text: plain(k.body_html), id: k.id }));
    if (!features.length) {
      features = a.body_html.split(/<h4[^>]*>/).slice(1).map((part) => {
        const [heading, rest = ''] = part.split(/<\/h4>/);
        return { name: plain(heading), text: plain(rest) };
      });
    }
    const intro = plain(a.body_html.split(/<h[34]|<p class="see-entry"|<div/)[0]);
    (out[classId] ||= []).push({
      id: a.id, name: a.name, book: a.source_book,
      summary: intro.length > 240 ? `${intro.slice(0, 230).replace(/\s+\S*$/, '')}…` : intro,
      features: features.filter((f) => f.name).map((f) => ({
        name: f.name.replace(/\s*\((Ex|Su|Sp)\)\s*$/, ''), level: levelOf(f.text), replaces: replacesOf(f.text), ...(f.id && { id: f.id }),
        // What it does to the sheet, read from its rules text (see shared/pf1e/featureEffects.js).
        fx: readFeature(f.text, f.name),
      })),
    });
  }
  for (const [classId, list] of Object.entries(out)) {
    // The same archetype can be in two books' data: keep the copy with the most features.
    const best = new Map();
    for (const a of list) {
      const key = a.name.toLowerCase();
      if (!best.has(key) || a.features.length > best.get(key).features.length) best.set(key, a);
    }
    out[classId] = [...best.values()].sort((x, y) => x.name.localeCompare(y.name));
  }
  for (const [slug, from] of Object.entries(SHARES)) {
    if (classBySlug[slug] && !out[classBySlug[slug]]?.length) out[classBySlug[slug]] = out[classBySlug[from]] || [];
  }
  cache = out;
  return cache;
}
