// How hard a fight is, from the Core Rulebook's encounter rules (Table 12-1 and Table 12-2).

// XP for each CR, from 1/8 up to 30. Past 25 the table keeps its pattern, as the Bestiary's highest-CR monsters do.
const CR_XP = [
  ['1/8', 50], ['1/6', 65], ['1/4', 100], ['1/3', 135], ['1/2', 200], ['1', 400], ['2', 600], ['3', 800],
  ['4', 1200], ['5', 1600], ['6', 2400], ['7', 3200], ['8', 4800], ['9', 6400], ['10', 9600], ['11', 12800],
  ['12', 19200], ['13', 25600], ['14', 38400], ['15', 51200], ['16', 76800], ['17', 102400], ['18', 153600],
  ['19', 204800], ['20', 307200], ['21', 409600], ['22', 614400], ['23', 819200], ['24', 1228800], ['25', 1638400],
  ['26', 2457600], ['27', 3276800], ['28', 4915200], ['29', 6553600], ['30', 9830400],
];
const XP_BY_CR = Object.fromEntries(CR_XP);

/** The XP one monster of this CR is worth, or 0 for an unknown CR. */
export const xpForCr = (cr) => XP_BY_CR[cr] ?? 0;

/** The CR, one step up or down from this whole-number CR (never below 1/8). */
const crName = (n) => (n >= 1 ? String(n) : n === 0 ? '1/2' : n === -1 ? '1/3' : n === -2 ? '1/4' : n === -3 ? '1/6' : '1/8');

/** For a party level, the CR and XP of a fight at each difficulty, from Easy to Epic. */
export function difficultyTable(apl) {
  return WORDS.slice(1).map(([gap, word]) => {
    const cr = crName(apl + gap);
    return { difficulty: word, cr, xp: xpForCr(cr) };
  });
}
const crNumber = (cr) => (cr.includes('/') ? 1 / Number(cr.split('/')[1]) : Number(cr));

/** The CR a total amount of XP adds up to: the highest CR it reaches. */
export function encounterCr(xp) {
  let best = null;
  for (const [cr, need] of CR_XP) if (xp >= need) best = cr;
  return best;
}

/** The party's average level, one higher for six or more characters and one lower for three or fewer. */
export function averagePartyLevel(levels) {
  if (!levels.length) return null;
  const avg = Math.round(levels.reduce((a, b) => a + b, 0) / levels.length);
  if (levels.length >= 6) return avg + 1;
  if (levels.length <= 3) return Math.max(1, avg - 1);
  return avg;
}

// How far above or below the party's level the fight is, in words.
const WORDS = [[-2, 'Very easy'], [-1, 'Easy'], [0, 'Average'], [1, 'Challenging'], [2, 'Hard'], [3, 'Epic']];

/**
 * Sums the monsters' XP and compares the fight's CR to the party's level.
 * Returns { xp, cr, apl, difficulty }; apl and difficulty are null without characters.
 */
export function encounterDifficulty(monsterXps, partyLevels) {
  const xp = monsterXps.reduce((a, b) => a + (b || 0), 0);
  const cr = encounterCr(xp);
  const apl = averagePartyLevel(partyLevels);
  if (cr === null || apl === null) return { xp, cr, apl, difficulty: null };
  const gap = Math.floor(crNumber(cr)) - apl;
  const difficulty = gap <= -2 ? WORDS[0][1] : gap >= 3 ? WORDS[5][1] : WORDS.find(([g]) => g === gap)[1];
  return { xp, cr, apl, difficulty };
}
