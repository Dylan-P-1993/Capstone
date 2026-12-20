// Archetypes: swaps a class makes for some of its features. Each archetype lists its own features, the level each
// comes at, and which class features it replaces (like "armor training 1" or "bravery"). The server reads them from
// the rules library (server/src/lib/archetypes.js); this file works out what they change.

/**
 * A class feature's name as { base, rank }: "Armor training 2" -> { base: 'armor training', rank: 2 },
 * "Bravery +1" -> { base: 'bravery', rank: 1 }, "Uncanny dodge" -> { base: 'uncanny dodge', rank: null }.
 */
export function featureKey(name) {
  const s = String(name || '').toLowerCase().replace(/[’‘]/g, "'").replace(/\s*\((ex|su|sp)\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
  const m = /^(.*?)\s+\+?(\d+)$/.exec(s);
  return m ? { base: m[1], rank: Number(m[2]) } : { base: s, rank: null };
}

/** True if a replaced feature (from an archetype) covers this class feature. "armor training" covers every rank. */
export function covers(replaced, feature) {
  const r = typeof replaced === 'string' ? featureKey(replaced) : replaced;
  const f = typeof feature === 'string' ? featureKey(feature) : feature;
  return r.base === f.base && (r.rank == null || f.rank == null || r.rank === f.rank);
}

/** The archetypes picked for one class, as the class's archetype objects. */
export function pickedArchetypes(cls, choices = {}) {
  const ids = choices.archetypes?.[cls?.id] || [];
  return (cls?.archetypes || []).filter((a) => ids.includes(a.id));
}

/** Every class feature the picked archetypes replace, as { base, rank } keys. */
export const replacedBy = (archetypes) => archetypes.flatMap((a) => a.features.flatMap((f) => f.replaces.map(featureKey)));

/**
 * Problems with the archetypes picked for each class: unknown archetypes and two archetypes
 * that replace the same feature (which the rules don't allow). Empty if they're fine.
 */
export function archetypeProblems(classes, choices = {}) {
  const problems = [];
  const picks = choices.archetypes;
  if (picks == null) return problems;
  if (typeof picks !== 'object' || Array.isArray(picks)) return ['The archetype choices aren’t valid.'];
  for (const [classId, ids] of Object.entries(picks)) {
    const cls = classes.find((c) => c.id === classId);
    if (!Array.isArray(ids)) { problems.push('The archetype choices aren’t valid.'); continue; }
    if (!ids.length) continue;
    // Picks for a class that was taken off are left behind and ignored.
    if (!cls) continue;
    const known = cls.archetypes || [];
    if (ids.some((id) => !known.some((a) => a.id === id))) problems.push(`${cls.name}: one of the archetypes isn’t one this class can take.`);
    if (new Set(ids).size !== ids.length) problems.push(`${cls.name}: each archetype can only be taken once.`);
    const picked = known.filter((a) => ids.includes(a.id));
    for (let i = 0; i < picked.length; i++) {
      for (let j = i + 1; j < picked.length; j++) {
        const clash = replacedBy([picked[i]]).find((r) => replacedBy([picked[j]]).some((s) => covers(r, s)));
        if (clash) problems.push(`${picked[i].name} and ${picked[j].name} both replace ${clash.base}${clash.rank ? ` ${clash.rank}` : ''}, so they can’t be taken together.`);
      }
    }
  }
  return problems;
}

/** The archetype that clashes with this one among those already picked, or null. */
export function clashWith(archetype, picked) {
  const mine = replacedBy([archetype]);
  return picked.find((p) => p.id !== archetype.id && replacedBy([p]).some((r) => mine.some((m) => covers(r, m)))) || null;
}

/**
 * A class's features up to its level with archetypes worked in: the class table's features minus the ones replaced,
 * plus each archetype feature at its level. [{ name, level, archetype?, entryId? }], in level order.
 */
export function featuresWithArchetypes(tableFeatures, levels, archetypes) {
  const replaced = replacedBy(archetypes);
  const kept = tableFeatures.filter((f) => f.level <= levels && !replaced.some((r) => covers(r, f.name)));
  const added = archetypes.flatMap((a) => a.features
    .filter((f) => (f.level || 1) <= levels)
    .map((f) => ({ name: f.name, level: f.level || 1, archetype: a.name, entryId: f.id || a.id })));
  return [...kept, ...added].sort((x, y) => x.level - y.level);
}
