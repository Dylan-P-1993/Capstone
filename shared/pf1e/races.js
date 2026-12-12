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

/** Final ability scores after racial adjustments. `race` is a race's numbers, or the id of a core race. */
export function applyRace(raceOrId, base, chosenBonus) {
  const race = typeof raceOrId === 'string' ? CORE_RACES[raceOrId] : raceOrId;
  const out = { ...base };
  if (!race) return out;
  for (const [ab, n] of Object.entries(race.abilities || {})) out[ab] += n;
  if (race.chooseBonus && chosenBonus) out[chosenBonus] += 2;
  return out;
}

const ABILITY_WORDS = { strength: 'str', dexterity: 'dex', constitution: 'con', intelligence: 'int', wisdom: 'wis', charisma: 'cha' };
const SKILL_NAMES = ['Acrobatics', 'Appraise', 'Bluff', 'Climb', 'Craft', 'Diplomacy', 'Disable Device', 'Disguise',
  'Escape Artist', 'Fly', 'Handle Animal', 'Heal', 'Intimidate', 'Knowledge', 'Linguistics', 'Perception', 'Perform',
  'Profession', 'Ride', 'Sense Motive', 'Sleight of Hand', 'Spellcraft', 'Stealth', 'Survival', 'Swim', 'Use Magic Device'];

// Strips tags and turns dash codes into plain minus signs.
const plainText = (html) => html.replace(/<[^>]+>/g, '').replace(/&ndash;|&minus;|–|−/g, '-')
  .replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ').trim();

/** "Tengus" -> "Tengu", "Gillmen" -> "Gillman". Names like "Catfolk" and "Drow" stay the same. */
export function singularRace(name) {
  if (/men$/.test(name)) return name.replace(/men$/, 'man');
  if (/[^s]s$/.test(name)) return name.slice(0, -1);
  return name;
}

/** Reads a race's ability changes, size, speed and simple bonuses from its Advanced Race Guide entry. */
// Bonuses that only apply sometimes, like "+2 against poison", are left out.
export function raceFromEntry({ name, body_html: html = '' }) {
  const start = html.search(/<h3>[^<]*Racial Traits<\/h3>/i);
  if (start < 0) return null;
  const rest = html.slice(start + 4);
  const end = rest.search(/<h3>/);
  const section = end < 0 ? rest : rest.slice(0, end);
  // Each trait is a heading followed by a paragraph.
  const traits = [...section.matchAll(/<h4>(.*?)<\/h4>\s*<p[^>]*>(.*?)<\/p>/g)].map((m) => [plainText(m[1]), plainText(m[2])]);

  const race = { name: singularRace(name), size: 'Medium', speed: null, abilities: {}, skills: {}, saves: {} };
  for (const [heading, text] of traits) {
    const mods = [...heading.matchAll(/([+-]\d+) (Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma)/gi)];
    if (mods.length && mods.length === heading.split(',').length) {
      for (const m of mods) race.abilities[ABILITY_WORDS[m[2].toLowerCase()]] = Number(m[1]);
    }
    if (/^\+2 to One Ability Score$/i.test(heading)) race.chooseBonus = true;
    if (/^(Small|Medium)$/i.test(heading)) race.size = heading[0].toUpperCase() + heading.slice(1).toLowerCase();
    const speed = /base (?:land )?speed of (\d+) feet/i.exec(text);
    if (speed && race.speed === null) race.speed = Number(speed[1]);

    for (const sentence of text.split(/(?<=\.)\s+/)) {
      // Only sentences that end right after "checks." count, so bonuses with conditions are skipped.
      const skill = /an? \+(\d) racial bonus on ([A-Z][A-Za-z ]+?(?:, (?:and )?[A-Z][A-Za-z ]+?)*(?:,? and [A-Z][A-Za-z ]+?)?) (?:skill )?checks\.$/.exec(sentence);
      if (skill) {
        const names = skill[2].split(/,? and |, /);
        if (names.every((n) => SKILL_NAMES.includes(n))) for (const n of names) race.skills[n] = Number(skill[1]);
      }
      const saves = /an? \+(\d) racial bonus on all saving throws\.$/.exec(sentence);
      if (saves) race.saves = { fortitude: Number(saves[1]), reflex: Number(saves[1]), will: Number(saves[1]) };
    }
  }
  // A few entries don't say their speed in a way we can read. Small races are usually slow.
  if (race.speed === null) race.speed = race.size === 'Small' ? 20 : 30;
  return race;
}
