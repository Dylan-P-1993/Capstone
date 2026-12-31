// A number on the sheet with what made it, for right-clicking it (see client/src/sheet/math.js).

const sum = (list) => list.reduce((s, n) => s + n, 0);

/**
 * { total, parts: [[label, value]], note? }. Parts worth 0 are left out, and anything the parts miss shows as rest
 * (like a score that can't go below 0), so the sum always matches.
 */
export function shownMath(total, parts, note, rest = 'Other') {
  const kept = parts.filter(([, v]) => v);
  const off = total - sum(kept.map(([, v]) => v));
  return { total, parts: off ? [...kept, [rest, off]] : kept, ...(note && { note }) };
}
