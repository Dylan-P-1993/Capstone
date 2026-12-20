// Reads every class archetype in the rules library: its features, the level each comes at, and which class features
// it replaces. Older books keep each feature in its own entry, linked from the archetype; newer ones write them inline
// under headings. Some archetypes only have an introduction, so they're listed with no features to swap.
const ENTITIES = { amp: '&', nbsp: ' ', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', times: '×' };
const plain = (html) => String(html || '')
  .replace(/<strike>[\s\S]*?<\/strike>/g, '')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&([a-z]+);/g, (m, n) => ENTITIES[n] ?? m)
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/\s+/g, ' ')
  .trim();

/** "At 3rd level, ..." -> 3, or null. */
const levelOf = (text) => Number(/\bat (\d+)(?:st|nd|rd|th) level/i.exec(text)?.[1]) || null;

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
      let p = part.trim().toLowerCase().replace(/^the /, '').replace(/[’‘]/g, "'");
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
function classSlug(id) {
  return /\/([a-z-]+)-archetypes\//.exec(id)?.[1] || /:archetypes\/([a-z-]+)\//.exec(id)?.[1] || null;
}

let cache = null;

/** Every archetype, grouped by class id: { classId: [{ id, name, book, summary, features: [{ name, level, replaces, id? }] }] }. */
export async function archetypesByClass(db, classes) {
  if (cache) return cache;
  const { rows } = await db.query(
    "SELECT id, kind, name, source_book, body_html FROM rule_entries WHERE id LIKE '%archetypes/%' OR kind = 'archetype'");
  const byId = new Map(rows.map((r) => [r.id, r]));
  const classBySlug = Object.fromEntries(classes.map((c) => [c.id.split('/').pop(), c.id]));
  const out = {};
  for (const a of rows.filter((r) => r.kind === 'archetype' && !/archetypes\/(companion|familiar)\//.test(r.id))) {
    const classId = classBySlug[classSlug(a.id)];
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
      })),
    });
  }
  for (const list of Object.values(out)) list.sort((x, y) => x.name.localeCompare(y.name));
  cache = out;
  return cache;
}
