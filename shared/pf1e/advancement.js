// Leveling up: the Core Rulebook's experience table, and the check that a level-up only adds one level's worth.

/** XP needed for each level, from 1st to 20th, at each speed (Core Rulebook, Character Advancement table). */
export const XP_TABLE = {
  slow: [0, 3000, 7500, 14000, 23000, 35000, 53000, 77000, 115000, 160000,
    235000, 330000, 475000, 665000, 955000, 1350000, 1900000, 2700000, 3850000, 5350000],
  medium: [0, 2000, 5000, 9000, 15000, 23000, 35000, 51000, 75000, 105000,
    155000, 220000, 315000, 445000, 635000, 890000, 1300000, 1800000, 2550000, 3600000],
  fast: [0, 1300, 3300, 6000, 10000, 15000, 23000, 34000, 50000, 71000,
    105000, 145000, 210000, 295000, 425000, 600000, 850000, 1200000, 1700000, 2400000],
};
export const XP_SPEEDS = { slow: 'Slow', medium: 'Medium', fast: 'Fast' };
export const MAX_LEVEL = 20;

/** The XP a character needs to reach a level, or null past 20th. */
export const xpForLevel = (level, speed = 'medium') => (level >= 1 && level <= MAX_LEVEL ? XP_TABLE[speed][level - 1] : null);

/** Every 4th character level raises one ability score by 1. */
export const abilityIncreaseAt = (level) => level % 4 === 0;

/**
 * Whether a character can level up now, and why not if they can't.
 * Outside a campaign the player decides. In one, the GM can always level a character; players can when the GM has
 * handed out a level, or when the GM lets players level themselves (in an XP game, once they have enough XP).
 */
export function levelUpStatus({ level, xp = 0, levelsReady = 0, campaign = null, isGM = false }) {
  const xpGame = campaign?.advancement === 'xp';
  const speed = campaign?.xpSpeed || 'medium';
  const nextXp = xpGame ? xpForLevel(level + 1, speed) : null;
  const base = { level, xp, levelsReady, xpGame, speed, levelXp: xpGame ? xpForLevel(level, speed) : null, nextXp };
  if (level >= MAX_LEVEL) return { ...base, canLevelUp: false, reason: '20th level is the highest.' };
  if (!campaign || isGM || levelsReady > 0) return { ...base, canLevelUp: true, reason: null };
  if (!campaign.playersLevelUp) {
    return { ...base, canLevelUp: false, reason: 'Your GM levels up the party. The button appears here when they do.' };
  }
  if (xpGame && xp < nextXp) {
    return { ...base, canLevelUp: false, reason: `${(nextXp - xp).toLocaleString('en-US')} more XP to reach level ${level + 1}.` };
  }
  return { ...base, canLevelUp: true, reason: null };
}

const trackLevel = (classes, track) => classes.filter((c) => (c.track ?? 1) === track).reduce((s, c) => s + c.levels, 0);
const featKey = (f) => `${f.id}|${f.choice || ''}`;

/**
 * Checks that a new build is the old one plus exactly one level: one more class level on each set of classes,
 * +1 to an ability at every 4th level, and nothing taken away. Returns the problems, empty if it's fine.
 * before and after are builds: { classes, abilities, feats, skills, gestalt, raceId, choices }.
 */
export function levelUpProblems(before, after) {
  const problems = [];
  const level = trackLevel(before.classes, 1);
  const tracks = before.gestalt ? [1, 2] : [1];
  if (Boolean(after.gestalt) !== Boolean(before.gestalt)) problems.push('Leveling up can’t turn gestalt on or off.');
  if (after.raceId !== before.raceId) problems.push('Leveling up can’t change your race.');
  for (const track of tracks) {
    if (trackLevel(after.classes, track) !== trackLevel(before.classes, track) + 1) {
      problems.push(before.gestalt ? `Gestalt set ${track} must gain exactly one level.` : 'A level-up adds exactly one level.');
    }
  }
  for (const old of before.classes) {
    const now = after.classes.find((c) => c.id === old.id && (c.track ?? 1) === (old.track ?? 1));
    if (!now || now.levels < old.levels) problems.push('Leveling up can’t take away class levels.');
  }

  const gained = Object.keys(before.abilities).map((ab) => (after.abilities[ab] ?? 0) - before.abilities[ab]);
  const allowed = abilityIncreaseAt(level + 1) ? 1 : 0;
  // The increase is saved as a pick (choices.levelBoosts), or raised in the base score as older versions did.
  const picked = allowed && /^(str|dex|con|int|wis|cha)$/.test(after.choices?.levelBoosts?.[(level + 1) / 4 - 1] || '') ? 1 : 0;
  if (gained.some((g) => g < 0 || g > 1) || gained.reduce((s, g) => s + g, 0) + picked !== allowed) {
    problems.push(allowed ? `Level ${level + 1} raises one ability score by 1. Choose which.` : 'Ability scores only go up at every 4th level.');
  }

  const kept = new Set(after.feats.map((f) => featKey(typeof f === 'string' ? { id: f } : f)));
  if (before.feats.some((f) => !kept.has(featKey(f)))) problems.push('Leveling up can’t remove feats.');
  if (Object.entries(before.skills).some(([name, ranks]) => (after.skills[name] || 0) < ranks)) {
    problems.push('Leveling up can’t take away skill ranks.');
  }

  // Mythic: earlier tiers and picks stay; a new tier can only come at the new level.
  const was = before.choices?.mythic;
  const now = after.choices?.mythic;
  if (was) {
    const sameStart = (a = [], b = []) => a.every((x, i) => b[i] === x);
    if (!now || now.path !== was.path || now.feature !== was.feature) problems.push('Leveling up can’t change your mythic path.');
    else {
      // The tiers already had stay as they were; any new ones are at the new level.
      const newTiers = now.tierLevels.slice(was.tierLevels.length);
      if (!sameStart(was.tierLevels, now.tierLevels) || newTiers.some((l) => l !== level + 1)) {
        problems.push(`A mythic tier gained now has to be at level ${level + 1}.`);
      }
      if (!sameStart(was.abilities, now.abilities) || !sameStart(was.boosts, now.boosts)) problems.push('Leveling up can’t change earlier mythic picks.');
    }
  } else if (now && (now.tierLevels.length !== 1 || now.tierLevels[0] !== level + 1)) {
    problems.push(`A character who becomes mythic now gains their first tier at level ${level + 1}.`);
  }
  return problems;
}
