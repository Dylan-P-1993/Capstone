// The shaman's orisons, which the rules library leaves off its list, from the shaman list on Archives of Nethys.
// Added at every start, so a shaman can pick 0-level spells. (The occult classes' knacks come from data/pf1e-extra-fixes.)
export const MISSING_SPELL_LEVELS = {
  shaman: ['Arcane Mark', 'Bleed', 'Create Water', 'Dancing Lights', 'Daze', 'Detect Magic', 'Detect Poison', 'Guidance', 'Know Direction',
    'Light', 'Mending', 'Purify Food and Drink', 'Read Magic', 'Resistance', 'Stabilize', 'Touch of Fatigue', 'Virtue'],
};

// One entry per spell name: the one on the most lists, which is the main version. Its tags name the list too.
const ADD_SQL = `
  UPDATE rule_entries SET data = jsonb_set(coalesce(data, '{}'), '{levels}', coalesce(data->'levels', '[]') || $1::jsonb),
    tags = CASE WHEN $3 = ANY(tags) THEN tags ELSE array_append(tags, $3) END
  WHERE id IN (
    SELECT DISTINCT ON (lower(name)) id FROM rule_entries
    WHERE kind = 'spell' AND lower(name) = ANY($2)
    ORDER BY lower(name), jsonb_array_length(coalesce(data->'levels', '[]')) DESC, id)
  AND NOT coalesce(data->'levels', '[]') @> $1::jsonb`;

/** Puts the missing 0-level spells on their lists. Returns how many spells it changed. */
export async function addSpellLevels(client, { log = console.log } = {}) {
  let changed = 0;
  for (const [list, names] of Object.entries(MISSING_SPELL_LEVELS)) {
    const { rowCount } = await client.query(ADD_SQL, [JSON.stringify([{ list, level: 0 }]), names.map((n) => n.toLowerCase()), `list:${list}`]);
    changed += rowCount;
  }
  if (changed) log(`${changed} spells added to their 0-level lists`);
  return changed;
}
