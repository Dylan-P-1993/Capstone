// Alternate racial traits and heritages: the swaps a race can make for some of its normal traits.
// Taking one turns off the parts of the sheet the replaced trait gave, then adds what the new trait gives.
// Anything the sheet can't track shows as the trait's rules text instead.

import { ARG_DETAILS, MORE_ALTERNATES } from './moreAlternates.js';
import { RACE_FAMILIARITY, RACE_LANGUAGES } from './proficiencies.js';

const ABILITIES = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

// Each race's alternate racial traits from the Advanced Race Guide: [slug, name, traits it replaces, folder].
// The folder is only set when the rules entry is somewhere other than alternate-racial-traits.
export const ALTERNATES = {
  aasimars: [
    ['celestial-crusader', 'Celestial Crusader', ['celestial resistance','skilled']],
    ['deathless-spirit', 'Deathless Spirit', ['celestial resistance']],
    ['exalted-resistance', 'Exalted Resistance', ['celestial resistance']],
    ['halo', 'Halo', ['darkvision']],
    ['heavenborn', 'Heavenborn', ['skilled','spell-like ability']],
    ['immortal-spark', 'Immortal Spark', ['skilled','spell-like ability']],
    ['incorruptible', 'Incorruptible', ['spell-like ability']],
    ['scion-of-humanity', 'Scion of Humanity', ['celestial language','native subtype']],
    ['truespeaker', 'Truespeaker', ['skilled']],
  ],
  catfolk: [
    ['cats-claws', 'Cat’s Claws', ['natural hunter']],
    ['clever-cat', 'Clever Cat', ['natural hunter']],
    ['climber', 'Climber', ['sprinter']],
    ['curiosity', 'Curiosity', ['natural hunter']],
    ['nimble-faller', 'Nimble Faller', ['sprinter']],
    ['scent', 'Scent', ['low-light vision']],
  ],
  changelings: [
    ['mist-child', 'Mist Child', ['hulking changeling']],
    ['object-of-desire', 'Object of Desire', ['green widow']],
    ['oceans-daughter', 'Ocean’s Daughter', ['sea lungs']],
  ],
  dhampirs: [
    ['dayborn', 'Dayborn', ['spell-like ability']],
    ['fangs', 'Fangs', ['spell-like ability']],
    ['vampiric-empathy', 'Vampiric Empathy', ['manipulative']],
  ],
  drow: [
    ['ambitious-schemer', 'Ambitious Schemer', ['keen sight']],
    ['ancestral-grudge', 'Ancestral Grudge', ['poison use']],
    ['blasphemous-covenant', 'Blasphemous Covenant', ['keen senses','poison use']],
    ['darklands-stalker', 'Darklands Stalker', ['spell-like ability']],
    ['seducer', 'Seducer', ['drow immunities']],
    ['surface-infiltrator', 'Surface Infiltrator', ['darkvision','light blindness']],
  ],
  duergar: [
    ['blood-enmity', 'Blood Enmity', ['invisibility']],
    ['daysighted', 'Daysighted', ['light sensitivity']],
    ['deep-magic', 'Deep Magic', ['enlarge person','invisibility']],
    ['dwarf-traits', 'Dwarf Traits', ['stability']],
  ],
  dwarves: [
    ['ancient-enmity', 'Ancient Enmity', ['hatred'], 'alternate-racial-rules'],
    ['craftsman', 'Craftsman', ['greed'], 'alternate-racial-rules'],
    ['deep-warrior', 'Deep Warrior', ['defensive training'], 'alternate-racial-rules'],
    ['giant-hunter', 'Giant Hunter', ['hatred'], 'alternate-racial-rules'],
    ['lorekeeper', 'Lorekeeper', ['greed'], 'alternate-racial-rules'],
    ['magic-resistant', 'Magic Resistant', ['hardy'], 'alternate-racial-rules'],
    ['minesight', 'Minesight', ['darkvision'], 'alternate-racial-rules'],
    ['relentless', 'Relentless', ['stability'], 'alternate-racial-rules'],
    ['rock-stepper', 'Rock Stepper', ['stonecunning'], 'alternate-racial-rules'],
    ['saltbeard', 'Saltbeard', ['defensive training','hatred','stonecunning'], 'alternate-racial-rules'],
    ['sky-sentinel', 'Sky Sentinel', ['defensive training','hatred','stonecunning'], 'alternate-racial-rules'],
    ['stonesinger', 'Stonesinger', ['stonecunning'], 'alternate-racial-rules'],
    ['stubborn', 'Stubborn', ['hardy'], 'alternate-racial-rules'],
    ['surface-survivalist', 'Surface Survivalist', ['darkvision'], 'alternate-racial-rules'],
    ['wyrmscourged', 'Wyrmscourged', ['defensive training','hatred','stonecunning'], 'alternate-racial-rules'],
    ['xenophobic', 'Xenophobic', ['normal languages'], 'alternate-racial-rules'],
  ],
  elves: [
    ['arcane-focus', 'Arcane Focus', ['weapon familiarity'], 'alternate-racial-rules'],
    ['darkvision', 'Darkvision', ['low-light vision'], 'alternate-racial-rules'],
    ['desert-runner', 'Desert Runner', ['elven magic'], 'alternate-racial-rules'],
    ['dreamspeaker', 'Dreamspeaker', ['elven immunities'], 'alternate-racial-rules'],
    ['elemental-resistance', 'Elemental Resistance', ['elven immunities'], 'alternate-racial-rules'],
    ['envoy', 'Envoy', ['elven magic'], 'alternate-racial-rules'],
    ['eternal-grudge', 'Eternal Grudge', ['elven magic'], 'alternate-racial-rules'],
    ['fleet-footed', 'Fleet-Footed', ['keen senses','weapon familiarity'], 'alternate-racial-rules'],
    ['lightbringer', 'Lightbringer', ['elven immunities','elven magic'], 'alternate-racial-rules'],
    ['silent-hunter', 'Silent Hunter', ['elven magic'], 'alternate-racial-rules'],
    ['spirit-of-the-waters', 'Spirit of the Waters', ['elven magic','weapon familiarity'], 'alternate-racial-rules'],
    ['urbanite', 'Urbanite', ['keen senses'], 'alternate-racial-rules'],
    ['woodcraft', 'Woodcraft', ['elven magic'], 'alternate-racial-rules'],
  ],
  fetchlings: [
    ['emissary', 'Emissary', ['shadow blending']],
    ['gloom-shimmer', 'Gloom Shimmer', ['spell-like ability']],
    ['shadow-magic', 'Shadow Magic', ['skilled']],
    ['subtle-manipulator', 'Subtle Manipulator', ['spell-like ability']],
    ['world-walker', 'World Walker', ['skilled']],
  ],
  gillmen: [
    ['riverfolk', 'Riverfolk', ['water dependent']],
    ['slimehunter', 'Slimehunter', ['enchantment resistance']],
    ['throwback', 'Throwback', ['amphibious','water dependent']],
  ],
  gnomes: [
    ['academician', 'Academician', ['obsessive'], 'alternate-racial-rules'],
    ['bond-to-the-land', 'Bond to the Land', ['defensive training','hatred'], 'alternate-racial-rules'],
    ['darkvision', 'Darkvision', ['low-light vision','keen senses'], 'alternate-racial-rules'],
    ['eternal-hope', 'Eternal Hope', ['defensive training','hatred'], 'alternate-racial-rules'],
    ['explorer', 'Explorer', ['hatred','obsessive'], 'alternate-racial-rules'],
    ['fell-magic', 'Fell Magic', ['gnome magic'], 'alternate-racial-rules'],
    ['gift-of-tongues', 'Gift of Tongues', ['defensive training','hatred'], 'alternate-racial-rules'],
    ['knack-with-poison', 'Knack with Poison', ['illusion resistance','obsessive'], 'alternate-racial-rules'],
    ['magical-linguist', 'Magical Linguist', ['gnome magic','illusion resistance'], 'alternate-racial-rules'],
    ['master-tinker', 'Master Tinker', ['defensive training','hatred'], 'alternate-racial-rules'],
    ['pyromaniac', 'Pyromaniac', ['gnome magic','illusion resistance'], 'alternate-racial-rules'],
    ['warden-of-nature', 'Warden of Nature', ['defensive training','hatred'], 'alternate-racial-rules'],
  ],
  goblins: [
    ['cave-crawler', 'Cave Crawler', ['fast movement']],
    ['city-scavenger', 'City Scavenger', ['skilled']],
    ['eat-anything', 'Eat Anything', ['skilled']],
    ['over-sized-ears', 'Over-Sized Ears', ['skilled']],
    ['tree-runner', 'Tree Runner', ['skilled']],
    ['weapon-familiarity', 'Weapon Familiarity', ['skilled']],
  ],
  gripplis: [
    ['glider', 'Glider', ['swamp stride']],
    ['jumper', 'Jumper', ['camouflage']],
    ['princely', 'Princely', ['swamp stride','weapon familiarity']],
    ['toxic-skin-ex', 'Toxic Skin', ['swamp stride','camouflage']],
  ],
  'half-elves': [
    ['ancestral-arms', 'Ancestral Arms', ['adaptability'], 'alternate-racial-rules'],
    ['arcane-training', 'Arcane Training', ['multitalented'], 'alternate-racial-rules'],
    ['drow-magic', 'Drow Magic', ['adaptability','multitalented'], 'alternate-racial-rules'],
    ['drow-blooded', 'Drow-Blooded', ['low-light vision'], 'alternate-racial-rules'],
    ['dual-minded', 'Dual Minded', ['adaptability'], 'alternate-racial-rules'],
    ['integrated', 'Integrated', ['adaptability'], 'alternate-racial-rules'],
    ['sociable', 'Sociable', ['adaptability'], 'alternate-racial-rules'],
    ['wary', 'Wary', ['keen senses'], 'alternate-racial-rules'],
    ['water-child', 'Water Child', ['adaptability','multitalented'], 'alternate-racial-rules'],
  ],
  'half-orcs': [
    ['acute-darkvision', 'Acute Darkvision', ['orc ferocity'], 'alternate-racial-rules'],
    ['beastmaster', 'Beastmaster', ['orc ferocity'], 'alternate-racial-rules'],
    ['bestial', 'Bestial', ['orc ferocity'], 'alternate-racial-rules'],
    ['cavewight', 'Cavewight', ['intimidating'], 'alternate-racial-rules'],
    ['chain-fighter', 'Chain Fighter', ['weapon familiarity'], 'alternate-racial-rules'],
    ['city-raised', 'City-Raised', ['weapon familiarity'], 'alternate-racial-rules'],
    ['forest-walker', 'Forest Walker', ['darkvision'], 'alternate-racial-rules'],
    ['gatecrasher', 'Gatecrasher', ['orc ferocity'], 'alternate-racial-rules'],
    ['rock-climber', 'Rock Climber', ['intimidating'], 'alternate-racial-rules'],
    ['sacred-tattoo', 'Sacred Tattoo', ['orc ferocity'], 'alternate-racial-rules'],
    ['scavenger', 'Scavenger', ['intimidating'], 'alternate-racial-rules'],
    ['shamans-apprentice', 'Shaman’s Apprentice', ['intimidating'], 'alternate-racial-rules'],
    ['skilled', 'Skilled', ['darkvision'], 'alternate-racial-rules'],
    ['toothy', 'Toothy', ['orc ferocity'], 'alternate-racial-rules'],
  ],
  halflings: [
    ['adaptable-luck', 'Adaptable Luck', ['halfling luck'], 'alternate-racial-rules'],
    ['craven', 'Craven', ['fearless','halfling luck'], 'alternate-racial-rules'],
    ['fleet-of-foot', 'Fleet of Foot', ['slow speed','sure-footed'], 'alternate-racial-rules'],
    ['ingratiating', 'Ingratiating', ['keen senses','sure-footed'], 'alternate-racial-rules'],
    ['low-blow', 'Low Blow', ['keen senses'], 'alternate-racial-rules'],
    ['outrider', 'Outrider', ['sure-footed'], 'alternate-racial-rules'],
    ['polyglot', 'Polyglot', ['keen senses','halfling language'], 'alternate-racial-rules'],
    ['practicality', 'Practicality', ['fearless','sure-footed'], 'alternate-racial-rules'],
    ['shiftless', 'Shiftless', ['sure-footed'], 'alternate-racial-rules'],
    ['swift-as-shadows', 'Swift as Shadows', ['sure-footed'], 'alternate-racial-rules'],
    ['underfoot', 'Underfoot', ['halfling luck'], 'alternate-racial-rules'],
    ['wanderlust', 'Wanderlust', ['fearless','halfling luck'], 'alternate-racial-rules'],
    ['warslinger', 'Warslinger', ['sure-footed'], 'alternate-racial-rules'],
  ],
  hobgoblins: [
    ['bandy-legged', 'Bandy-Legged', []],
    ['battle-hardened', 'Battle-Hardened', ['sneaky']],
    ['engineer', 'Engineer', ['sneaky']],
    ['fearsome', 'Fearsome', ['sneaky']],
    ['magehunter', 'Magehunter', ['sneaky']],
    ['pit-boss', 'Pit Boss', ['sneaky']],
    ['scarred', 'Scarred', ['darkvision']],
    ['slave-hunter', 'Slave Hunter', ['sneaky']],
    ['unfit', 'Unfit', ['sneaky']],
  ],
  humans: [
    ['adoptive-parentage', 'Adoptive Parentage', ['bonus feat'], 'alternate-racial-rules'],
    ['dual-talent', 'Dual Talent', ['+2 bonus to any one ability score','bonus feat','skilled'], 'alternate-racial-rules'],
    ['eye-for-talent', 'Eye for Talent', ['bonus feat'], 'alternate-racial-rules'],
    ['focused-study', 'Focused Study', ['bonus feat'], 'alternate-racial-rules'],
    ['heart-of-the-fields', 'Heart of the Fields', ['skilled'], 'alternate-racial-rules'],
    ['heart-of-the-mountains', 'Heart of the Mountains', ['skilled'], 'alternate-racial-rules'],
    ['heart-of-the-sea', 'Heart of the Sea', ['skilled'], 'alternate-racial-rules'],
    ['heart-of-the-slums', 'Heart of the Slums', ['skilled'], 'alternate-racial-rules'],
    ['heart-of-the-snows', 'Heart of the Snows', ['skilled'], 'alternate-racial-rules'],
    ['heart-of-the-streets', 'Heart of the Streets', ['skilled'], 'alternate-racial-rules'],
    ['heart-of-the-sun', 'Heart of the Sun', ['skilled'], 'alternate-racial-rules'],
    ['heart-of-the-wilderness', 'Heart of the Wilderness', ['skilled'], 'alternate-racial-rules'],
    ['heroic', 'Heroic', ['bonus feat'], 'alternate-racial-rules'],
    ['mixed-heritage', 'Mixed Heritage', ['bonus feat'], 'alternate-racial-rules'],
    ['silver-tongued', 'Silver Tongued', ['skilled'], 'alternate-racial-rules'],
  ],
  ifrits: [
    ['desert-mirage', 'Desert Mirage', ['fire affinity']],
    ['efreeti-magic', 'Efreeti Magic', ['spell-like ability']],
    ['fire-in-the-blood', 'Fire in the Blood', ['fire affinity']],
    ['fire-insight', 'Fire Insight', ['fire affinity']],
    ['fire-starter', 'Fire-Starter', ['fire affinity']],
    ['forge-hardened', 'Forge-Hardened', ['spell-like ability']],
    ['hypnotic', 'Hypnotic', ['fire affinity']],
    ['wildfire-heart', 'Wildfire Heart', ['energy resistance']],
  ],
  kitsune: [
    ['gregarious-ex', 'Gregarious', ['agile']],
  ],
  kobolds: [
    ['beast-bond', 'Beast Bond', ['crafty']],
    ['dragon-scaled', 'Dragon-Scaled', ['armor']],
    ['gliding-wings', 'Gliding Wings', ['crafty']],
    ['jester', 'Jester', ['crafty']],
  ],
  merfolk: [
    ['darkvision', 'Darkvision', ['low-light vision']],
    ['seasinger', 'Seasinger', ['low-light vision']],
    ['strongtail', 'Strongtail', []],
  ],
  nagaji: [
    ['hypnotic-gaze-sp', 'Hypnotic Gaze', ['serpent’s sense']],
  ],
  orcs: [
    ['dayrunner', 'Dayrunner', ['light sensitivity']],
    ['feral', 'Feral', ['weapon familiarity','automatic languages']],
    ['smeller', 'Smeller', ['ferocity','weapon familiarity']],
    ['squalid', 'Squalid', ['ferocity']],
  ],
  oreads: [
    ['crystalline-form', 'Crystalline Form', ['earth affinity']],
    ['earth-insight', 'Earth Insight', ['earth affinity']],
    ['ferrous-growth', 'Ferrous Growth', ['spell-like ability']],
    ['fertile-soil', 'Fertile Soil', ['earth affinity']],
    ['granite-skin', 'Granite Skin', ['energy resistance']],
    ['mountain-born', 'Mountain-Born', ['spell-like ability']],
    ['stone-in-the-blood', 'Stone in the Blood', ['earth affinity']],
    ['treacherous-earth', 'Treacherous Earth', ['spell-like ability']],
  ],
  ratfolk: [
    ['cornered-fury', 'Cornered Fury', ['swarming']],
    ['scent', 'Scent', ['tinker']],
    ['skulk', 'Skulk', ['tinker']],
    ['unnatural', 'Unnatural', ['rodent empathy']],
  ],
  samsarans: [
    ['mystic-past-life-su', 'Mystic Past Life', ['shards of the past']],
  ],
  strix: [
    ['dayguard', 'Dayguard', ['nocturnal']],
    ['frightening', 'Frightening', ['nocturnal']],
    ['nimble', 'Nimble', ['suspicious']],
    ['tough', 'Tough', ['suspicious']],
    ['wing-clipped', 'Wing-Clipped', ['flight']],
  ],
  sulis: [
    ['energy-strike-su', 'Energy Strike', ['elemental assault']],
  ],
  svirfneblin: [
    ['healthy', 'Healthy', ['fortunate']],
    ['stoneseer', 'Stoneseer', ['svirfneblin magic']],
  ],
  sylphs: [
    ['air-insight', 'Air Insight', ['air affinity']],
    ['breeze-kissed', 'Breeze-Kissed', ['air affinity']],
    ['like-the-wind', 'Like the Wind', ['energy resistance']],
    ['sky-speaker', 'Sky Speaker', ['spell-like ability']],
    ['storm-in-the-blood', 'Storm in the Blood', ['air affinity']],
    ['thunderous-resilience', 'Thunderous Resilience', ['energy resistance']],
    ['weather-savvy', 'Weather Savvy', ['spell-like ability']],
    ['whispering-wind', 'Whispering Wind', ['spell-like ability']],
  ],
  tengus: [
    ['carrion-sense', 'Carrion Sense', ['gifted linguist']],
    ['claw-attack', 'Claw Attack', ['swordtrained']],
    ['exotic-weapon-training', 'Exotic Weapon Training', ['swordtrained']],
    ['glide', 'Glide', ['gifted linguist']],
  ],
  tieflings: [
    ['beguiling-liar', 'Beguiling Liar', ['skilled']],
    ['fiendish-sprinter', 'Fiendish Sprinter', ['skilled']],
    ['maw-or-claw', 'Maw or Claw', ['spell-like ability']],
    ['prehensile-tail', 'Prehensile Tail', ['fiendish sorcery']],
    ['scaled-skin', 'Scaled Skin', ['fiendish resistance']],
    ['soul-seer', 'Soul Seer', ['spell-like ability','fiendish sorcery']],
    ['vestigial-wings', 'Vestigial Wings', ['skilled']],
  ],
  undines: [
    ['acid-breath', 'Acid Breath', ['spell-like ability']],
    ['amphibious', 'Amphibious', ['spell-like ability']],
    ['deepsight', 'Deepsight', ['darkvision']],
    ['hydrated-vitality', 'Hydrated Vitality', ['water affinity']],
    ['nereid-fascination', 'Nereid Fascination', ['spell-like ability']],
    ['ooze-breath', 'Ooze Breath', ['spell-like ability']],
    ['terrain-chameleon', 'Terrain Chameleon', ['energy resistance']],
    ['water-sense', 'Water Sense', ['energy resistance']],
  ],
  vanaras: [
    ['tree-stranger', 'Tree Stranger', ['climb speed']],
    ['whitecape', 'Whitecape', ['prehensile tail']],
  ],
  vishkanyas: [
    ['sensual', 'Sensual', ['keen senses']],
    ['subtle-appearance', 'Subtle Appearance', ['low-light vision']],
  ],
  wayangs: [
    ['dissolutions-child', 'Dissolution’s Child', ['shadow magic']],
  ],
};

// What each normal trait puts on the sheet, so a trait that replaces it can take it away.
// skills: racial skill bonuses; situational: notes containing this text; other keys are race fields to clear.
const SHARED_PARTS = {
  'keen senses': { skills: ['Perception'] },
  'defensive training': { situational: 'against giants' },
  'elven immunities': { situational: 'enchantment' },
  'drow immunities': { situational: 'enchantment' },
  stability: { situational: 'bull rush and trip' },
  stonecunning: { situational: 'unusual stonework' },
  'energy resistance': { resist: true },
  'weapon familiarity': { weaponFamiliarity: true },
};
const PARTS = {
  dwarves: { hatred: { situational: 'orcs and goblinoids' }, greed: { situational: 'Appraise' }, hardy: { situational: 'poison, spells' } },
  elves: { 'elven magic': { situational: ['spell resistance', 'Spellcraft'] } },
  gnomes: {
    obsessive: { skillChoices: true }, hatred: { situational: 'reptilian and goblinoid' },
    'illusion resistance': { situational: 'saves against illusion' }, 'gnome magic': { situational: 'save DC of illusion' },
  },
  'half-elves': { adaptability: { skillFocusChoice: true }, multitalented: { favoredClasses: true } },
  'half-orcs': { intimidating: { skills: ['Intimidate'] }, 'orc ferocity': { situational: 'ferocity' } },
  halflings: {
    'sure-footed': { skills: ['Acrobatics', 'Climb'] }, 'halfling luck': { saves: true }, fearless: { situational: 'fear' },
  },
  humans: { skilled: { bonusSkillRanksPerLevel: true }, 'bonus feat': { bonusFeat: true }, '+2 bonus to any one ability score': { chooseBonus: true } },
  aasimars: { skilled: { skills: ['Diplomacy', 'Perception'] }, 'celestial resistance': { resist: true } },
  catfolk: { 'natural hunter': { skills: ['Perception', 'Stealth', 'Survival'] }, sprinter: { situational: 'charging' } },
  dhampirs: { manipulative: { skills: ['Bluff', 'Perception'] } },
  drow: {},
  fetchlings: { skilled: { skills: ['Knowledge (planes)', 'Stealth'] }, 'shadow blending': { situational: 'dim light' } },
  goblins: { skilled: { skills: ['Ride', 'Stealth'] }, 'fast movement': { speed: 20 } },
  hobgoblins: { sneaky: { skills: ['Stealth'] } },
  ifrits: { 'fire affinity': { situational: 'Fire bloodline' } },
  kobolds: { crafty: { skills: ['Craft (traps)', 'Perception', 'Profession (miner)'], classSkills: ['Craft (traps)', 'Stealth'] }, armor: { naturalArmor: true } },
  orcs: { ferocity: { situational: 'Ferocity' } },
  ratfolk: { tinker: { skills: ['Craft (alchemy)', 'Perception', 'Use Magic Device'] }, 'rodent empathy': { situational: 'rodents' }, swarming: { situational: 'Swarming' } },
  tengus: { 'gifted linguist': { skills: ['Linguistics'] } },
  tieflings: { skilled: { skills: ['Bluff', 'Stealth'] }, 'fiendish resistance': { resist: true } },
  duergar: {},
  gillmen: { 'enchantment resistance': { situational: 'aboleths' }, amphibious: { swim: true, classSkills: ['Swim'] } },
  gripplis: { camouflage: { situational: 'marshes' } },
  kitsune: { agile: { skills: ['Acrobatics'] } },
  nagaji: { 'serpent’s sense': { skills: ['Perception'], situational: 'reptiles' } },
  samsarans: { 'shards of the past': { skillChoices: true } },
  strix: { suspicious: { situational: 'illusion' }, nocturnal: { situational: 'dim light' }, flight: { fly: true } },
  sulis: { 'energy resistance': { resist: true } },
  svirfneblin: { fortunate: { saves: true }, 'svirfneblin magic': { situational: 'illusion spells you cast' } },
  vanaras: { 'climb speed': { climb: true } },
  wayangs: { 'shadow magic': { situational: 'shadow spells' } },
};

// What a new trait adds that the sheet can track: race fields, racial skill bonuses and notes.
// resist and situational add to what's left; speed and the others replace it; speedBonus adds feet.
const ADDS = {
  // Traits that move a racial ability bonus to another score.
  'changelings/witchborn': { abilities: { int: 2, cha: 2, con: -2 } },
  'kitsune/keen-kitsune': { abilities: { dex: 2, int: 2, str: -2 } },
  'aasimars/deathless-spirit': { resist: 'negative energy 5' },
  'aasimars/exalted-resistance': { situational: [['saves', 'Spell resistance against evil spells and spells cast by evil outsiders (see the rules)']] },
  'catfolk/clever-cat': { skills: { Bluff: 2, Diplomacy: 2, 'Sense Motive': 2 } },
  'catfolk/climber': { climb: 20 },
  'duergar/deep-magic': { situational: [['other', '+2 on caster level checks to overcome spell resistance and on dispel checks']] },
  'dwarves/deep-warrior': { situational: [['ac', '+2 dodge bonus to AC against aberrations, and +2 on CMB to grapple them']] },
  'dwarves/saltbeard': { situational: [['attack', '+1 on attack rolls and +2 dodge bonus to AC against aquatic or water creatures']] },
  'dwarves/sky-sentinel': { situational: [['attack', '+1 on attack rolls, +2 dodge bonus to AC and +2 Perception against flying creatures']] },
  'dwarves/wyrmscourged': { situational: [['attack', '+1 on attack rolls, +2 dodge bonus to AC and +2 on saves against dragons’ abilities']] },
  'elves/fleet-footed': { initiative: 2 },
  'elves/woodcraft': { skills: { 'Knowledge (nature)': 1, Survival: 1 } },
  'fetchlings/world-walker': { skills: { Stealth: 2, 'Knowledge (nature)': 1, 'Knowledge (local)': 1 } },
  'gnomes/warden-of-nature': { situational: [['attack', '+1 on attack rolls and +2 dodge bonus to AC against aberrations, oozes and vermin']] },
  'goblins/cave-crawler': { climb: 10 },
  'goblins/tree-runner': { skills: { Acrobatics: 4, Climb: 4 } },
  'gripplis/princely': { skills: { Diplomacy: 2, Intimidate: 2 } },
  'half-elves/wary': { skills: { Bluff: 1, 'Sense Motive': 1 } },
  'half-orcs/beastmaster': { skills: { 'Handle Animal': 2 } },
  'half-orcs/bestial': { skills: { Perception: 2 } },
  'half-orcs/city-raised': { skills: { 'Knowledge (local)': 2 } },
  'half-orcs/forest-walker': { skills: { Climb: 2 } },
  'half-orcs/gatecrasher': { situational: [['cmb', '+2 on Strength checks to break objects and on sunder checks']] },
  'half-orcs/rock-climber': { skills: { Acrobatics: 1, Climb: 1 } },
  'half-orcs/sacred-tattoo': { saves: { fortitude: 1, reflex: 1, will: 1 } },
  'half-orcs/skilled': { bonusSkillRanksPerLevel: 1 },
  'halflings/fleet-of-foot': { speed: 30 },
  'halflings/underfoot': { situational: [['ac', '+1 dodge bonus to AC against larger foes, and +1 on Reflex saves against trample']] },
  'hobgoblins/bandy-legged': { speed: 20, skills: { Climb: 2, Ride: 2 }, situational: [['cmd', '+2 CMD against bull rush and trip while on solid ground']] },
  'hobgoblins/engineer': { skills: { 'Craft (alchemy)': 2, 'Knowledge (engineering)': 2 } },
  'hobgoblins/fearsome': { skills: { Intimidate: 4 } },
  'hobgoblins/scarred': { naturalArmor: 1 },
  'hobgoblins/unfit': { skills: { Bluff: 1, Diplomacy: 1 } },
  'humans/dual-talent': { chooseBonus: true, secondBonus: true },
  'humans/eye-for-talent': { skills: { 'Sense Motive': 2 } },
  'humans/heart-of-the-streets': { situational: [['saves', '+1 on Reflex saves and +1 dodge bonus to AC when next to at least two allies']] },
  'ifrits/wildfire-heart': { initiative: 4 },
  'kobolds/beast-bond': { skills: { 'Handle Animal': 2, Ride: 2 } },
  'kobolds/jester': { skills: { Diplomacy: 2 }, situational: [['skills', '+2 on Perform checks']] },
  'merfolk/strongtail': { speed: 15, swim: 30 },
  'oreads/granite-skin': { naturalArmor: 1 },
  'ratfolk/unnatural': { situational: [['ac', '+2 dodge bonus to AC against animals; −4 on Charisma-based checks to affect animals']] },
  'strix/frightening': { skills: { Intimidate: 2 } },
  'strix/wing-clipped': { skills: { Bluff: 2, Climb: 2, Diplomacy: 2 } },
  'sylphs/like-the-wind': { speedBonus: 5 },
  'sylphs/thunderous-resilience': { resist: 'sonic 5' },
  'sylphs/whispering-wind': { skills: { Stealth: 4 } },
  'tieflings/scaled-skin': { naturalArmor: 1 },
  'tieflings/vestigial-wings': { skills: { Fly: 4 } },
};

// Advanced Race Guide traits that ask for a pick: an energy type for their resistance.
const ENERGIES = ['acid', 'cold', 'electricity', 'fire'];
const CHOOSE = {
  'elves/elemental-resistance': { kind: 'energy', from: ENERGIES, value: 5 },
  'kobolds/dragon-scaled': { kind: 'energy', from: ENERGIES, value: 5 },
  'sulis/energy-strike': { kind: 'energy', from: ENERGIES, value: 5 },
  'tieflings/scaled-skin': { kind: 'energy', from: ['cold', 'electricity', 'fire'], value: 5 },
};

// Variant tiefling and aasimar heritages (Blood of Fiends and Blood of Angels). Each changes the race's ability
// scores, swaps the +2 Skilled bonuses for two other skills, and swaps its spell-like ability for another, once a day.
// note is for a skill bonus the sheet can't add, like Perform, which needs a kind.
const heritage = (key, name, ancestry, abilities, skills, spellLike, note) => ({ key, name, ancestry, abilities, skills, spellLike, note });
export const HERITAGES = {
  tieflings: [
    heritage('faultspawn', 'Faultspawn', 'asura', { dex: 2, wis: 2, int: -2 }, ['Appraise', 'Knowledge (local)'], 'hideous laughter'),
    heritage('grimspawn', 'Grimspawn', 'daemon', { dex: 2, int: 2, wis: -2 }, ['Disable Device', 'Sleight of Hand'], 'death knell'),
    heritage('foulspawn', 'Foulspawn', 'demodand', { con: 2, wis: 2, int: -2 }, ['Intimidate', 'Knowledge (religion)'], 'bear’s endurance'),
    heritage('pitborn', 'Pitborn', 'demon', { str: 2, cha: 2, int: -2 }, ['Disable Device', 'Perception'], 'shatter'),
    heritage('hellspawn', 'Hellspawn', 'devil', { con: 2, wis: 2, cha: -2 }, ['Diplomacy', 'Sense Motive'], 'pyrotechnics'),
    heritage('spitespawn', 'Spitespawn', 'div', { dex: 2, cha: 2, int: -2 }, ['Diplomacy', 'Linguistics'], 'misdirection'),
    heritage('shackleborn', 'Shackleborn', 'kyton', { con: 2, cha: 2, wis: -2 }, ['Escape Artist', 'Intimidate'], 'web'),
    heritage('hungerseed', 'Hungerseed', 'oni', { str: 2, wis: 2, cha: -2 }, ['Disguise', 'Intimidate'], 'alter self'),
    heritage('motherless', 'Motherless', 'qlippoth', { str: 2, wis: 2, int: -2 }, ['Escape Artist', 'Survival'], 'blur'),
    heritage('beastbrood', 'Beastbrood', 'rakshasa', { dex: 2, cha: 2, wis: -2 }, ['Disguise', 'Sense Motive'], 'detect thoughts'),
  ],
  aasimars: [
    heritage('idyllkin', 'Idyllkin', 'agathion', { con: 2, cha: 2 }, ['Handle Animal', 'Survival'], 'summon nature’s ally II'),
    heritage('angelkin', 'Angelkin', 'angel', { str: 2, cha: 2 }, ['Heal', 'Knowledge (planes)'], 'alter self'),
    heritage('lawbringer', 'Lawbringer', 'archon', { con: 2, wis: 2 }, ['Intimidate', 'Sense Motive'], 'continual flame'),
    heritage('musetouched', 'Musetouched', 'azata', { dex: 2, cha: 2 }, ['Diplomacy'], 'glitterdust', '+2 on Perform checks'),
    heritage('plumekith', 'Plumekith', 'garuda', { dex: 2, wis: 2 }, ['Acrobatics', 'Fly'], 'see invisibility'),
    heritage('emberkin', 'Emberkin', 'peri', { int: 2, cha: 2 }, ['Knowledge (planes)', 'Spellcraft'], 'pyrotechnics'),
  ],
};

/** "pf1e:arg:races/tieflings" -> "tieflings" */
export const raceSlug = (raceId) => String(raceId || '').split('races/')[1]?.split('/')[0] || '';

/**
 * A race's alternate traits as objects: { slug, id, name, replaces, choose? }. The Advanced Race Guide's come first, then
 * the ones from Paizo's other books (see moreAlternates.js). choose is a pick the trait asks for, like a skill or an energy type.
 */
export function alternatesFor(raceId) {
  const slug = raceSlug(raceId);
  const base = `pf1e:arg:races/${slug}/`;
  const arg = (ALTERNATES[slug] || []).map(([s, name, replaces, folder]) => ({
    slug: s, name, replaces, id: `${base}${folder ? `${folder}/` : ''}alternate-racial-traits/${s}`,
    ...ARG_DETAILS[`${slug}/${s}`], ...(CHOOSE[`${slug}/${s}`] && { choose: CHOOSE[`${slug}/${s}`] }),
  }));
  const taken = new Set(arg.map((a) => a.slug));
  return [...arg, ...(MORE_ALTERNATES[slug] || []).map((a) => ({ ...a, slug: taken.has(a.slug) ? `more-${a.slug}` : a.slug }))];
}

/** How many picks a trait asks for: Fey Magic's four spells, Focused Study's three Skill Focuses (all levels). */
export const picksWanted = (c) => (c?.slots ? c.slots.reduce((n, x) => n + x.count, 0) : c?.count || 1);
const KIND_SKILL = /^(Craft|Knowledge|Perform|Profession) \(([a-z][a-z ,'-]{0,29})\)$/;
/** Whether one pick fits what the trait asks for. */
function pickFits(c, p) {
  if (typeof p !== 'string' || !p || p.length > 60) return false;
  if (c.kind === 'skillKind') { const m = KIND_SKILL.exec(p); return Boolean(m && c.kinds.includes(m[1])); }
  if (c.kind === 'spells' || (c.kind === 'feat' && c.choice === 'skill')) return true;
  return (c.from || []).includes(p);
}
/** The picks made for a trait that asks for some: only ones that fit, at most as many as it allows. */
// The ranger's favored terrains, which Fey Magic picks one of.
export const TERRAINS = ['Cold', 'Desert', 'Forest', 'Jungle', 'Mountain', 'Plains', 'Planes', 'Swamp', 'Underground', 'Urban', 'Water'];
/** Traits tied to one terrain: Fey Magic's spells work only there. */
export const needsTerrain = (alt) => /^fey-magic/.test(alt?.slug || '');

const picksFor = (alt, choices) => {
  const list = choices.altTraitPicks?.[alt.slug];
  return Array.isArray(list) && alt.choose ? list.filter((p) => pickFits(alt.choose, p)).slice(0, picksWanted(alt.choose)) : [];
};

/** A race's heritages, if it has any. */
export const heritagesFor = (raceId) => HERITAGES[raceSlug(raceId)] || [];

/** Problems with the alternate traits and heritage picked for this race. Empty if they're fine. */
export function raceOptionProblems(raceId, choices = {}) {
  const problems = [];
  const picked = Array.isArray(choices.altTraits) ? choices.altTraits : [];
  const known = alternatesFor(raceId);
  const taken = new Map();
  for (const slug of picked) {
    const alt = known.find((a) => a.slug === slug);
    if (!alt) { problems.push('One of the alternate racial traits isn’t one this race can take.'); continue; }
    for (const r of alt.replaces) {
      if (taken.has(r)) problems.push(`${alt.name} and ${taken.get(r)} both replace ${r}. Pick one.`);
      taken.set(r, alt.name);
    }
  }
  if (new Set(picked).size !== picked.length) problems.push('Each alternate racial trait can only be taken once.');
  for (const alt of known.filter((a) => picked.includes(a.slug) && a.choose)) {
    const list = choices.altTraitPicks?.[alt.slug] || [];
    const made = Array.isArray(list) ? list.filter(Boolean) : null;
    if (!made || made.some((p) => !pickFits(alt.choose, p))) problems.push(`${alt.name}: pick from its list.`);
    else if (new Set(made).size !== made.length) problems.push(`${alt.name}: pick different ones.`);
  }
  if (choices.heritage && !heritagesFor(raceId).some((h) => h.key === choices.heritage)) problems.push('That heritage isn’t one this race has.');
  if (picked.includes('dual-talent')) {
    if (!ABILITIES.includes(choices.racialBonus2)) problems.push('Dual Talent: choose a second ability for +2.');
  }
  return problems;
}

const clearPart = (race, part) => {
  for (const [key, value] of Object.entries(part)) {
    if (key === 'skills') race.skills = Object.fromEntries(Object.entries(race.skills || {}).filter(([n]) => !value.includes(n)));
    else if (key === 'situational') {
      const texts = [].concat(value);
      race.situational = (race.situational || []).filter(([, text]) => !texts.some((t) => text.includes(t)));
    } else if (key === 'classSkills') race.classSkills = (race.classSkills || []).filter((n) => !value.includes(n));
    else if (key === 'speed') race.speed = value;
    else delete race[key];
  }
};

const addPart = (race, add) => {
  for (const [key, value] of Object.entries(add)) {
    if (key === 'skills') {
      race.skills = { ...race.skills };
      for (const [n, b] of Object.entries(value)) race.skills[n] = (race.skills[n] || 0) + b;
    } else if (key === 'situational') race.situational = [...(race.situational || []), ...value];
    else if (key === 'resist') race.resist = race.resist ? `${race.resist}, ${value}` : value;
    else if (key === 'saves') race.saves = Object.fromEntries(['fortitude', 'reflex', 'will'].map((s) => [s, (race.saves?.[s] || 0) + value[s]]));
    else if (key === 'speedBonus' || key === 'initiative' || key === 'naturalArmor') race[key] = (race[key] || 0) + value;
    else race[key] = value;
  }
};

/**
 * The race with its heritage and alternate traits worked in. Also lists the traits taken, as
 * race.chosenTraits: [{ id, name, replaces }] (a heritage has no rules entry, so it has a description instead).
 */
export function raceWithOptions(race, raceId, choices = {}) {
  if (!race) return race;
  const slug = raceSlug(raceId);
  const out = {
    ...race, skills: { ...race.skills }, situational: [...(race.situational || [])], chosenTraits: [], grantedFeats: [], traitSpells: [],
    // Weapons it's proficient with and treats as martial, and the languages it speaks and can learn (see proficiencies.js).
    weaponFamiliarity: RACE_FAMILIARITY[raceId] || null, languages: RACE_LANGUAGES[raceId] || { start: ['Common'], bonus: 'any' },
  };
  const parts = { ...SHARED_PARTS, ...PARTS[slug] };

  const h = heritagesFor(raceId).find((x) => x.key === choices.heritage);
  if (h) {
    clearPart(out, parts.skilled || {});
    out.abilities = h.abilities;
    out.skills = { ...out.skills, ...Object.fromEntries(h.skills.map((n) => [n, 2])) };
    // The heritage's Skilled bonuses are what a trait replacing Skilled takes away.
    parts.skilled = { skills: h.skills };
    if (h.note) out.situational.push(['skills', h.note]);
    out.name = `${race.name} (${h.name})`;
    out.chosenTraits.push({
      id: null, name: `${h.name} heritage`, replaces: ['ability scores', 'skilled', 'spell-like ability'],
      description: `Descended from ${/^[aeiou]/.test(h.ancestry) ? 'an' : 'a'} ${h.ancestry}. Uses ${h.spellLike} once a day as a spell-like ability instead of the usual one.`,
    });
  }

  for (const alt of alternatesFor(raceId).filter((a) => (choices.altTraits || []).includes(a.slug))) {
    for (const r of alt.replaces) if (parts[r]) clearPart(out, parts[r]);
    addPart(out, ADDS[`${slug}/${alt.slug}`] || alt.adds || {});
    // What the trait's pick gives: a skill bonus or class skill, or resistance to the energy picked.
    const picks = picksFor(alt, choices);
    const c = alt.choose;
    if (c?.kind === 'skills') {
      if (c.bonus) addPart(out, { skills: Object.fromEntries(picks.map((p) => [p, c.bonus])) });
      if (c.classSkill) out.classSkills = [...(out.classSkills || []), ...picks];
    }
    if (c?.kind === 'energy' && c.value && picks[0]) addPart(out, { resist: `${picks[0]} ${c.value}` });
    // An ability score: Kindred-Raised's +2 to one other, Orc Atavism's −2 to one mental score.
    if (c?.kind === 'ability' && picks[0]) out.abilities = { ...out.abilities, [picks[0]]: (out.abilities?.[picks[0]] || 0) + c.value };
    // A skill with a kind, like Perform (sing): a bonus, a bonus that grows with level, or a class skill.
    if (c?.kind === 'skillKind') {
      if (c.bonus) addPart(out, { skills: Object.fromEntries(picks.map((p) => [p, c.bonus])) });
      if (c.perLevel) out.levelSkills = { ...out.levelSkills, ...Object.fromEntries(picks.map((p) => [p, c.perLevel])) };
      if (c.classSkill) out.classSkills = [...(out.classSkills || []), ...(typeof c.classSkill === 'string' ? [c.classSkill] : picks)];
      out.kindSkills = [...(out.kindSkills || []), ...picks];
    }
    // A feat the trait grants with a pick (Skill Focus in the skill picked), at the levels it comes at.
    if (c?.kind === 'feat') out.grantedFeats.push(...picks.map((p, i) => ({ id: c.feat, choice: p, from: alt.name, level: c.levels?.[i] || 1 })));
    for (const id of alt.grants || []) out.grantedFeats.push({ id, choice: '', from: alt.name, level: 1 });
    // Languages a trait changes: what it speaks, and what it can learn.
    if (alt.languages) out.languages = { ...out.languages, ...alt.languages };
    // Spells it can cast once a day, like Fey Magic's.
    // Fey Magic's only work in the terrain picked, and only with Charisma 11 or more.
    const terrain = needsTerrain(alt) && TERRAINS.includes(choices.altTraitTerrain?.[alt.slug]) ? choices.altTraitTerrain[alt.slug] : null;
    if (c?.kind === 'spells') {
      out.traitSpells.push(...picks.map((p) => ({ name: p, from: alt.name, ...(needsTerrain(alt) && { minCha: 11, where: terrain }) })));
    }
    if (needsTerrain(alt) && !terrain) out.missingTerrain = [...(out.missingTerrain || []), alt.name];
    out.chosenTraits.push({ id: alt.id, name: alt.name, replaces: alt.replaces, ...(c && { picks, choose: c }) });
  }
  return out;
}
