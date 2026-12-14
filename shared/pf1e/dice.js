/** The standard dice, from d4 to d100. */
export const DICE = [4, 6, 8, 10, 12, 20, 100];

const MAX_COUNT = 100;
const MAX_SIDES = 1000;

/** A random whole number from 0 up to (not including) n, with every number equally likely. */
function randomBelow(n) {
  const buf = new Uint32Array(1);
  // Throw away the few top values that would make small numbers come up slightly more often.
  const limit = 2 ** 32 - (2 ** 32 % n);
  do globalThis.crypto.getRandomValues(buf);
  while (buf[0] >= limit);
  return buf[0] % n;
}

/** Rolls one die. Tests can pass their own random function that returns 0 to just under 1. */
export function rollDie(sides, random) {
  if (random) return 1 + Math.floor(random() * sides);
  return 1 + randomBelow(sides);
}

/** Reads dice text like "2d6+3", "d20", or "1d8 − 1". Returns null if it isn't dice. */
export function parseDice(text) {
  const m = /^\s*(\d*)\s*d\s*(\d+)\s*(?:([+\-−])\s*(\d+))?\s*$/i.exec(String(text ?? ''));
  if (!m) return null;
  const count = m[1] === '' ? 1 : Number(m[1]);
  const sides = Number(m[2]);
  if (count < 1 || count > MAX_COUNT || sides < 2 || sides > MAX_SIDES) return null;
  const modifier = m[3] ? (m[3] === '+' ? 1 : -1) * Number(m[4]) : 0;
  return { count, sides, modifier };
}

/** Rolls some dice and adds the modifier. */
export function roll({ count = 1, sides, modifier = 0 }, random) {
  const rolls = Array.from({ length: count }, () => rollDie(sides, random));
  return { count, sides, modifier, rolls, total: rolls.reduce((a, b) => a + b, modifier) };
}

/** Rolls a d20 and adds a bonus, like a Will save. */
export const rollD20 = (bonus, random) => roll({ count: 1, sides: 20, modifier: bonus }, random);

/** The lowest natural roll that threatens a critical hit, read from text like "19–20/×2". */
export function threatRange(crit) {
  const m = /^(\d+)\s*[–-]\s*20/.exec(crit || '');
  return m ? Number(m[1]) : 20;
}

/** Writes dice the usual way, like "2d6+3" or "d20−1". */
export function diceText({ count = 1, sides, modifier = 0 }) {
  const mod = modifier > 0 ? `+${modifier}` : modifier < 0 ? `−${-modifier}` : '';
  return `${count === 1 && sides === 20 ? '' : count}d${sides}${mod}`;
}
