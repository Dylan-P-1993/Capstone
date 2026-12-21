// Making NPCs the Core Rulebook's way (Creating NPCs, pages 450-455): their ability scores, CR and how much gear they carry.
import { xpFor } from './monsterCreation.js';

// Table: NPC Ability Scores, by the NPC's role: [basic, heroic] for str, dex, con, int, wis, cha.
export const NPC_ROLES = {
  melee: { label: 'Melee', basic: [13, 11, 12, 9, 10, 8], heroic: [15, 13, 14, 10, 12, 8] },
  ranged: { label: 'Ranged', basic: [11, 13, 12, 10, 9, 8], heroic: [13, 15, 14, 12, 10, 8] },
  divine: { label: 'Divine caster', basic: [10, 8, 12, 9, 13, 11], heroic: [12, 8, 14, 10, 15, 13] },
  arcane: { label: 'Arcane caster (Int)', basic: [8, 12, 10, 13, 9, 11], heroic: [8, 14, 12, 15, 10, 13] },
  charisma: { label: 'Arcane caster (Cha)', basic: [8, 12, 10, 11, 9, 13], heroic: [8, 14, 12, 13, 10, 15] },
  skill: { label: 'Skills', basic: [10, 12, 11, 13, 8, 9], heroic: [12, 14, 13, 15, 8, 10] },
};
const ABILITIES = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

/** An NPC's starting scores: { str, dex, ... } for a role, basic (NPC classes) or heroic (PC classes). */
export function npcScores(role, heroic) {
  const r = NPC_ROLES[role] || NPC_ROLES.melee;
  return Object.fromEntries(ABILITIES.map((ab, i) => [ab, (heroic ? r.heroic : r.basic)[i]]));
}

// The five NPC classes. Any other class makes an NPC heroic.
const NPC_CLASSES = /:crb:classes\/(adept|aristocrat|commoner|expert|warrior)$/;
export const isNpcClass = (id) => NPC_CLASSES.test(String(id));

/**
 * An NPC's CR from its classes [{ id, levels }]: a heroic NPC's level − 1, an NPC-class NPC's level − 2,
 * and for both, the PC-class levels − 1 plus half the NPC-class levels. Returns '1/3', '1/2' or a whole number as text.
 */
export function npcCr(classes) {
  const pc = classes.filter((c) => !isNpcClass(c.id)).reduce((n, c) => n + c.levels, 0);
  const npcLv = classes.filter((c) => isNpcClass(c.id)).reduce((n, c) => n + c.levels, 0);
  if (!pc) return npcLv <= 1 ? '1/3' : npcLv === 2 ? '1/2' : String(npcLv - 2);
  const cr = pc - 1 + Math.floor(npcLv / 2);
  return cr < 1 ? '1/2' : String(cr);
}

// Table: NPC Gear, by basic level (a heroic NPC uses the next row): [total, weapons, protection, magic, limited use, gear].
const GEAR = [
  [260, 50, 130, 0, 40, 40], [390, 100, 150, 0, 40, 100], [780, 350, 200, 0, 80, 150], [1650, 650, 800, 0, 100, 200],
  [2400, 900, 1000, 0, 300, 200], [3450, 1400, 1400, 0, 450, 200], [4650, 2350, 1650, 0, 450, 200], [6000, 2700, 2000, 500, 600, 200],
  [7800, 3000, 2500, 1000, 800, 500], [10050, 3500, 3000, 2000, 1050, 500], [12750, 4000, 4000, 3000, 1250, 500],
  [16350, 6000, 4500, 4000, 1350, 500], [21000, 8500, 5500, 5000, 1500, 500], [27000, 9000, 8000, 7000, 2500, 500],
  [34800, 12000, 10500, 9000, 2800, 500], [45000, 17000, 13500, 11000, 3000, 500], [58500, 19000, 18000, 16000, 4000, 1500],
  [75000, 24000, 23000, 20000, 6500, 1500], [96000, 30000, 28000, 28000, 8000, 2000], [123000, 40000, 35000, 35000, 11000, 2000],
];

/** How much gear an NPC of a level carries: { total, weapons, protection, magic, limited, gear } in gp. */
export function npcGear(level, heroic) {
  const row = GEAR[Math.max(0, Math.min(GEAR.length - 1, level - 1 + (heroic ? 1 : 0)))];
  const [total, weapons, protection, magic, limited, gear] = row;
  return { total, weapons, protection, magic, limited, gear };
}

/** The NPC rules for a character's classes: { cr, xp, heroic, gear }. */
export function npcSummary(classes) {
  const level = classes.reduce((n, c) => n + c.levels, 0);
  const heroic = classes.some((c) => !isNpcClass(c.id));
  const cr = npcCr(classes);
  return { cr, xp: xpFor(cr), heroic, level, gear: npcGear(level, heroic) };
}
