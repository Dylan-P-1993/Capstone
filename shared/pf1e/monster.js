// Reads the numbers the fight tracker needs from a bestiary entry.

// Finds the first whole number in text like "47 (5d10+20)" or "+5", ignoring thousands commas.
const firstInt = (text) => {
  const m = /-?\d+/.exec(String(text ?? '').replace(/,(?=\d{3})/g, ''));
  return m ? Number(m[0]) : null;
};

/** Gets HP, AC, initiative and a few other details from a monster's stat block. */
export function parseMonster(data = {}) {
  const stats = data.stats || {};
  return {
    hp: Math.max(1, firstInt(data.hp) ?? 1),
    ac: firstInt(data.ac) ?? 10,
    init: firstInt(stats.init) ?? 0,
    cr: data.cr ?? null,
    xp: firstInt(stats.xp),
    size: data.size ?? null,
    type: data.type ?? null,
    speed: stats.speed ?? null,
    melee: stats.melee ?? null,
    ranged: stats.ranged ?? null,
    saves: stats.fortitude ? `Fort ${stats.fortitude}, Ref ${stats.reflex}, Will ${stats.will}` : null,
  };
}

/** The word players see instead of a monster's hidden HP. */
export function healthWord(current, max) {
  if (current <= 0) return 'Down';
  const pct = current / max;
  if (pct >= 1) return 'Unhurt';
  if (pct > 0.5) return 'Wounded';
  if (pct > 0.25) return 'Bloodied';
  return 'Near death';
}
