// Ability score point buy (Core Rulebook, Chapter 1). Scores run 7–18 before racial adjustments.
export const POINT_COST = { 7: -4, 8: -2, 9: -1, 10: 0, 11: 1, 12: 2, 13: 3, 14: 5, 15: 7, 16: 10, 17: 13, 18: 17 };

export const BUDGETS = [
  { points: 10, label: 'Low fantasy' },
  { points: 15, label: 'Standard fantasy' },
  { points: 20, label: 'High fantasy' },
  { points: 25, label: 'Epic fantasy' },
];

/** Points spent on a set of base scores, or null if any score is outside 7–18. */
export function pointsSpent(abilities) {
  let total = 0;
  for (const score of Object.values(abilities)) {
    if (!(score in POINT_COST)) return null;
    total += POINT_COST[score];
  }
  return total;
}
