// Nonlethal damage (Core Rulebook): staggered when it equals current hit points and unconscious when it's more; once it
// reaches maximum hit points, more of it is lethal; healing takes the same amount off; an hour's rest heals 1 per level.

/** The condition nonlethal damage puts on a creature with this many hit points left, or null. */
export function nonlethalCondition(current, nonlethal) {
  if (!(nonlethal > 0) || !(current > 0)) return null;
  return nonlethal === current ? 'staggered' : nonlethal > current ? 'unconscious' : null;
}

/** Taking n nonlethal damage with `already` taken: what counts as nonlethal, and what's lethal for passing max HP. */
export function takeNonlethal(max, already, n) {
  const nonlethal = Math.max(0, Math.min(n, max - already));
  return { nonlethal, lethal: n - nonlethal };
}
