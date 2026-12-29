// Reads a class's own features: the rules entry each one has, or else its heading in the class's rules page.
// The class table gives the names and the level each comes at. Long lists of options are cut short, since they're picked.
import { levelOf, plain } from './archetypes.js';
import { readFeature } from '../../../shared/pf1e/featureEffects.js';

// Table rows that aren't abilities to work out, like proficiencies, spellcasting and class skills.
const SKIP = /proficienc|^(spells?$|spell casting|spellcasting|cantrips|orisons|knacks|class skills|skill ranks|ex-|code of conduct|associates|alignment)|:/i;

/**
 * A feature name as a key: "Challenge 1/day" and "Challenge (Ex)" -> "challenge", "Summon Monster I" -> "summon monster",
 * "2nd inspiring command" -> "inspiring command", "Blindsense 30 ft." -> "blindsense".
 */
export const featureNameKey = (name) => String(name).toLowerCase().replace(/[’‘]/g, "'").replace(/\s*\((ex|su|sp)[^)]*\)/g, '')
  .replace(/^(\d+(st|nd|rd|th)|[+−-]\d+) /, '').replace(/\s+\d+ ft\.?$/, '')
  .replace(/\s+(\d+\/day|[+−-]?\d+(d\d+)?(\/[\w—-]+)?|[ivx]+|\(.*\))$/g, '').replace(/\s+/g, ' ').trim();
const slugOf = (name) => featureNameKey(name).replace(/'/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// The longest text kept for a feature; past that it's usually a list of options to pick from.
const MOST = 1500;
/** Paragraphs as plain text, stopping once the text is long enough. */
function shortParagraphs(html) {
  const out = [];
  let size = 0;
  // An FAQ box from the editors (a question, its answer and a [Source] link) isn't the rule itself.
  const rule = String(html).replace(/<p>\s*Editor[’']s Note\s*<\/p>[\s\S]*?\[Source\]\s*<\/p>/gi, '');
  for (const p of rule.split(/<\/p>|<br\s*\/?>|<\/li>/i).map((x) => plain(x).replace(/^\*\s+/, '')).filter(Boolean)) {
    if (size && size + p.length > MOST) return `${out.join(' ')} …`;
    out.push(p);
    size += p.length;
  }
  return out.join(' ');
}

/** Each heading's text in the class page from "Class Features" on: { key: { name, text } }. */
function pageSections(html) {
  const start = String(html || '').search(/<h3[^>]*>\s*Class Features\s*<\/h3>/i);
  if (start < 0) return {};
  const rest = html.slice(start).split(/<h2[^>]*>/)[0].replace(/<table[\s\S]*?<\/table>/g, ' ');
  const out = {};
  for (const part of rest.split(/<h4[^>]*>/).slice(1)) {
    const [heading, body = ''] = part.split(/<\/h4>/);
    const name = plain(heading).replace(/\s*\((Ex|Su|Sp)[^)]*\)\s*$/, '');
    const k = featureNameKey(name);
    if (k && !out[k]) out[k] = { name, html: body.split(/<h[3-6][^>]*>/)[0] };
  }
  return out;
}

/**
 * A class's own features: [{ name, level, text, id? }]. cls is { id, body_html, data } and entries are the rules
 * library's class-feature entries { id, name, body_html }.
 */
export function classFeatureList(cls, entries = []) {
  const table = cls.data?.progression?.features || [];
  const slug = cls.id.split('/').pop().replace(/^(\w+)-unchained$/, 'unchained-$1');
  const book = cls.id.split(':')[1];
  const own = entries.filter((e) => e.id.includes(`:class-features/${slug}/`) || e.id.startsWith(`${cls.id}/class-features/`))
    .sort((a, b) => (b.id.split(':')[1] === book) - (a.id.split(':')[1] === book));
  const sections = pageSections(cls.body_html);
  // Each feature once, at the first level it comes.
  const first = new Map();
  for (const f of table) {
    const k = featureNameKey(f.name);
    if (!k || SKIP.test(f.name) || SKIP.test(k)) continue;
    if (!first.has(k) || Number(f.level) < first.get(k).level) first.set(k, { name: f.name, level: Number(f.level) || 1 });
  }
  const out = [];
  for (const [k, f] of first) {
    // Its own entry by id first, then its heading in the class page, then an entry with the same name, since
    // archetypes' entries can share a feature's name.
    const section = sections[k] || sections[`${k}s`] || sections[k.replace(/s$/, '')];
    const entry = own.find((e) => e.id.endsWith(`/${slugOf(f.name)}`)) || (!section && own.find((e) => featureNameKey(e.name) === k));
    const text = entry ? shortParagraphs(entry.body_html) : section ? shortParagraphs(section.html) : '';
    if (!text) continue;
    const name = (section?.name || entry?.name || f.name).replace(/\s*\((Ex|Su|Sp)[^)]*\)\s*$/, '');
    out.push({ name, level: f.level || levelOf(text) || 1, text, ...(entry && { id: entry.id }) });
  }
  return out;
}

/** Every class's own features with what they say worked out (see featureEffects.js): { classId: [{ name, level, id?, fx }] }. */
export async function baseFeaturesByClass(db, classIds) {
  const { rows: pages } = await db.query('SELECT id, body_html, data FROM rule_entries WHERE id = ANY($1)', [classIds]);
  const { rows: entries } = await db.query("SELECT id, name, body_html FROM rule_entries WHERE kind = 'class-feature' OR (kind = 'ability' AND id LIKE '%/class-features/%')");
  return Object.fromEntries(pages.map((p) => [p.id, classFeatureList(p, entries).map(({ text, ...f }) => {
    // Only the text is kept: the class's numbers come from classFeatures.js, which is written by hand.
    const { lines, vals } = readFeature(text, f.name);
    return { ...f, fx: { lines, vals } };
  })]));
}
