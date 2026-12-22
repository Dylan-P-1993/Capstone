// Core Rulebook feats that change numbers on the sheet, matched by the last part of the feat's id.
// `choice` says what the player picks when taking the feat: a skill, a weapon or a spell school.
// Effects that only apply sometimes have a `note`, which can use {bab}, {pa} and other numbers the sheet fills in.

// Feats that give +2 on two skills, rising to +4 once that skill has 10 ranks.
const PAIR = (a, b) => ({ skillPair: [a, b] });

export const FEATS = {
  // Skills
  acrobatic: PAIR('Acrobatics', 'Fly'),
  alertness: PAIR('Perception', 'Sense Motive'),
  'animal-affinity': PAIR('Handle Animal', 'Ride'),
  athletic: PAIR('Climb', 'Swim'),
  deceitful: PAIR('Bluff', 'Disguise'),
  'deft-hands': PAIR('Disable Device', 'Sleight of Hand'),
  'magical-aptitude': PAIR('Spellcraft', 'Use Magic Device'),
  persuasive: PAIR('Diplomacy', 'Intimidate'),
  'self-sufficient': PAIR('Heal', 'Survival'),
  stealthy: PAIR('Escape Artist', 'Stealth'),
  'skill-focus': { choice: 'skill', skillFocus: true },
  'intimidating-prowess': { strToIntimidate: true },

  // Defense, saves and initiative
  dodge: { dodge: 1 },
  'shield-focus': { shieldBonus: 1 },
  'greater-shield-focus': { shieldBonus: 1 },
  toughness: { toughness: true },
  'great-fortitude': { saves: { fortitude: 2 } },
  'lightning-reflexes': { saves: { reflex: 2 } },
  'iron-will': { saves: { will: 2 } },
  'improved-initiative': { initiative: 4 },
  fleet: { fleet: 5 },
  'agile-maneuvers': { agileManeuvers: true },

  // Weapons
  'weapon-finesse': { finesse: true },
  'weapon-focus': { choice: 'weapon', attack: 1 },
  // Proficiency with one more weapon (see proficiency in character.js).
  'martial-weapon-proficiency': { choice: 'weapon' },
  'exotic-weapon-proficiency': { choice: 'weapon' },
  'greater-weapon-focus': { choice: 'weapon', attack: 1 },
  'weapon-specialization': { choice: 'weapon', damage: 2 },
  'greater-weapon-specialization': { choice: 'weapon', damage: 2 },
  'improved-critical': { choice: 'weapon', improvedCritical: true },

  // Options you choose to use in a fight
  'power-attack': { note: ['attack', 'Power Attack: −{paAttack} melee attack, +{paDamage} damage (+{paDamage2h} two-handed)'] },
  'deadly-aim': { note: ['attack', 'Deadly Aim: −{paAttack} ranged attack, +{paDamage} damage'] },
  'combat-expertise': { note: ['ac', 'Combat Expertise: −{paAttack} attack, +{paAttack} dodge bonus to AC'] },
  'point-blank-shot': { note: ['attack', 'Point-Blank Shot: +1 ranged attack and damage within 30 ft.'] },
  'rapid-shot': { note: ['attack', 'Rapid Shot: one extra ranged attack at your highest bonus, −2 on all ranged attacks'] },
  manyshot: { note: ['attack', 'Manyshot: your first ranged attack fires two arrows'] },
  'two-weapon-fighting': { note: ['attack', 'Two-Weapon Fighting: −2 main hand and −2 off hand with a light off-hand weapon (−4 otherwise)'] },
  'improved-two-weapon-fighting': { note: ['attack', 'Improved Two-Weapon Fighting: a second off-hand attack at −5'] },
  'greater-two-weapon-fighting': { note: ['attack', 'Greater Two-Weapon Fighting: a third off-hand attack at −10'] },
  'vital-strike': { note: ['attack', 'Vital Strike: roll weapon damage dice twice on a single attack'] },
  'improved-vital-strike': { note: ['attack', 'Improved Vital Strike: roll weapon damage dice three times'] },
  'greater-vital-strike': { note: ['attack', 'Greater Vital Strike: roll weapon damage dice four times'] },
  cleave: { note: ['attack', 'Cleave: an extra attack on an adjacent foe if you hit; −2 AC until your next turn'] },
  mobility: { note: ['ac', 'Mobility: +4 dodge bonus to AC against attacks of opportunity from moving'] },
  'combat-reflexes': { note: ['attack', 'Combat Reflexes: {aoo} attacks of opportunity a round'] },
  'combat-casting': { note: ['other', 'Combat Casting: +4 concentration to cast defensively or while grappled'] },
  'spell-focus': { choice: 'school', note: ['other', 'Spell Focus ({choice}): +1 to the save DC of {choice} spells'] },
  'greater-spell-focus': { choice: 'school', note: ['other', 'Greater Spell Focus ({choice}): another +1 to the save DC of {choice} spells'] },
  'spell-penetration': { note: ['other', 'Spell Penetration: +2 on caster level checks to overcome spell resistance'] },
  'greater-spell-penetration': { note: ['other', 'Greater Spell Penetration: another +2 on caster level checks against spell resistance'] },
  endurance: { note: ['skills', 'Endurance: +4 on checks and saves against exhaustion, forced marches, hunger, thirst, heat and cold'] },
  diehard: { note: ['other', 'Diehard: stay conscious and act while at −1 to −{con} HP'] },
  'improved-unarmed-strike': { note: ['attack', 'Improved Unarmed Strike: unarmed strikes deal lethal damage and don’t provoke'] },
  'blind-fight': { note: ['attack', 'Blind-Fight: reroll miss chances from concealment'] },
  'improved-bull-rush': { note: ['cmd', 'Improved Bull Rush: +2 to bull rush, and +2 CMD against it'] },
  'improved-disarm': { note: ['cmd', 'Improved Disarm: +2 to disarm, and +2 CMD against it'] },
  'improved-feint': { note: ['skills', 'Improved Feint: feint as a move action'] },
  'improved-grapple': { note: ['cmd', 'Improved Grapple: +2 to grapple, and +2 CMD against it'] },
  'improved-overrun': { note: ['cmd', 'Improved Overrun: +2 to overrun, and +2 CMD against it'] },
  'improved-sunder': { note: ['cmd', 'Improved Sunder: +2 to sunder, and +2 CMD against it'] },
  'improved-trip': { note: ['cmd', 'Improved Trip: +2 to trip, and +2 CMD against it'] },
  'greater-bull-rush': { note: ['cmd', 'Greater Bull Rush: another +2 to bull rush'] },
  'greater-disarm': { note: ['cmd', 'Greater Disarm: another +2 to disarm'] },
  'greater-grapple': { note: ['cmd', 'Greater Grapple: another +2 to grapple'] },
  'greater-overrun': { note: ['cmd', 'Greater Overrun: another +2 to overrun'] },
  'greater-sunder': { note: ['cmd', 'Greater Sunder: another +2 to sunder'] },
  'greater-trip': { note: ['cmd', 'Greater Trip: another +2 to trip'] },
  'stand-still': { note: ['cmd', 'Stand Still: stop a foe’s movement with a combat maneuver check'] },
  'lunge': { note: ['attack', 'Lunge: +5 ft. reach until your next turn, −2 AC'] },
};

/** The feat's numbers from its rules library id, or null if it doesn't change the sheet. */
export function featInfo(featId) {
  const slug = String(featId).split('/').pop();
  return String(featId).includes('feats/') ? FEATS[slug] || null : null;
}

/** What a feat asks the player to choose ('skill', 'weapon' or 'school'), or null. */
export const featChoice = (featId) => featInfo(featId)?.choice || null;

export const SPELL_SCHOOLS = ['abjuration', 'conjuration', 'divination', 'enchantment', 'evocation', 'illusion', 'necromancy', 'transmutation'];
