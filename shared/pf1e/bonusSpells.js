// Puts the spells a character is given (by a bloodline, domain, patron, curse or feat) in with the ones picked, and works
// out which slots each can use. The server finds the spells (server/src/lib/spellGrants.js); this is only the math.

const CLASS_OF = (id) => String(id ?? '').split('/').pop();

/** The id of a given spell with no row of its own yet: its level and library id. */
export const grantKey = (level, spellId) => `${level}~${spellId}`;

/**
 * One class's spells at one level: the picked ones and the given ones together, each once. A given spell keeps the
 * prepared and cast counts of its row, if it has one. It's marked given, since it can't be taken off. Rows left from a
 * pick that's gone are dropped.
 */
export function spellsAt(classId, level, spellbook = [], grants = null) {
  const rows = spellbook.filter((s) => s.classId === classId && s.level === level);
  const given = (grants?.spells || []).filter((g) => g.level === level);
  const out = rows.filter((r) => r.source !== 'granted').map((r) => {
    const g = given.find((x) => x.spellId === r.spellId);
    return g ? { ...r, granted: g.from, note: g.note, slot: r.slot || (g.slot === 'domain' ? 'any' : g.slot) } : r;
  });
  for (const g of given) {
    const same = out.find((s) => s.spellId === g.spellId);
    if (same) {
      // Two sources of one spell are both named.
      if (!String(same.granted).includes(g.from)) same.granted = `${same.granted} and ${g.from}`;
      if (g.slot !== same.slot) same.slot = same.slot === undefined && g.slot === undefined ? undefined : 'any';
      continue;
    }
    const row = rows.find((r) => r.source === 'granted' && r.spellId === g.spellId);
    out.push({ ...g, classId, granted: g.from, given: true, id: row?.id ?? grantKey(level, g.spellId), prepared: row?.prepared || 0, cast: row?.cast || 0 });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

/** How many slots a level's prepared copies fill. A spell of an opposition school takes two. */
export const slotsFilled = (spells) => spells.reduce((n, s) => n + s.prepared * (s.cost || 1), 0);

/**
 * Why a level can't hold its prepared spells, or null. Domain and school slots take only their own spells; a domain
 * spell that isn't on the class's list (slot 'domain') goes only in those, and one marked 'any' goes in either.
 */
export function prepareProblem({ perDay, domain }, spells, slotWord = 'domain') {
  const sum = (test) => slotsFilled(spells.filter(test));
  if (slotsFilled(spells) > perDay + domain) return `only ${perDay + domain} slot${perDay + domain === 1 ? '' : 's'} at this level`;
  if (sum((s) => s.slot === 'domain') > domain) return `this ${slotWord} spell only goes in a ${slotWord} slot`;
  if (sum((s) => !s.slot) > perDay) return `the last slot only takes a ${slotWord} spell`;
  return null;
}

/** How many spells a pick from another list gives: a number, or null for no limit. at counts class levels. */
export function borrowCount(rule, { levels, mods, ownStat, spellLevels }) {
  const picks = rule.at ? rule.at.filter((n) => n <= levels).length : 0;
  if (rule.stat) return Math.max(1, (rule.plus || 0) + (mods[rule.stat === 'own' ? ownStat : rule.stat] || 0)) + picks;
  if (rule.at) return picks;
  if (rule.perLevel) return rule.perLevel * spellLevels;
  return rule.count ? rule.count * (rule.times || 1) : null;
}

/** The class levels a class option's bonus spells come at, by spell level (a sorcerer's 1st at 3rd, 2nd at 5th). */
export function grantLevel(classId, spellLevel) {
  const cls = CLASS_OF(classId);
  if (cls === 'sorcerer') return 2 * spellLevel + 1;
  if (cls === 'bloodrager') return 3 * spellLevel + 4;
  if (cls === 'psychic') return spellLevel === 1 ? 1 : 2 * spellLevel;
  if (cls === 'oracle' || cls === 'witch') return 2 * spellLevel;
  return 1;
}
