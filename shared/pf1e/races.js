// Core Rulebook races and the numbers the sheet needs from each.
// The rules library has the race descriptions but not these numbers.
export const CORE_RACES = {
  'pf1e:crb:races/dwarves': {
    name: 'Dwarf', size: 'Medium', speed: 20,
    abilities: { con: 2, wis: 2, cha: -2 },
  },
  'pf1e:crb:races/elves': {
    name: 'Elf', size: 'Medium', speed: 30,
    abilities: { dex: 2, int: 2, con: -2 },
    skills: { Perception: 2 }, // Keen Senses
  },
  'pf1e:crb:races/gnomes': {
    name: 'Gnome', size: 'Small', speed: 20,
    abilities: { con: 2, cha: 2, str: -2 },
    skills: { Perception: 2 }, // Keen Senses
  },
  'pf1e:crb:races/half-elves': {
    name: 'Half-Elf', size: 'Medium', speed: 30,
    chooseBonus: true, // +2 to one ability score of the player's choice
    skills: { Perception: 2 }, // Keen Senses
  },
  'pf1e:crb:races/half-orcs': {
    name: 'Half-Orc', size: 'Medium', speed: 30,
    chooseBonus: true,
    skills: { Intimidate: 2 }, // Intimidating
  },
  'pf1e:crb:races/halflings': {
    name: 'Halfling', size: 'Small', speed: 20,
    abilities: { dex: 2, cha: 2, str: -2 },
    skills: { Acrobatics: 2, Climb: 2, Perception: 2 }, // Sure-Footed, Keen Senses
    saves: { fortitude: 1, reflex: 1, will: 1 }, // Halfling Luck
  },
  'pf1e:crb:races/humans': {
    name: 'Human', size: 'Medium', speed: 30,
    chooseBonus: true,
    bonusSkillRanksPerLevel: 1, // Skilled
    bonusFeat: true, // Bonus Feat
  },
};

// Size modifiers (Core Rulebook, Table 8-1 and Combat chapter).
export const SIZE = {
  Small: { acAttack: 1, cmb: -1, stealth: 4 },
  Medium: { acAttack: 0, cmb: 0, stealth: 0 },
};

/** Final ability scores after racial adjustments. `base` is { str, dex, ... }. */
export function applyRace(raceId, base, chosenBonus) {
  const race = CORE_RACES[raceId];
  const out = { ...base };
  if (!race) return out;
  for (const [ab, n] of Object.entries(race.abilities || {})) out[ab] += n;
  if (race.chooseBonus && chosenBonus) out[chosenBonus] += 2;
  return out;
}
