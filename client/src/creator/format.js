// Small helpers for showing numbers in the character creator.
export const ABILITY_NAMES = {
  str: 'Strength',
  dex: 'Dexterity',
  con: 'Constitution',
  int: 'Intelligence',
  wis: 'Wisdom',
  cha: 'Charisma',
};

/** Shows a bonus with its sign, like +2 or −1. */
export const signed = (n) => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`);

/** Rolls 4d6 and adds the highest three, the usual way to roll an ability score. */
export function rollAbility() {
  const dice = Array.from({ length: 4 }, () => 1 + Math.floor(Math.random() * 6)).sort((a, b) => b - a);
  return dice[0] + dice[1] + dice[2];
}

/** What the creator still needs before it can work out the numbers: "a race and a class", "a class" or "a race". */
export const stillNeeded = (build) => [!build.raceId && 'a race', !build.classes.length && 'a class'].filter(Boolean).join(' and ') || 'a race and a class';
