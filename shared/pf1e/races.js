// Every playable race and the numbers the sheet needs from each, checked against the race's rules text.
// Bonuses that are always on are added to the sheet. Bonuses that only apply sometimes go in `situational`,
// as [what they affect, what they say], so the sheet can show them next to that number.
// A skill bonus on a skill with kinds uses the full name, like "Craft (alchemy)".

const CORE = 'pf1e:crb:races/';
const ARG = 'pf1e:arg:races/';

// Traits several races share.
const HATES = (foes) => ['attack', `+1 on attack rolls against ${foes}`];
const GIANT_DODGE = ['ac', '+4 dodge bonus to AC against giants'];
const ENCHANTMENT = ['saves', '+2 on saves against enchantment spells and effects; immune to magic sleep'];
const STABILITY = ['cmd', '+4 CMD against bull rush and trip while standing on the ground'];
const STONECUNNING = ['skills', '+2 Perception to notice unusual stonework, such as traps and hidden doors in stone'];

export const RACES = {
  [`${CORE}dwarves`]: {
    name: 'Dwarf', group: 'core', size: 'Medium', speed: 20, armorDoesNotSlow: true,
    abilities: { con: 2, wis: 2, cha: -2 },
    situational: [
      GIANT_DODGE,
      ['skills', '+2 Appraise to price nonmagical goods with precious metals or gems'],
      HATES('orcs and goblinoids'),
      ['saves', '+2 on saves against poison, spells and spell-like abilities'],
      STABILITY,
      STONECUNNING,
    ],
  },
  [`${CORE}elves`]: {
    name: 'Elf', group: 'core', size: 'Medium', speed: 30,
    abilities: { dex: 2, int: 2, con: -2 },
    skills: { Perception: 2 },
    situational: [
      ENCHANTMENT,
      ['other', '+2 on caster level checks to overcome spell resistance'],
      ['skills', '+2 Spellcraft to identify the properties of magic items'],
    ],
  },
  [`${CORE}gnomes`]: {
    name: 'Gnome', group: 'core', size: 'Small', speed: 20,
    abilities: { con: 2, cha: 2, str: -2 },
    skills: { Perception: 2 },
    // Obsessive: +2 on one Craft or Profession skill of the player's choice.
    skillChoices: { count: 1, bonus: 2, kinds: ['Craft', 'Profession'], label: 'Obsessive' },
    situational: [
      GIANT_DODGE,
      HATES('reptilian and goblinoid humanoids'),
      ['saves', '+2 on saves against illusion spells and effects'],
      ['other', '+1 to the save DC of illusion spells you cast'],
    ],
  },
  [`${CORE}half-elves`]: {
    name: 'Half-Elf', group: 'core', size: 'Medium', speed: 30, chooseBonus: true,
    skills: { Perception: 2 },
    // Adaptability: Skill Focus as a bonus feat. Multitalented: two favored classes.
    skillFocusChoice: true,
    favoredClasses: 2,
    situational: [ENCHANTMENT],
  },
  [`${CORE}half-orcs`]: {
    name: 'Half-Orc', group: 'core', size: 'Medium', speed: 30, chooseBonus: true,
    skills: { Intimidate: 2 },
    situational: [['other', 'Orc ferocity: once a day, keep fighting for 1 more round after dropping below 0 HP']],
  },
  [`${CORE}halflings`]: {
    name: 'Halfling', group: 'core', size: 'Small', speed: 20,
    abilities: { dex: 2, cha: 2, str: -2 },
    skills: { Acrobatics: 2, Climb: 2, Perception: 2 },
    saves: { fortitude: 1, reflex: 1, will: 1 },
    situational: [['saves', '+2 on saves against fear (on top of halfling luck)']],
  },
  [`${CORE}humans`]: {
    name: 'Human', group: 'core', size: 'Medium', speed: 30, chooseBonus: true,
    bonusSkillRanksPerLevel: 1, bonusFeat: true,
  },

  [`${ARG}aasimars`]: {
    name: 'Aasimar', group: 'featured', size: 'Medium', speed: 30,
    abilities: { wis: 2, cha: 2 },
    skills: { Diplomacy: 2, Perception: 2 },
    resist: 'acid 5, cold 5, electricity 5',
  },
  [`${ARG}catfolk`]: {
    name: 'Catfolk', group: 'featured', size: 'Medium', speed: 30,
    abilities: { dex: 2, cha: 2, wis: -2 },
    skills: { Perception: 2, Stealth: 2, Survival: 2 },
    situational: [
      ['saves', 'Cat’s luck: once a day, roll a Reflex save twice and take the better result'],
      ['speed', '+10 ft. speed when charging, running or withdrawing'],
    ],
  },
  [`${ARG}dhampirs`]: {
    name: 'Dhampir', group: 'featured', size: 'Medium', speed: 30,
    abilities: { dex: 2, cha: 2, con: -2 },
    skills: { Bluff: 2, Perception: 2 },
    situational: [
      ['saves', '+2 on saves against disease and mind-affecting effects'],
      ['other', 'Healed by negative energy and harmed by positive energy'],
    ],
  },
  [`${ARG}drow`]: {
    name: 'Drow', group: 'featured', size: 'Medium', speed: 30,
    abilities: { dex: 2, cha: 2, con: -2 },
    skills: { Perception: 2 },
    spellResistance: 6,
    situational: [ENCHANTMENT],
  },
  [`${ARG}fetchlings`]: {
    name: 'Fetchling', group: 'featured', size: 'Medium', speed: 30,
    abilities: { dex: 2, cha: 2, wis: -2 },
    skills: { 'Knowledge (planes)': 2, Stealth: 2 },
    resist: 'cold 5, electricity 5',
    situational: [['ac', 'Attacks against you in dim light have a 50% miss chance']],
  },
  [`${ARG}goblins`]: {
    name: 'Goblin', group: 'featured', size: 'Small', speed: 30,
    abilities: { dex: 4, str: -2, cha: -2 },
    skills: { Ride: 4, Stealth: 4 },
  },
  [`${ARG}hobgoblins`]: {
    name: 'Hobgoblin', group: 'featured', size: 'Medium', speed: 30,
    abilities: { dex: 2, con: 2 },
    skills: { Stealth: 4 },
  },
  [`${ARG}ifrits`]: {
    name: 'Ifrit', group: 'featured', size: 'Medium', speed: 30,
    abilities: { dex: 2, cha: 2, wis: -2 },
    resist: 'fire 5',
    situational: [['other', 'Fire bloodline sorcerers treat Charisma as 2 higher for sorcerer spells and abilities']],
  },
  [`${ARG}kobolds`]: {
    name: 'Kobold', group: 'featured', size: 'Small', speed: 30,
    abilities: { dex: 2, str: -4, con: -2 },
    naturalArmor: 1,
    skills: { 'Craft (traps)': 2, Perception: 2, 'Profession (miner)': 2 },
    classSkills: ['Craft (traps)', 'Stealth'],
  },
  [`${ARG}orcs`]: {
    name: 'Orc', group: 'featured', size: 'Medium', speed: 30,
    abilities: { str: 4, int: -2, wis: -2, cha: -2 },
    situational: [['other', 'Ferocity: keep fighting below 0 HP (staggered, losing 1 HP a round)']],
  },
  [`${ARG}oreads`]: {
    name: 'Oread', group: 'featured', size: 'Medium', speed: 20,
    abilities: { str: 2, wis: 2, cha: -2 },
    resist: 'acid 5',
  },
  [`${ARG}ratfolk`]: {
    name: 'Ratfolk', group: 'featured', size: 'Small', speed: 20,
    abilities: { dex: 2, int: 2, str: -2 },
    skills: { 'Craft (alchemy)': 2, Perception: 2, 'Use Magic Device': 2 },
    situational: [
      ['skills', '+4 Handle Animal to influence rodents'],
      ['attack', 'Swarming: two ratfolk in the same square attacking the same foe count as flanking it'],
    ],
  },
  [`${ARG}sylphs`]: {
    name: 'Sylph', group: 'featured', size: 'Medium', speed: 30,
    abilities: { dex: 2, int: 2, con: -2 },
    resist: 'electricity 5',
  },
  [`${ARG}tengus`]: {
    name: 'Tengu', group: 'featured', size: 'Medium', speed: 30,
    abilities: { dex: 2, wis: 2, con: -2 },
    skills: { Perception: 2, Stealth: 2, Linguistics: 4 },
    naturalAttacks: [{ name: 'Bite', damage: '1d3' }],
  },
  [`${ARG}tieflings`]: {
    name: 'Tiefling', group: 'featured', size: 'Medium', speed: 30,
    abilities: { dex: 2, int: 2, cha: -2 },
    skills: { Bluff: 2, Stealth: 2 },
    resist: 'cold 5, electricity 5, fire 5',
  },
  [`${ARG}undines`]: {
    name: 'Undine', group: 'featured', size: 'Medium', speed: 30, swim: 30,
    abilities: { dex: 2, wis: 2, str: -2 },
    classSkills: ['Swim'],
    resist: 'cold 5',
  },

  [`${ARG}changelings`]: {
    name: 'Changeling', group: 'uncommon', size: 'Medium', speed: 30,
    abilities: { wis: 2, cha: 2, con: -2 },
    naturalArmor: 1,
    naturalAttacks: [{ name: 'Claw', damage: '1d4', count: 2 }],
  },
  [`${ARG}duergar`]: {
    name: 'Duergar', group: 'uncommon', size: 'Medium', speed: 20, armorDoesNotSlow: true,
    abilities: { con: 2, wis: 2, cha: -4 },
    situational: [
      ['saves', '+2 on saves against spells and spell-like abilities; immune to paralysis, phantasms and poison'],
      STABILITY,
    ],
  },
  [`${ARG}gillmen`]: {
    name: 'Gillman', group: 'uncommon', size: 'Medium', speed: 30, swim: 30,
    abilities: { con: 2, cha: 2, wis: -2 },
    classSkills: ['Swim'],
    situational: [['saves', '+2 on saves against enchantments that aren’t from aboleths, −2 against aboleths']],
  },
  [`${ARG}gripplis`]: {
    name: 'Grippli', group: 'uncommon', size: 'Small', speed: 30, climb: 20,
    abilities: { dex: 2, wis: 2, str: -2 },
    situational: [['skills', '+4 Stealth in marshes and forests']],
  },
  [`${ARG}kitsune`]: {
    name: 'Kitsune', group: 'uncommon', size: 'Medium', speed: 30,
    abilities: { dex: 2, cha: 2, str: -2 },
    skills: { Acrobatics: 2 },
    naturalAttacks: [{ name: 'Bite (natural form only)', damage: '1d4' }],
    situational: [
      ['skills', '+10 Disguise to appear human while in human form'],
      ['other', '+1 to the save DC of enchantment spells you cast'],
    ],
  },
  [`${ARG}merfolk`]: {
    name: 'Merfolk', group: 'uncommon', size: 'Medium', speed: 5, swim: 50,
    abilities: { dex: 2, con: 2, cha: 2 },
    naturalArmor: 2,
    situational: [['cmd', 'Can’t be tripped']],
  },
  [`${ARG}nagaji`]: {
    name: 'Nagaji', group: 'uncommon', size: 'Medium', speed: 30,
    abilities: { str: 2, cha: 2, int: -2 },
    naturalArmor: 1,
    skills: { Perception: 2 },
    situational: [
      ['saves', '+2 on saves against mind-affecting effects and poison'],
      ['skills', '+2 Handle Animal with reptiles'],
    ],
  },
  [`${ARG}samsarans`]: {
    name: 'Samsaran', group: 'uncommon', size: 'Medium', speed: 30,
    abilities: { int: 2, wis: 2, con: -2 },
    // Shards of the Past: two skills of the player's choice get +2 and are always class skills.
    skillChoices: { count: 2, bonus: 2, classSkill: true, label: 'Shards of the past' },
    situational: [['saves', '+2 on saves against death effects and negative energy, and Fortitude saves to remove negative levels']],
  },
  [`${ARG}strix`]: {
    name: 'Strix', group: 'uncommon', size: 'Medium', speed: 30, fly: 60,
    abilities: { dex: 2, cha: -2 },
    situational: [
      HATES('humans'),
      ['skills', '+2 Perception and Stealth in dim light or darkness'],
      ['saves', '+2 on saves against illusion spells and effects'],
    ],
  },
  [`${ARG}sulis`]: {
    name: 'Suli', group: 'uncommon', size: 'Medium', speed: 30,
    abilities: { str: 2, cha: 2, int: -2 },
    skills: { Diplomacy: 2, 'Sense Motive': 2 },
    resist: 'acid 5, cold 5, electricity 5, fire 5',
  },
  [`${ARG}svirfneblin`]: {
    name: 'Svirfneblin', group: 'uncommon', size: 'Small', speed: 20,
    abilities: { dex: 2, wis: 2, str: -2, cha: -4 },
    dodge: 2,
    saves: { fortitude: 2, reflex: 2, will: 2 },
    skills: { Stealth: 2, 'Craft (alchemy)': 2, Perception: 2 },
    spellResistance: 11,
    situational: [
      ['skills', 'Stealth bonus rises to +4 underground'],
      HATES('reptilian and dwarf humanoids'),
      STONECUNNING,
      ['other', '+1 to the save DC of illusion spells you cast'],
    ],
  },
  [`${ARG}vanaras`]: {
    name: 'Vanara', group: 'uncommon', size: 'Medium', speed: 30, climb: 30,
    abilities: { dex: 2, wis: 2, cha: -2 },
    skills: { Acrobatics: 2, Stealth: 2 },
  },
  [`${ARG}vishkanyas`]: {
    name: 'Vishkanya', group: 'uncommon', size: 'Medium', speed: 30,
    abilities: { dex: 2, cha: 2, wis: -2 },
    skills: { Perception: 2, 'Escape Artist': 2, Stealth: 2 },
    // The bonus equals the character's Hit Dice, so the sheet fills in the level.
    situational: [['saves', '+{level} on saves against poison']],
  },
  [`${ARG}wayangs`]: {
    name: 'Wayang', group: 'uncommon', size: 'Small', speed: 20,
    abilities: { dex: 2, int: 2, wis: -2 },
    skills: { Perception: 2, Stealth: 2 },
    situational: [
      ['saves', '+2 on saves against shadow spells'],
      ['other', '+1 to the save DC of shadow spells you cast'],
    ],
  },
};

/** The seven Core Rulebook races. */
export const CORE_RACES = Object.fromEntries(Object.entries(RACES).filter(([, r]) => r.group === 'core'));

// Size modifiers (Core Rulebook, Table 8-1 and Combat chapter).
// Every size, for shape changes too: its modifier to AC and attacks, to CMB and CMD, and to Stealth and Fly.
export const SIZE = {
  Fine: { acAttack: 8, cmb: -8, stealth: 16, fly: 8 },
  Diminutive: { acAttack: 4, cmb: -4, stealth: 12, fly: 6 },
  Tiny: { acAttack: 2, cmb: -2, stealth: 8, fly: 4 },
  Small: { acAttack: 1, cmb: -1, stealth: 4, fly: 2 },
  Medium: { acAttack: 0, cmb: 0, stealth: 0, fly: 0 },
  Large: { acAttack: -1, cmb: 1, stealth: -4, fly: -2 },
  Huge: { acAttack: -2, cmb: 2, stealth: -8, fly: -4 },
  Gargantuan: { acAttack: -4, cmb: 4, stealth: -12, fly: -6 },
  Colossal: { acAttack: -8, cmb: 8, stealth: -16, fly: -8 },
};

/** Final ability scores after racial adjustments. `race` is a race's numbers, or a race id. `chosenBonus` is one ability or a list. */
export function applyRace(raceOrId, base, chosenBonus) {
  const race = typeof raceOrId === 'string' ? RACES[raceOrId] : raceOrId;
  const out = { ...base };
  if (!race) return out;
  for (const [ab, n] of Object.entries(race.abilities || {})) out[ab] += n;
  const picks = [...new Set([].concat(chosenBonus).filter((ab) => ab in out))];
  if (race.chooseBonus) for (const ab of picks.slice(0, race.secondBonus ? 2 : 1)) out[ab] += 2;
  return out;
}
