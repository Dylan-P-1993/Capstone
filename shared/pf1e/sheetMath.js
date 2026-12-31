// A number on the sheet with what made it, for right-clicking it (see client/src/sheet/math.js).

const sum = (list) => list.reduce((s, n) => s + n, 0);

/**
 * { total, parts: [[label, value]], note? }. Parts worth 0 are left out, and anything the parts miss shows as rest
 * (like a score that can't go below 0), so the sum always matches.
 */
export function shownMath(total, parts, note, rest = 'Other') {
  const kept = parts.filter(([, v]) => v);
  // Rounded, so pounds like 0.1 + 0.2 don't leave a tiny Other line.
  const off = Math.round((total - sum(kept.map(([, v]) => v))) * 1000) / 1000;
  return { total, parts: off ? [...kept, [rest, off]] : kept, ...(note && { note }) };
}

/** Where each worked-out number sits in a feature's rules text, with its math: [{ at, len, bonus, math }]. */
export const textMath = (numbers = []) => numbers.map((n) => ({
  at: n.at, len: n.len, bonus: Boolean(n.sign), math: shownMath(n.value, n.parts, n.die ? 'The number of dice.' : undefined),
}));
