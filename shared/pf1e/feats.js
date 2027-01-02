// Core Rulebook feats that change numbers on the sheet, matched by the last part of the feat's id.
// `choice` says what the player picks when taking the feat: a skill, a weapon, a spell school or a spell.
// A `spell` feat names the list and level it's picked from, and how many times a day it's cast.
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

  // A psychic spell cast as a spell-like ability, a different one each time the feat is taken.
  'psychic-adept': { choice: 'spell', spell: { list: 'psychic', level: 0, perDay: 3, dc: 10 } },
  'psychic-disciple': { choice: 'spell', spell: { list: 'psychic', level: 1, perDay: 2, dc: 11 } },
};

/** The feat's numbers from its rules library id, or null if it doesn't change the sheet. */
export function featInfo(featId) {
  const slug = String(featId).split('/').pop();
  return String(featId).includes('feats/') ? FEATS[slug] || null : null;
}

/** What a feat asks the player to choose ('skill', 'weapon', 'school' or 'spell'), or null. */
export const featChoice = (featId) => featInfo(featId)?.choice || null;

export const SPELL_SCHOOLS = ['abjuration', 'conjuration', 'divination', 'enchantment', 'evocation', 'illusion', 'necromancy', 'transmutation'];

// Feats the rules let you take more than once, like Extra Hex (ids without the "pf1e:" in front).
const REPEATABLE = new Set([
  'acg:feats/evolved-companion', 'acg:feats/evolved-summoned-monster', 'acg:feats/extra-arcanist-exploit',
  'acg:feats/extra-inspiration', 'acg:feats/extra-investigator-talent', 'acg:feats/extra-panache',
  'acg:feats/extra-reservoir', 'acg:feats/extra-slayer-talent', 'acg:feats/favored-enemy-spellcasting',
  'acg:feats/manifested-blood', 'acg:feats/quicken-blessing', 'acg:feats/skilled-rager', 'acg:feats/slow-faller',
  'acg:feats/talented-magician', 'acg:feats/unfettered-familiar', 'apg:feats/elemental-focus',
  'apg:feats/elemental-spell', 'apg:feats/expanded-arcana', 'apg:feats/extra-bombs', 'apg:feats/extra-discovery',
  'apg:feats/extra-hex', 'apg:feats/extra-rage-power', 'apg:feats/extra-revelation', 'apg:feats/extra-rogue-talent',
  'apg:feats/favored-defense', 'apg:feats/greater-elemental-focus', 'apg:feats/greater-shield-specialization',
  'apg:feats/major-spell-expertise', 'apg:feats/minor-spell-expertise', 'apg:feats/practiced-tactician',
  'apg:feats/preferred-spell', 'apg:feats/shield-specialization',
  'arg:races/catfolk/catfolk-rogue-talents/catfolk-feats/catfolk-exemplar',
  'arg:races/dhampirs/new-racial-rules/dhampir-feats/diverse-palate',
  'arg:races/elves/new-racial-rules/elven-feats/attuned-to-the-wild',
  'arg:races/fetchlings/new-racial-rules/fetchling-feats/shadow-ghost',
  'arg:races/gnomes/new-racial-rules/gnome-feats/expanded-resistance',
  'arg:races/gnomes/new-racial-rules/gnome-feats/vast-hatred',
  'arg:races/humans/new-racial-rules/human-feats/martial-versatility',
  'arg:races/orcs/new-racial-rules/orc-feats/orc-weapon-expertise',
  'arg:races/sulis/new-racial-rules/suli-feats/extra-elemental-assault',
  'arg:races/tieflings/new-racial-rules/tiefling-feats/expanded-fiendish-resistance', 'b1:feats/ability-focus',
  'b1:feats/improved-natural-armor', 'crb:feats/alignment-channel', 'crb:feats/elemental-channel',
  'crb:feats/exotic-weapon-proficiency', 'crb:feats/extra-ki', 'crb:feats/extra-lay-on-hands',
  'crb:feats/extra-mercy', 'crb:feats/extra-performance', 'crb:feats/extra-rage', 'crb:feats/fleet',
  'crb:feats/greater-spell-focus', 'crb:feats/greater-weapon-focus', 'crb:feats/greater-weapon-specialization',
  'crb:feats/improved-critical', 'crb:feats/martial-weapon-proficiency', 'crb:feats/skill-focus',
  'crb:feats/spell-focus', 'crb:feats/weapon-focus', 'extra:feats/prestigious-spellcaster', 'crb:feats/weapon-specialization', 'ma:feats/fleet/mythic',
  'ma:feats/improved-critical/mythic', 'ma:feats/maximize-surge/mythic', 'ma:feats/mythic-spell-lore/mythic',
  'ma:feats/skill-focus/mythic', 'ma:feats/spell-focus/mythic', 'ma:feats/spontaneous-metafocus/mythic',
  'ma:feats/weapon-focus/mythic', 'ma:feats/weapon-specialization/mythic', 'oa:feats/efficient-focus-shift',
  'oa:feats/extend-resonant-power', 'oa:feats/extended-stare', 'oa:feats/extra-amplification',
  'oa:feats/extra-mesmerist-tricks', 'oa:feats/extra-wild-talent', 'oa:feats/implement-focus',
  'oa:feats/psychic-adept', 'oa:feats/psychic-disciple', 'oa:feats/rapid-focus-shift',
  'oa:feats/strong-implement-link', 'oa:feats/third-eye', 'pu:feats/extra-unchained-rogue-talent',
  'uc:feats/defensive-weapon-training', 'uc:feats/domain-strike', 'uc:feats/extra-grit', 'uc:feats/hex-strike',
  'uc:feats/rapid-reload', 'uc:feats/revelation-strike', 'uc:feats/school-strike', 'uc:feats/slayers-knack',
  'uc:feats/sorcerous-strike', 'ui:feats/brilliant-spell-preparation', 'um:feats/abundant-revelations',
  'um:feats/evolved-familiar', 'um:feats/extra-arcana', 'um:feats/extra-arcane-pool',
  'um:feats/extra-cantrips-or-orisons', 'um:feats/extra-summons', 'um:feats/favored-judgment',
  'um:feats/greater-wild-empathy', 'um:feats/improved-eldritch-heritage', 'um:feats/prodigy',
  'um:feats/spell-specialization', 'um:feats/spontaneous-metafocus', 'um:feats/extra-evolution',
  'um:rules/words-of-power/experimental-spellcaster', 'um:rules/words-of-power/extra-word', 'uw:feats/animal-call',
  'uw:feats/beast-hunter', 'uw:feats/boon-companion', 'uw:feats/climbing-vine', 'uw:feats/energized-wild-shape',
  'uw:feats/feral-grace',
].map((id) => `pf1e:${id}`));

/** Whether a feat can be taken more than once. */
export const repeatable = (featId) => REPEATABLE.has(String(featId));

// The levels an occultist learns an implement school at.
const IMPLEMENT_LEVELS = [1, 1, 2, 6, 10, 14, 18];
const EVERY_FIVE = 'once, then again at 5th, 10th, 15th and 20th';

// Feats the rules cap: id -> (levels in a class, copies of a feat) => [most copies, why].
const LIMITS = {
  'um:feats/extra-summons': (lv) => [1 + Math.floor(lv('summoner') / 5), `${EVERY_FIVE} summoner level`],
  'um:feats/extra-evolution': (lv) => [1 + Math.floor(lv('summoner') / 5), `${EVERY_FIVE} summoner level`],
  'uc:feats/extra-grit': (lv) => (lv('gunslinger') ? [Infinity] : [1, 'more than once only with gunslinger levels']),
  'acg:feats/extra-panache': (lv) => (lv('swashbuckler') ? [Infinity] : [1, 'more than once only with swashbuckler levels']),
  'acg:feats/extra-inspiration': (lv) => (lv('investigator') ? [Infinity] : [1, 'more than once only with investigator levels']),
  'oa:feats/extra-focus-power': (lv) => [Math.min(7, IMPLEMENT_LEVELS.filter((l) => l <= lv('occultist')).length), 'once for each implement school known'],
  'ma:feats/fleet/mythic': (lv, copies) => (copies('pf1e:crb:feats/fleet') ? [copies('pf1e:crb:feats/fleet'), 'no more times than Fleet'] : [0, 'needs Fleet first']),
  'oa:feats/extra-wild-talent': (lv) => (lv('kineticist') >= 6 ? [Infinity] : [0, 'needs kineticist level 6']),
};

const nameOf = (id) => String(id).replace(/\/mythic$/, '').split('/').pop().split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
  + (/\/mythic$/.test(id) ? ' (mythic)' : '');

/**
 * Feats taken more times than the rules allow, as sentences. feats are ids or { id }; classes are { id, levels },
 * an unchained class counting as the class.
 */
export function featLimitProblems(feats = [], classes = []) {
  const ids = feats.map((f) => String(typeof f === 'string' ? f : f?.id));
  const copies = (id) => ids.filter((x) => x === id).length;
  const lv = (name) => classes.filter((k) => new RegExp(`classes/${name}(-unchained)?$`).test(k?.id)).reduce((n, k) => n + (Number(k.levels) || 0), 0);
  return [...new Set(ids)].flatMap((id) => {
    const rule = LIMITS[id.replace(/^pf1e:/, '')];
    if (!rule) return [];
    const [max, why] = rule(lv, copies);
    const n = copies(id);
    if (n <= max) return [];
    if (max === 0) return [`${nameOf(id)} ${why}.`];
    return [`${nameOf(id)} can be taken ${max === 1 ? 'once' : `${max} times`} here (${why}), not ${n}.`];
  });
}
