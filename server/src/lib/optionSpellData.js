// The bonus spells of every bloodline, mystery, domain, patron and discipline, read from data/pf1e-option-spells.json.
import { readFileSync } from 'node:fs';
import { readSpellList } from '../../../shared/pf1e/archetypeSpells.js';

export const OPTION_DATA = JSON.parse(readFileSync(new URL('../../data/pf1e-option-spells.json', import.meta.url), 'utf8'));

/** The last part of an id: "pf1e:crb:classes/wizard#air-school" -> "air-school". */
export const slug = (id) => String(id ?? '').split(/[/#]/).pop();
/** A name the way ids are written: "Hag's Calling" -> "hags-calling". */
export const nameSlug = (s) => String(s ?? '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** One option's bonus spells: [{ level, name, note? }]. */
export const optionSpells = (id) => (OPTION_DATA.options[id] || []).flatMap((at, i) => [].concat(at ?? []).map((s) => {
  const [name, note] = s.split('|');
  return { level: i + 1, name, ...(note && { note }) };
}));

/** Spells written as a list, or named by an option like "domain:Luck Domain" or "mystery:Ancestor, Time". */
export function writtenSpells(text) {
  const m = /^(domain|mystery):(.*)$/.exec(text || '');
  if (!m) return readSpellList(text);
  const bare = (s) => s.replace(/-(sub)?domain$/, '');
  const kind = m[1] === 'domain' ? /domain|classes\/cleric/ : /oracle/;
  return m[2].split(',').flatMap((n) => {
    const id = Object.keys(OPTION_DATA.options).find((k) => kind.test(k) && !/druid/.test(k) && bare(slug(k)) === bare(nameSlug(n)));
    return id ? optionSpells(id) : [];
  });
}
