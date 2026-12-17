// Reads a class's spells-per-day table out of its rules page, for classes the library stores no table for.

const ORDINAL = /^(\d+)(st|nd|rd|th)$/;
const cellText = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&mdash;/g, '—').replace(/\s+/g, ' ').trim();
const rowsOf = (table) => [...table.matchAll(/<tr[\s\S]*?<\/tr>/g)].map((r) =>
  [...r[0].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/g)].map((c) => cellText(c[1])));

/**
 * Finds the table with a "Spells per Day" column group and returns it the way the library stores tables:
 * { "1": ["2", "—", ...], ... } keyed by class level, one cell per spell level. Null if there isn't one.
 */
export function spellTableFromHtml(html = '') {
  for (const table of html.match(/<table[\s\S]*?<\/table>/g) || []) {
    if (!/spells per day/i.test(table)) continue;
    const rows = rowsOf(table);
    // The header row that names the spell levels: "1st 2nd 3rd ..." or "0 1st 2nd ...".
    const head = rows.find((r) => r.filter((c) => ORDINAL.test(c) || c === '0' || c === '0th').length >= 4);
    if (!head) continue;
    const width = head.filter((c) => ORDINAL.test(c) || c === '0' || c === '0th').length;
    const out = {};
    for (const r of rows) {
      const level = ORDINAL.exec(r[0] || '');
      if (!level || r.length < width + 1) continue;
      const cells = r.slice(-width).map((c) => (/^\d+$/.test(c) ? c : '—'));
      out[Number(level[1])] = cells;
    }
    if (Object.keys(out).length >= 20) return out;
  }
  return null;
}
