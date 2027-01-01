// Spells the rules library leaves off a class's list, by spell level, from the lists on Archives of Nethys.
// Added at every start. (The occult classes' knacks come from data/pf1e-extra-fixes.)
const ALLIES = ['II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'];
const MALEDICTION = { 4: ['Malediction'] };
export const MISSING_SPELL_LEVELS = {
  shaman: {
    0: ['Arcane Mark', 'Bleed', 'Create Water', 'Dancing Lights', 'Daze', 'Detect Magic', 'Detect Poison', 'Guidance', 'Know Direction',
      'Light', 'Mending', 'Purify Food and Drink', 'Read Magic', 'Resistance', 'Stabilize', 'Touch of Fatigue', 'Virtue'],
    ...Object.fromEntries(ALLIES.map((n, i) => [i + 2, [`Summon Nature's Ally ${n}`, ...(i + 2 === 3 ? ['Remove Disease'] : i + 2 === 4 ? ['Malediction'] : [])]])),
  },
  cleric: MALEDICTION, oracle: MALEDICTION, warpriest: MALEDICTION, antipaladin: MALEDICTION,
  bard: { 4: ['Heroic Fortune, Mass'] }, skald: { 4: ['Heroic Fortune, Mass'] },
  ranger: { 4: ['Borrow Corruption'] },
  summoner: {
    1: ['Blurred Movement', 'Glue Seal', 'Long Arm'], 2: ['Blood Armor', 'Time Shudder', 'Whip of Spiders'], 3: ['Creeping Ice'],
    4: ['Adjustable Polymorph'], 5: ['Whip of Centipedes'], 6: ['Dimensional Bounce', 'Whip of Ants'],
  },
  witch: { 3: ['Deflect Blame'] },
  wizard: { 5: ['Deceitful Veneer'] }, sorcerer: { 5: ['Deceitful Veneer'] }, arcanist: { 5: ['Deceitful Veneer'] },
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

/** Puts the missing spells on their lists. Returns how many spells it changed. */
export async function addSpellLevels(client, { log = console.log } = {}) {
  let changed = 0;
  for (const [list, levels] of Object.entries(MISSING_SPELL_LEVELS)) {
    for (const [level, names] of Object.entries(levels)) {
      const { rowCount } = await client.query(ADD_SQL, [JSON.stringify([{ list, level: Number(level) }]), names.map((n) => n.toLowerCase()), `list:${list}`]);
      changed += rowCount;
    }
  }
  if (changed) log(`${changed} spells added to class lists they were missing from`);
  return changed;
}
