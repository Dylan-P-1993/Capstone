// A kineticist's kinetic blasts and elemental overflow (Occult Adventures), worked out from her element, level and the
// burn she has right now, so the sheet keeps the numbers: blast attack lines, overflow's bonuses on blasts and to her
// physical scores, and infusions that add their burn when used.

const b = (stat, type, value) => ({ stat, type, value });

// Each element's simple blasts: [name, physical or energy, damage type].
const BLASTS = {
  aether: [['Telekinetic blast', 'physical', 'bludgeoning, piercing or slashing']],
  air: [['Air blast', 'physical', 'bludgeoning'], ['Electric blast', 'energy', 'electricity']],
  earth: [['Earth blast', 'physical', 'bludgeoning, piercing or slashing']],
  fire: [['Fire blast', 'energy', 'fire']],
  water: [['Water blast', 'physical', 'bludgeoning'], ['Cold blast', 'energy', 'cold']],
  void: [['Gravity blast', 'physical', 'bludgeoning'], ['Negative blast', 'energy', 'negative energy']],
  wood: [['Wood blast', 'physical', 'bludgeoning or piercing'], ['Positive blast', 'energy', 'positive energy']],
};

/** The simple blasts of an element picked (by its name, like "Air"). */
export const blastsOf = (element) => BLASTS[String(element || '').toLowerCase()] || [];

/**
 * A blast's damage at a kineticist level: physical 1d6+1 + Con, energy 1d6 + ½ Con, each another die (and +1 for
 * physical) for every 2 levels past 1st, plus elemental overflow's damage bonus.
 */
export function blastDamage(kind, lv, con, extra = 0) {
  const n = 1 + Math.floor((lv - 1) / 2);
  const mod = (kind === 'physical' ? n + con : Math.floor(con / 2)) + extra;
  return `${n}d6${mod > 0 ? `+${mod}` : mod < 0 ? `${mod}` : ''}`;
}

/**
 * Elemental overflow with this much burn: +1 attack (and +2 damage) on blasts per point of burn, up to +1 per 3 levels;
 * from 6th level with 3 burn, size bonuses to physical scores (order: the scores in the player's order of choice).
 * Returns { attack, damage, bonuses, ignore (percent chance to ignore a critical hit or sneak attack) }.
 */
export function overflowOf(lv, burn, order = ['dex', 'con', 'str']) {
  if (lv < 3) return { attack: 0, damage: 0, bonuses: [], ignore: 0 };
  const attack = Math.min(burn, Math.floor(lv / 3));
  const sizes = lv >= 16 && burn >= 7 ? [6, 4, 2] : lv >= 11 && burn >= 5 ? [4, 2, 2] : lv >= 6 && burn >= 3 ? [2, 2] : [];
  return {
    attack, damage: 2 * attack,
    bonuses: sizes.map((n, i) => b(order[i], 'size', n)),
    ignore: lv >= 6 && burn >= 3 ? 5 * burn : 0,
  };
}

/** Infusion specialization: infusions cost 1 burn less at 5th level, and 1 less again at 8th, 11th, 14th, 17th and 20th. */
export const specialization = (lv) => (lv >= 5 ? 1 + Math.floor((Math.min(lv, 20) - 5) / 3) : 0);

/**
 * Internal buffer (6th level): points she stores by accepting burn, 1 at most at 6th, 2 at 11th and 3 at 16th, that
 * stay until spent (rest doesn't refill or empty them). Each one spent takes 1 burn off a wild talent, one per talent.
 * An elemental purist (Limited Buffer) gets it at 11th, as if 5 levels lower. A leshykineticist (Photosynthetic Buffer)
 * holds 1 point, fills it from an hour of sunlight once a day instead of burn, and loses it when her burn goes.
 * names: the features of her archetypes; replaced: an archetype takes internal buffer away. { max, sun } or null.
 */
export function internalBuffer(lv, names = [], replaced = false) {
  const limited = names.includes('Limited Buffer');
  const sun = names.includes('Photosynthetic Buffer');
  if (replaced && !limited && !sun) return null;
  const at = limited ? lv - 5 : lv;
  if (at < 6) return null;
  return { max: sun ? 1 : at >= 16 ? 3 : at >= 11 ? 2 : 1, sun };
}

/**
 * Gather power's choices: how much burn it takes off the blast used. A move action this round takes off 1, a full round
 * last turn 2, and both 3; supercharge (11th level) takes off 1 more each way.
 */
export function gatherOptions(lv) {
  const up = lv >= 11 ? 1 : 0;
  return [
    { value: 'none', label: 'Didn’t gather power', less: 0 },
    { value: 'move', label: `A move action this round (−${1 + up} burn)`, less: 1 + up },
    { value: 'full', label: `A full round last turn (−${2 + up} burn)`, less: 2 + up },
    { value: 'both', label: `A full round last turn and a move action now (−${3 + up} burn)`, less: 3 + up },
  ];
}

/**
 * The kinetic blast action's choices: no infusion, or one of the infusions picked, each with the burn it costs after
 * infusion specialization. infusions: [{ name, text }].
 */
export function infusionOptions(infusions, lv) {
  const off = specialization(lv);
  return [
    { value: 'none', label: 'No infusion (0 burn)', burn: 0 },
    ...infusions.map((f) => {
      const burn = Number((/\bBurn (\d+)/.exec(f.text) || [0, 0])[1]);
      const cost = Math.max(0, burn - off);
      // What it does: the sentences after the infusion's stat line.
      const what = (/Saving Throw [^.]*?(?:none|negates|half|partial|see text)\s+(.*)$/i.exec(f.text)?.[1] || '').split(/(?<=\.)\s/)[0];
      return { value: f.name, label: `${f.name} (${cost} burn)`, burn: cost, note: what };
    }),
  ];
}
