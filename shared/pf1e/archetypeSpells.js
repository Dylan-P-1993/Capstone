// What each archetype changes about its class's spells: bonus spells, added spell lists, casting ability and more.
// Keyed by class and archetype name. Lists read "spell level: names", with "@" for the class level a spell comes at.
//   swap    replaces the class option's bonus spells at those levels (an oracle's mystery, a witch's patron)
//   only    replaces all of them, and none takes them away
//   known   spells known or in the book without picking them
//   list    spells added to the class's list, which still have to be picked
//   spirit  replaces the spells of a shaman's spirit magic
//   give    what the option of another class gives here: known spells or list spells, up to a spell level
//   borrow  spells picked from another list: { key, label, lists, at, each, perLevel, stat, schools, subs, desc, names, under, up }
//   convert spells a prepared spell can be lost for: cure, inflict, energy (the one picked), a list, domain or patron
//   cast    how the class casts instead: { stat, table, list, style: 'known' | 'prepared', from, max, plus, none }
//   slots   extra slots a day: { domain } at every level, { top } at the highest levels
import { pickedArchetypes } from './archetypes.js';

const every = (from, step, to = 20) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);
const WIZ = ['wizard'];
const NONE = { cast: { none: true } };
const ARCANE = ['wizard', 'bard', 'magus', 'witch', 'summoner', 'bloodrager', 'skald'];
const ANY = ['wizard', 'cleric', 'druid', 'bard', 'witch', 'paladin', 'ranger', 'inquisitor', 'magus', 'summoner', 'alchemist', 'bloodrager', 'shaman', 'antipaladin', 'psychic', 'mesmerist', 'occultist', 'spiritualist', 'medium'];
const SNA = '1: summon nature’s ally I; 2: summon nature’s ally II; 3: summon nature’s ally III; 4: summon nature’s ally IV; 5: summon nature’s ally V; 6: summon nature’s ally VI';
const SNA9 = `${SNA}; 7: summon nature’s ally VII; 8: summon nature’s ally VIII; 9: summon nature’s ally IX`;
const SM = '1: summon monster I; 2: summon monster II; 3: summon monster III; 4: summon monster IV; 5: summon monster V; 6: summon monster VI';
const SM9 = `${SM}; 7: summon monster VII; 8: summon monster VIII; 9: summon monster IX`;
const DROWNED = '1: hydraulic push; 2: slipstream; 3: hydraulic torrent, water breathing, ride the waves; 4: control water, fluid form';

export const ARCHETYPE_SPELLS = {
  // Alchemist
  'alchemist/metamorph': NONE,
  'alchemist/blood-alchemist': { borrow: [{ key: 'blood', label: 'Blood alchemy', lists: ['own'],
    names: '1: expeditious excavation, fabricate bullets, jury-rig, magic weapon, reinforce armaments; 2: knock, make whole, masterwork transformation, silk to steel, soften earth and stone, warp wood; 3: keen edge, magic vestment, greater magic weapon, obsidian flow, spike stones, stone shape; 4: fabricate, passwall, transmute mud to rock, transmute rock to mud; 5: flesh to stone, move earth, stone to flesh, tar pool, transmute metal to wood; 6: polymorph any object, transmute blood to acid' }] },
  'alchemist/chirurgeon': { known: '4: breath of life@10' },
  'alchemist/clone-master': { known: '3: lesser simulacrum@7; 5: simulacrum@13; 6: clone@16' },
  'alchemist/fire-bomber': { list: '4: elemental body II|fire only@10; 5: elemental body IV|fire only@14' },
  'alchemist/herbalist': { borrow: [{ key: 'natural', label: 'Natural magic (druid)', lists: ['druid'], perLevel: 2, from: 1 }], cast: { stat: 'wis' } },
  'alchemist/horticulturist': { known: SNA },
  'alchemist/mnemostiller': { known: '1: mindlink@2, placebo effect@2, thought echo@2; 2: aura alteration@5, detect mindscape@5, mindscape door@5; 3: mindwipe@8, thoughtsense@8' },
  'alchemist/preservationist': { known: '1: summon nature’s ally I@2; 2: summon nature’s ally II@5; 3: summon nature’s ally IV@8; 4: summon nature’s ally V@10; 5: summon nature’s ally VII@14; 6: summon nature’s ally IX@18' },
  'alchemist/psychonaut': { known: '2: augury@5; 3: clairaudience/clairvoyance@8, detect scrying@8, scrying@8, speak with dead@8; 4: dream@10, lesser astral projection@10, nightmare@10, plane shift@10, sending@10, telepathic bond@10; 5: moment of prescience@15; 6: foresight@17' },
  'alchemist/reanimator': { known: '3: lesser animate dead@7; 4: create undead@13; 5: create greater undead@15' },
  'alchemist/vivisectionist': { known: '1: deathwatch@2; 2: anthropomorphic animal@7; 3: awaken@9, baleful polymorph@9; 5: regenerate@15' },

  // Arcanist
  'arcanist/academy-initiate': { borrow: [{ key: 'halcyon', label: 'Academy lore', lists: ['druid', 'cleric'], at: every(1, 1), must: { cleric: 'good' } }] },
  'arcanist/fortune-society-student': { borrow: [{ key: 'divine', label: 'Divination spells', lists: ANY, schools: ['divination'], at: every(5, 2), under: 1 }] },
  'arcanist/occultist': { list: '4: lesser planar ally; 5: plane shift; 6: planar ally; 8: greater planar ally' },
  'arcanist/white-mage': { borrow: [{ key: 'healing', label: 'Spontaneous healing', lists: ['own'], names: 'cure' }] },

  // Antipaladin
  'antipaladin/dread-vanguard': NONE,
  'antipaladin/insinuator': NONE,

  // Bard
  'bard/animal-speaker': { known: SNA },
  'bard/arrow-song-minstrel': { borrow: [
    { key: 'archery', label: 'Arcane archery', lists: WIZ, stat: 'cha', at: every(4, 4), schools: ['evocation'], orNames: 'acid arrow, arrow eruption, flame arrow, gravity bow, greater magic weapon, longshot, magic weapon, protection from arrows, spectral hand, true strike' }] },
  'bard/brazen-deceiver': { known: '0: bleed@2, touch of fatigue@2; 2: darkness@6, darkvision@6; 4: shadow conjuration@10, shadow step@10; 5: shadow evocation@14, shadow walk@14; 6: greater shadow conjuration@18, greater shadow evocation@18' },
  'bard/chronicler-of-worlds': { cast: { stat: 'int' } },
  'bard/cultivator': { list: '1: entangle; 2: greensight; 3: plant growth; 4: antiplant shell; 5: tree stride; 6: green caress' },
  'bard/detective': { list: '1: detect chaos, detect evil, detect law, detect good; 2: zone of truth; 3: arcane eye, speak with dead, speak with plants; 4: discern lies; 5: prying eyes, stone tell; 6: discern location, find the path, greater prying eyes, moment of prescience',
    borrow: [{ key: 'investigation', label: 'Arcane investigation', lists: ['bard'], schools: ['divination'], orList: true, at: every(2, 4) }] },
  'bard/dirge-bard': { borrow: [{ key: 'grave', label: 'Secrets of the grave', lists: ARCANE, schools: ['necromancy'], at: every(2, 4) }] },
  'bard/disciple-of-the-forked-tongue': { borrow: [{ key: 'curse', label: 'Curse spells', lists: ANY, desc: ['curse'], at: every(2, 4) }] },
  'bard/dwarven-scholar': { cast: { stat: 'wis' } },
  'bard/fey-realm-minstrel': { list: SNA },
  'bard/flamesinger': { known: '1: summon monster I@4; 2: summon monster II@4; 3: summon monster III@7; 4: summon monster IV@10; 5: summon monster V@13; 6: summon monster VI@16' },
  'bard/fortune-teller': { list: '0: guidance; 1: object reading; 2: augury; 3: analyze aura; 4: divination; 5: retrocognition; 6: true seeing, vision' },
  'bard/magician': { borrow: [{ key: 'repertoire', label: 'Expanded repertoire', lists: ARCANE, at: every(2, 4) }] },
  'bard/mute-musician': { borrow: [{ key: 'beyond', label: 'Insights from beyond', lists: WIZ, schools: ['abjuration'], subs: ['calling', 'summoning', 'teleportation'], at: [2, 2, ...every(6, 4), ...every(6, 4)] }] },
  'bard/sandman': { borrow: [{ key: 'stolen', label: 'Stolen spells', lists: ANY }] },
  'bard/speaker-of-the-secret-eye': { cast: { list: 'mesmerist' } },
  'bard/stonesinger': { list: '1: magic stone; 2: stone shield; 3: stone shape; 4: earth glide; 5: stoneskin; 6: stone tell' },
  'bard/voice-of-the-wild': { borrow: [{ key: 'nature', label: 'Nature magic', lists: ['druid', 'ranger'], at: [1, 4, 7, 10, 13, 16] }] },
  'bard/watersinger': { list: '0: create water; 1: hydraulic push, slipstream; 2: aqueous orb, hydraulic torrent, water walk; 3: fluid form, ride the waves; 4: control water, communal water walk; 5: vortex; 6: seamantle' },

  // Bloodrager
  'bloodrager/ancestral-harbinger': { known: '1: summon monster I@5; 2: summon monster II@8; 3: summon monster III@11; 4: summon monster IV@14' },
  'bloodrager/enlightened-bloodrager': { none: true, borrow: [{ key: 'enlightened', label: 'Druid spells', lists: ['druid'], at: [4, 7, 10, 13] }, { key: 'orisons', label: 'Druid orisons', lists: ['druid'], levels: [0], at: [4, 4, 4, 4, 5, 6], from: 4 }], cast: { zero: true } },
  'bloodrager/greenrager': { known: '1: summon nature’s ally I@6; 2: summon nature’s ally II@7; 3: summon nature’s ally III@10; 4: summon nature’s ally IV@13' },
  'bloodrager/id-rager': { none: true },
  'bloodrager/symbol-striker': { list: '1: arcane mark, erase' },
  'bloodrager/untouchable-rager': NONE,
  'bloodrager/urban-bloodrager': { borrow: [{ key: 'adopted', label: 'Adopted magic', lists: ['bard', 'magus'], at: every(7, 3) }] },

  // Cleric
  'cleric/appeaser': { none: true, slots: { domain: false } },
  'cleric/cardinal': { convert: [] },
  'cleric/channeler-of-the-unknown': { convert: ['domain'] },
  'cleric/crashing-wave': { convert: ['1: bless water; 2: slipstream; 3: water breathing; 4: control water; 5: geyser; 6: fluid form; 7: elemental body IV|water only; 8: seamantle; 9: elemental swarm|water only'] },
  'cleric/ecclesitheurge': { domainAnywhere: true },
  'cleric/elder-mythos-cultist': { cast: { stat: 'cha' }, convert: [] },
  'cleric/evangelist': { convert: ['1: command; 2: enthrall; 3: tongues; 4: suggestion; 5: greater command; 6: geas/quest; 7: mass suggestion; 8: sympathy; 9: demand'] },
  'cleric/forgemaster': { list: '1: crafter’s curse, crafter’s fortune, lead blades; 2: chill metal, heat metal, shatter; 3: keen edge, versatile weapon; 8: iron body, repel metal or stone' },
  'cleric/herald-caller': { convert: [SM9] },
  'cleric/idealist': { borrow: [{ key: 'plane', label: 'Your plane’s spells', lists: ['own'],
    names: '1: protection from good, doom, summon monster I, protection from chaos, deathwatch, remove fear, obscuring mist, entropic shield, sanctuary, command, protection from law, protection from evil, alter winds, magic stone, produce flame, hydraulic push, cause fear; 4: unholy blight, dismissal, order’s wrath, death ward, freedom of movement, sending, giant vermin, discern lies, tongues, chaos hammer, holy smite, air walk, stoneskin, wall of fire, control water, shadow conjuration; 7: blasphemy, lesser create demiplane, dictum, arbitrament, word of chaos, ethereal jaunt, regenerate, holy word, control weather, statue, delayed blast fireball, vortex, destruction', at: [1, 7, 13] }], convert: ['energy', 'borrow'] },
  'cleric/iron-priest': { convert: ['2: make whole; 4: greater make whole', 'energy'] },
  'cleric/theologian': { domainAnywhere: true },

  // Druid
  'druid/ancient-guardian': { convert: ['2: calm emotions@3'] },
  'druid/death-druid': { list: '0: grave words; 1: sanctify corpse; 2: calm spirit, false life, ghostbane dirge, spiritual weapon; 3: speak with dead; 4: speak with haunt, spiritual ally; 5: breath of life, call spirit, mass ghostbane dirge; 6: circle of death, undeath to death' },
  'druid/feyspeaker': { cast: { stat: 'cha' }, convert: [], borrow: [{ key: 'fey', label: 'Fey magic', lists: WIZ, schools: ['enchantment', 'illusion'], at: every(4, 2, 18), up: 1 }] },
  'druid/goliath-druid': { convert: ['1: enlarge person', SNA9] },
  'druid/halcyon-druid': { list: 'domain:Good Domain', convert: ['domain:Good Domain'], borrow: [{ key: 'arcana', label: 'Natural arcana', lists: WIZ, at: [...every(4, 2), ...every(4, 2)], under: 1 }] },
  'druid/mantella': { convert: [] },
  'druid/naga-aspirant': { convert: [], borrow: [{ key: 'naga', label: 'Naga spells', lists: ['own'], at: every(1, 1),
    names: '0: acid splash, bleed, daze, mage hand, open/close, ray of frost; 1: charm person, divine favor, expeditious retreat, mage armor, magic missile, ray of enfeeblement, shield, shield of faith, silent image, true strike; 2: acid arrow, detect thoughts, invisibility, mirror image, scorching ray, see invisibility; 3: dispel magic, displacement, fireball, lightning bolt, suggestion; 4: divine power, greater invisibility' }] },
  'druid/nature-priest': { list: '4: lesser planar ally@9; 6: planar ally@9; 8: greater planar ally@9' },
  'druid/veiled-adept': { convert: [] },
  'druid/planar-extremist': { list: SM9, convert: [SM9] },
  'druid/restorer': { convert: ['cure'] },
  'druid/road-keeper': { convert: [] },
  'druid/rot-warden': { convert: ['1: decompose corpse; 2: warp wood; 3: fungal infestation; 4: explosion of rot; 5: insect plague; 6: swarm skin; 7: creeping doom; 8: horrid wilting; 9: massacre'] },
  'druid/storm-druid': { convert: ['domain'] },
  'druid/supernaturalist': { borrow: [{ key: 'paranormal', label: 'Paranormal scholar', lists: ['psychic'], at: every(3, 3) }] },
  'druid/tempest-druid': { convert: ['domain'] },
  'druid/toxicologist': { list: '1: poisoned egg; 2: transmute potion to poison; 3: stinking cloud; 4: toxic gift; 5: cloudkill', convert: [] },
  'druid/undine-adept': { list: '5: commune@9' },
  'druid/urban-druid': { convert: ['domain'] },

  // Fighter
  'fighter/child-of-moon-and-magic': { cast: { stat: 'int', table: 'pf1e:crb:classes/ranger', list: 'bloodrager', style: 'prepared', from: 5 },
    borrow: [{ key: 'lore', label: 'Wizard cantrips', lists: WIZ, levels: [0], at: [2, 2, 2, 2] }] },

  // Hunter
  'hunter/divine-hunter': { give: { domain: { how: 'known', at: (n) => 3 * n, top: 6 } } },

  // Inquisitor
  'inquisitor/green-faith-marshal': { give: { natureDomain: { how: 'list', top: 6 } } },
  'inquisitor/hexenhammer': { borrow: [{ key: 'witchcraft', label: 'Witchcraft', lists: ['witch'], at: every(5, 3), under: 1 }] },
  'inquisitor/keeper-of-the-current': { borrow: [{ key: 'marine', label: 'Marine magic', lists: ['cleric', 'druid', 'inquisitor', 'wizard'], desc: ['water'], at: every(5, 3), under: 1 }] },
  'inquisitor/living-grimoire': { cast: { stat: 'int', table: 'pf1e:acg:classes/warpriest', style: 'prepared' } },
  'inquisitor/ravener-hunter': { borrow: [{ key: 'holy', label: 'Holy magic', lists: ['cleric'], desc: ['good'] }] },
  'inquisitor/sworn-of-the-fey-lords': { cast: { stat: 'cha' }, give: { domain: { how: 'known', top: 6, at: (n) => 3 * n } }, slots: { top: every(3, 3) } },

  // Investigator
  'investigator/dread-investigator': { list: '1: hide from undead, sanctify corpse; 2: gentle repose, lesser animate dead; 3: animate dead, speak with dead; 4: rest eternal' },
  'investigator/gravedigger': { convert: ['1: expeditious excavation; 2: calm spirit; 3: speak with dead; 4: rest eternal; 5: call spirit; 6: undeath to death'] },
  'investigator/malice-binder': NONE,
  'investigator/psychic-detective': { cast: { stat: 'int', table: 'pf1e:crb:classes/bard', list: 'psychic', style: 'known' },
    list: '1: detect chaos, detect evil, detect good, detect law, find traps; 3: calm spirit, daylight; 4: modify memory; 6: banishment, moment of prescience, greater scrying' },
  'investigator/questioner': { cast: { stat: 'int', table: 'pf1e:crb:classes/bard', list: 'bard', style: 'known' } },
  'investigator/sleuth': NONE,
  'investigator/spiritualist': NONE,

  // Magus
  'magus/deep-marshal': { borrow: [{ key: 'deep', label: 'Deep spellcasting', lists: WIZ, schools: ['abjuration'], orNames: 'crafter’s curse, crafter’s fortune, erase, expeditious excavation, fabricate, greater make whole, knock, major creation, make whole, mending, minor creation, move earth, passwall, stone shape, transmute mud to rock, transmute rock to mud' }] },
  'magus/eldritch-scion': { cast: { stat: 'cha', table: 'pf1e:crb:classes/bard', style: 'known' }, give: { bloodline: { how: 'known', at: (n) => 5 + 2 * n } } },
  'magus/hexbreaker': { list: '3: remove curse@4' },
  'magus/hexcrafter': { list: '3: bestow curse; 6: major curse', borrow: [{ key: 'curse', label: 'Curse spells', lists: ANY, desc: ['curse'] }] },
  'magus/magic-warrior': { borrow: [{ key: 'academy', label: 'Academy spell access', lists: ['druid'], perLevel: 1, from: 19, zero: true }] },
  'magus/mindblade': { cast: { stat: 'int', table: 'pf1e:crb:classes/bard', style: 'known' }, borrow: [{ key: 'psychic', label: 'Psychic access', lists: ['psychic'], at: [4, 4, 7, 7, 11, 11, 14, 14, 19, 19] }] },
  'magus/nature-bonded-magus': { borrow: [{ key: 'natural', label: 'Natural magic', lists: ['druid'], perLevel: 1, zero: true }] },
  'magus/puppetmaster': { borrow: [{ key: 'bard', label: 'Bard spells', lists: ['bard'] }] },

  // Medium
  'medium/spirit-binding-channeler': { cast: { stat: ['cha', 'wis'] } },
  'medium/storm-dreamer': { give: { domain: { how: 'list', top: 6 } } },

  // Mesmerist
  'mesmerist/dreamstalker': { borrow: [{ key: 'dream', label: 'Dream spells', lists: ['own'], names: '1: oneiric horror, sleep; 2: detect mindscape, greater oneiric horror, instigate psychic duel; 3: deep slumber, minor dream; 4: create mindscape, dream, forgetful slumber, mindscape door, sleepwalk, sleepwalking suggestion; 5: nightmare; 6: greater create mindscape, waves of exhaustion' }] },
  'mesmerist/fey-trickster': { cast: { list: 'hunter' } },
  'mesmerist/hate-monger': { borrow: [{ key: 'hate', label: 'Hateful spells', lists: ['own'], names: '1: cause fear, compel hostility, delusional pride, demand offering, forbid action, lesser confusion, murderous command, scare, sow thought; 2: aversion, paranoia, rage, unadulterated loathing; 3: confusion, crushing despair, curse of disgust, fear, instant enemy, malicious spite, smug narcissism, spite; 4: envious urge, feast on fear, greater forbid action, modify memory, utter contempt; 5: foe to friend, foster hatred, song of discord, repress memory, unwilling shield, vengeful outrage; 6: eyebite, insanity' }] },
  'mesmerist/material-manipulator': { borrow: [{ key: 'material', label: 'Manipulator spells', lists: WIZ, schools: ['transmutation'], subs: ['glamer', 'shadow'] }] },
  'mesmerist/projectionist': { known: '2: enter image@4; 3: lesser object possession@7; 4: riding possession@10; 5: object possession@13; 6: greater object possession@16' },
  'mesmerist/spirit-walker': { list: '1: hide from undead; 2: command undead; 3: halt undead; 4: speak with haunt' },
  'mesmerist/vox': { list: '1: ear-piercing scream; 2: cacophonous call, disrupt silence, distracting cacophony, piercing shriek, sonic scream; 4: shout, sonic thrust, wall of sound; 5: mass cacophonous call, echolocation, resonating word; 6: magnifying chime, greater shout, sonic form' },

  // Occultist
  'occultist/extemporaneous-channeler': { borrow: [{ key: 'improvised', label: 'Improvised spells', lists: ['occultist'], from: 8 }] },
  'occultist/geomancer': { borrow: [{ key: 'terrain', label: 'Terrain spells', lists: ['own'], names: '1: frostbite, sun metal, entangle, nauseating dart, stone fist, mount, endure elements, mudball, expeditious excavation, urban grace, air bubble; 2: frigid touch, shifting sand, tree shape, sickening entanglement, stone call, gust of wind, rope trick, burst of nettles, darkvision, share language, slipstream; 3: sleet storm, cup of dust, speak with plants, venomous bolt, stone shape, plant growth, blink, lily pad stride, meld into stone, urban step, water breathing; 4: creeping ice, fire shield, arboreal hammer, poison, obsidian flow, aspect of the stag, dimensional anchor, slowing mud, echolocation, zone of silence, fluid form; 5: icy prison, flame strike, tree stride, snake staff, cave fangs, control winds, planar adaptation, insect plague, suffocation, telepathic bond, geyser; 6: freezing sphere, sirocco, liveoak, swarm skin, move earth, whip of ants, plane shift, mass fester, conjure black pudding, statue, control water' }] },
  'occultist/necroccultist': { borrow: [{ key: 'necromancy', label: 'Wizard necromancy', lists: WIZ, schools: ['necromancy'], at: every(1, 1) }] },
  'occultist/planar-harmonizer': { list: '5: plane shift', borrow: [{ key: 'conjuration', label: 'Wizard conjuration', lists: WIZ, schools: ['conjuration'], at: every(1, 1) }] },
  'occultist/psychodermist': { borrow: [{ key: 'trophy', label: 'Trophy spells', lists: ['occultist', 'wizard', 'cleric'], from: 12 }] },
  'occultist/reliquarian': { give: { domain: { how: 'known', top: 6 } } },

  // Oracle
  'oracle/ancient-lorekeeper': { none: true, borrow: [{ key: 'elven', label: 'Elven arcana', lists: WIZ, at: every(2, 2, 18), under: 1, up: 1 }] },
  'oracle/community-guardian': { swap: '1: bless water; 2: consecrate; 3: remove disease; 5: hallow; 6: heroes’ feast' },
  'oracle/cyclopean-seer': { none: true, borrow: [{ key: 'seer', label: 'Divination spells', lists: ANY, schools: ['divination'], at: every(2, 2, 18) }] },
  'oracle/desert-prophet': { swap: '3: clairaudience/clairvoyance; 5: prying eyes; 6: true seeing; 8: prediction of failure; 9: foresight' },
  'oracle/divine-numerologist': { swap: '5: prying eyes; 6: numerological evocation; 7: greater arcane sight; 8: moment of prescience; 9: foresight' },
  'oracle/dual-cursed-oracle': { swap: '1: ill omen; 2: oracle’s burden; 3: bestow curse' },
  'oracle/elementalist-oracle': { swap: '2: elemental touch; 3: protection from energy; 4: elemental body I; 5: summon monster V|elementals only; 6: elemental body III; 9: elemental swarm' },
  'oracle/enlightened-philosopher': { swap: '2: owl’s wisdom; 3: water walk; 4: discern lies; 5: true seeing; 6: wind walk; 7: ethereal jaunt; 8: moment of prescience; 9: astral projection' },
  'oracle/hermit': { swap: '2: blindness/deafness; 4: crushing despair; 6: wall of force; 8: maze' },
  'oracle/inerrant-voice': { swap: '1: shield other; 2: augury; 4: divination; 7: vision' },
  'oracle/oceans-echo': { swap: '2: sound burst; 4: shout; 5: song of discord; 6: greater shout; 7: pied piping' },
  'oracle/planar-oracle': { swap: '1: endure elements; 2: elemental speech; 3: tongues; 4: planar adaptation; 5: plane shift; 6: mass planar adaptation; 7: shadow walk; 8: etherealness; 9: gate' },
  'oracle/possessed-oracle': { swap: '1: ventriloquism; 2: spider climb; 3: screech; 4: sleepwalk; 5: telekinesis; 6: animate objects; 8: divine vessel' },
  'oracle/psychic-searcher': { swap: '2: augury; 3: locate object; 4: divination; 6: find the path; 8: discern location; 9: foresight' },
  'oracle/purifier': { swap: '1: veil of heaven; 2: confess; 3: cast out; 4: denounce; 5: dispel evil; 6: banishment; 7: holy word; 8: mind blank; 9: freedom' },
  'oracle/reincarnated-oracle': { swap: '1: see alignment; 2: detect thoughts; 5: contact other plane; 8: moment of prescience; 9: overwhelming presence' },
  'oracle/river-soul': { swap: '1: hydraulic push; 3: hydraulic torrent; 4: control water; 5: cone of cold; 9: world wave' },
  'oracle/seer': { swap: '2: detect thoughts; 3: clairaudience/clairvoyance; 4: scrying; 5: true seeing; 6: legend lore; 7: greater scrying; 8: vision; 9: foresight' },
  'oracle/shigenjo': { swap: '1: true strike; 2: alter self; 4: divine power; 6: magic jar; 7: ki shout; 8: moment of prescience' },
  'oracle/spirit-guide': { give: { spirit: { how: 'known', from: 4 } } },
  'oracle/stargazer': { swap: '1: faerie fire; 2: glitterdust; 3: guiding star; 4: wandering star motes; 9: meteor swarm' },
  'oracle/tree-soul': { swap: '1: warp wood; 5: tree stride; 6: ironwood; 7: changestaff; 8: repel metal or stone; 9: greater siege of trees', known: '6: animate objects@11' },

  // Paladin
  'paladin/forest-preserver': { list: '1: detect animals or plants, entangle, goodberry, shillelagh; 2: barkskin, eagle eye, tree shape, warp wood, wood shape; 3: diminish plants, plant growth, snare, speak with plants, spike growth; 4: antiplant shell, awaken|trees only, blight, command plants, commune with nature, thorn body, tree stride, wall of thorns' },
  'paladin/hunting-paladin': { borrow: [{ key: 'ranger', label: 'Ranger spells', lists: ['ranger'] }] },
  'paladin/mind-sword': { list: '1: detect psychic significance, mage hand, telekinetic projectile, thought shield I; 2: apport object, enshroud thoughts, mental barrier I, thought shield II; 3: intellect fortress I, mental barrier II, telekinetic maneuver, thought shield III; 4: intellect fortress II, telekinesis, thought shield IV, thoughtsense, tower of iron will I' },
  'paladin/oathbound-paladin': { borrow: [{ key: 'oath', label: 'Your oath’s spells', lists: ['own'], names: '1: true strike, resist energy, deathwatch, enlarge person, sanctify corpse, magic stone, remove fear, wrath; 2: acute senses, detect thoughts, protection from arrows, bear’s endurance, darkvision, make whole, confess, aid; 3: touch of idiocy, invisibility purge, haste, fly, searing light, magic vestment, heroism, helping hand, blessing of fervor; 4: spell immunity, plane shift, divine power, stoneskin, halt undead, imbue with spell ability, freedom of movement, sending, order’s wrath' }] },
  'paladin/pearl-seeker': { cast: { table: 'pf1e:acg:classes/bloodrager', style: 'known' }, known: '1: slipstream@7; 2: ride the waves@10; 3: fluid form@13; 4: seamantle@16', list: '1: hydraulic push; 3: hydraulic torrent' },
  'paladin/sacred-servant': { give: { domain: { how: 'domain', top: 4 } }, slots: { domain: true } },
  'paladin/silver-champion': { cast: { list: 'silver champion' }, list: 'domain:Artifice Domain, Good Domain, Law Domain, Scalykind, Travel Domain, Archon Subdomain, Construct Subdomain, Dragon Subdomain, Exploration Subdomain, Toil Subdomain, Trade Subdomain' },
  'paladin/stonelord': NONE,
  'paladin/temple-champion': NONE,
  'paladin/tempered-champion': NONE,
  'paladin/tortured-crusader': { cast: { stat: 'wis' } },
  'paladin/virtuous-bravo': NONE,
  'paladin/warrior-of-the-holy-light': NONE,
  'paladin/wilderness-warden': { borrow: [{ key: 'druid', label: 'Druid spells', lists: ['druid'] }] },

  // Psychic
  'psychic/academy-telepath': { none: true, borrow: [{ key: 'primal', label: 'Primal spells', lists: ['druid'], perLevel: 1 }] },
  'psychic/esoteric-starseeker': { none: true, slots: { top: null, each: true }, borrow: [{ key: 'stars', label: 'Constellation spells', lists: ANY }] },
  'psychic/formless-adept': { only: '1: chill touch, expeditious retreat; 2: levitate, stricken heart; 3: gaseous form, vampiric touch; 4: shadow step, telekinesis; 5: dominate person, synapse overload; 6: disintegrate, enemy hammer; 7: finger of death, telekinetic sphere; 8: etherealness, power word stun; 9: dominate monster, telekinetic storm' },
  'psychic/psychic-duelist': { known: '2: instigate psychic duel@4' },

  // Ranger
  'ranger/corpse-hunter': { list: '1: bless water, detect undead, hide from undead, sanctify corpse; 2: halt undead; 3: speak with dead; 4: searing light' },
  'ranger/dandy': { cast: { stat: 'cha', table: 'pf1e:oa:classes/medium', list: 'bard', style: 'known' } },
  'ranger/demonslayer': { list: '1: protection from evil; 2: align weapon, magic circle against evil; 4: dimensional anchor, dismissal' },
  'ranger/forest-irregular': { borrow: [{ key: 'druid', label: 'Druid spell of the day', lists: ['druid'], at: [1] }] },
  'ranger/jungle-lord': NONE,
  'ranger/raven-master': { borrow: [{ key: 'argent', label: 'Argent magic', lists: ['bard'], at: every(6, 3, 15) }] },
  'ranger/rebel-archer': NONE,
  'ranger/skirmisher': NONE,
  'ranger/storm-diver': { list: '1: hydraulic push; 2: buoyancy, elemental speech|water only, river whip; 3: hydraulic torrent, ride the waves, water breathing, wave shield; 4: control water' },
  'ranger/summit-sentinel': { list: '4: stoneskin' },
  'ranger/sword-devil': NONE,
  'ranger/toxic-herbalist': { list: '1: nauseating dart, ray of sickening; 2: pernicious poison, pox pustules; 3: poison, toxic gift; 4: absorb toxicity, cloudkill' },
  'ranger/trapper': NONE,
  'ranger/witchguard': { give: { patron: { how: 'list', top: 4 } } },

  // Rogue
  'rogue/eldritch-scoundrel': { cast: { stat: 'int', table: 'pf1e:um:classes/magus', list: 'wizard', style: 'prepared', max: 6 } },

  // Shaman
  'shaman/animist': { spirit: '1: speak with animals; 2: skinsend; 3: speak with plants; 4: malfunction; 5: dream; 6: stone tell; 7: control construct; 8: trap the soul; 9: soul bind' },
  'shaman/draconic-shaman': { spirit: '', keeps: 'wanderingSpirit' },
  'shaman/grasping-vine': { spirit: '1: entangle; 2: barkskin; 3: thorny entanglement; 4: command plants; 5: wall of thorns; 6: fire seeds; 7: animate plants; 8: horrid wilting; 9: shambler' },
  'shaman/name-keeper': { spirit: '1: stone shield; 2: object reading; 3: speak with dead; 4: wall of stone; 5: breath of life; 6: stone tell; 7: vision; 8: word of recall; 9: true resurrection' },
  'shaman/overseer': { spirit: '1: charm person; 2: hideous laughter; 3: hold person; 4: crushing despair; 5: feeblemind; 6: mass suggestion; 7: power word blind; 8: irresistible dance; 9: dominate monster' },
  'shaman/serendipity-shaman': { spirit: 'domain:Luck Domain' },
  'shaman/speaker-for-the-past': { list: 'mystery:Ancestor, Time' },
  'shaman/spirit-warden': { spirit: '1: detect undead; 2: command undead; 3: halt undead; 4: death ward; 5: possess object; 6: undeath to death; 7: ethereal jaunt; 8: control undead; 9: foresight' },
  'shaman/visionary': { spirit: '1: see alignment; 2: see invisibility; 3: clairaudience/clairvoyance; 4: detect scrying; 5: prying eyes; 6: legend lore; 7: vision; 8: moment of prescience; 9: foresight', spiritFrom: 4, keeps: 'spirit' },
  'shaman/witch-doctor': { convert: ['3: dispel magic@8, remove curse@8'] },

  // Skald
  'skald/bacchanal': { known: '1: goodberry' },
  'skald/dragon-skald': { list: '1: alter winds, obscuring mist; 2: fog cloud' },
  'skald/hunt-caller': { borrow: [{ key: 'wilderness', label: 'Wilderness magic', lists: ['druid'], at: [5, 5, 11, 11, 17, 17] }] },
  'skald/red-tongue': { known: '1: doom; 2: castigate; 3: charm monster; 4: denounce; 5: greater command; 6: mass eagle’s splendor' },

  // Sorcerer
  'sorcerer/false-priest': { swap: '1: ', known: '2: aid@3; 3: remove disease@5' },
  'sorcerer/mongrel-mage': { mongrel: true },
  'sorcerer/wishcrafter': { none: true, borrow: [{ key: 'wishes', label: 'Expanded wishcraft', lists: WIZ, at: every(3, 2, 19), under: 1 }] },

  // Spiritualist
  'spiritualist/drowned-channeler': { list: DROWNED },
  'spiritualist/fated-guide': { known: '0: disrupt undead; 1: sanctify corpse' },
  'spiritualist/fractured-mind': { cast: { stat: 'cha' } },
  'spiritualist/hag-haunted': { known: '3: bestow curse@6; 6: major curse@16' },
  'spiritualist/necrologist': { list: '1: hide from undead; 2: ghostly disguise, haunting mists; 3: haunting choir; 4: lesser age resistance; 5: age resistance; 6: greater age resistance, create greater undead' },
  'spiritualist/onmyoji': { borrow: [{ key: 'divine', label: 'Divine teachings', lists: ['cleric'], at: every(4, 3) }] },
  'spiritualist/priest-of-the-fallen': { give: { domain: { how: 'known', top: 6, from: 17 } } },
  'spiritualist/shadow-caller': { list: '2: darkness; 3: deeper darkness' },

  // Summoner
  'summoner/first-worlder': { list: SNA },
  'summoner/morphic-savant': { known: '1: protection from law; 2: shard of chaos; 3: magic circle against law; 4: chaos hammer; 5: dispel law; 6: word of chaos' },
  'summoner/spirit-summoner': { give: { spirit: { how: 'list', top: 6 } } },
  'summoner/unwavering-conduit': { known: '1: protection from chaos; 2: arrow of law; 3: magic circle against chaos; 4: order’s wrath; 5: dispel chaos; 6: dictum' },
  'summoner/wild-caller-arg': { list: SNA },
  'summoner/wild-caller-hotw': { list: SNA },
  'summoner-unchained/leshy-caller': { list: SNA },
  'summoner-unchained/soulbound-summoner': { give: { curse: { how: 'known' } } },

  // Vigilante
  'vigilante/avenging-beast': { give: { patron: { how: 'list', top: 6 } }, cast: { stat: 'wis', table: 'pf1e:apg:classes/inquisitor', list: 'hunter', style: 'known' } },
  'vigilante/cabalist': { cast: { stat: 'int', table: 'pf1e:um:classes/magus', list: 'witch', style: 'prepared', max: 6 } },
  'vigilante/magical-child': { cast: { stat: 'cha', table: 'pf1e:pu:classes/summoner-unchained', list: 'summoner-unchained', style: 'known' } },
  'vigilante/warlock': { cast: { stat: 'int', table: 'pf1e:um:classes/magus', list: 'wizard', style: 'prepared', max: 6 } },
  'vigilante/zealot': { cast: { stat: 'wis', table: 'pf1e:apg:classes/inquisitor', list: 'inquisitor', style: 'known' } },

  // Warpriest
  'warpriest/forgepriest': { list: '1: jury rig, shield; 2: heat metal, shatter; 3: keen edge, quench, versatile weapon; 4: wreath of blades; 5: fabricate, major creation; 6: mage’s sword' },
  'warpriest/ancient-magistrate': { convert: ['energy', SM] },
  'warpriest/proclaimer': { convert: ['cure'] },
  'warpriest/proselytizer': { list: '1: charm person, rally point, wrath; 2: castigate, heroism, suggestion; 3: charm monster, lesser geas; 4: forced repentance, serenity; 5: mass castigate, mass suggestion; 6: antipathy, sympathy' },

  // Witch
  'witch/alley-witch': { only: '1: ears of the city; 2: alter self; 3: witness; 4: shadow step; 5: mage’s private sanctum; 6: heroes’ feast; 7: limited wish; 8: create demiplane; 9: shades' },
  'witch/bonded-witch': { borrow: [{ key: 'bond', label: 'Your bonded item’s spells', lists: ['own'], perLevel: 1, bonus: true, names: '1: stone fist, shield, shillelagh, magic missile, warding weapon; 2: bear’s endurance, ablative barrier, warp wood, knock, versatile weapon; 3: burst of speed, protection from energy, plant growth, fireball, greater magic weapon; 4: mnemonic enhancer, nondetection, arboreal hammer, restoration, telekinetic charge; 5: stoneskin, life bubble, passwall, scorching ray, energy siege shot; 6: monstrous physique IV, resinous skin, move earth, mass bull’s strength, blade barrier; 7: firebrand, antimagic field, changestaff, greater restoration, arcane cannon; 8: iron body, deflection, control plants, fireball, earthquake; 9: overwhelming presence, spell immunity, wooden phalanx, fire shield, ride the lightning' }] },
  'witch/demon-sworn': { swap: '1: protection from good; 3: unholy blight; 5: dispel good; 7: blasphemy; 9: unholy aura' },
  'witch/dimensional-occultist': { only: '1: hold portal; 2: rope trick; 3: blink; 4: dimensional anchor; 5: lesser planar binding; 6: planar binding; 7: banishment; 8: greater planar binding; 9: gate' },
  'witch/dreamweaver': { swap: '1: sow thought; 2: dust of twilight; 3: deep slumber; 4: modify memory; 5: dream; 6: cloak of dreams; 7: ethereal jaunt; 8: moment of prescience; 9: astral projection' },
  'witch/flood-walker': { swap: '2: aboleth’s lung; 5: suffocation; 8: seamantle; 9: mass suffocation' },
  'witch/gravewalker': { swap: '2: command undead; 3: animate dead; 6: create undead; 7: control undead; 8: create greater undead' },
  'witch/havocker': { none: true },
  'witch/hedge-witch': { convert: ['cure'] },
  'witch/ley-line-guardian': { cast: { table: 'pf1e:crb:classes/sorcerer', style: 'known' } },
  'witch/mountain-witch': { swap: '1: magic stone; 2: stone call; 3: meld into stone; 4: stoneskin; 5: wall of stone; 6: stone tell; 7: statue; 8: repel metal or stone; 9: clashing rocks' },
  'witch/rhetorician': { only: '1: lesser confusion; 2: detect thoughts; 3: glibness; 4: sculpt sound; 5: modify memory; 6: symbol of persuasion; 7: song of discord; 8: greater shout; 9: weird' },
  'witch/scarred-witch-doctor': { cast: { plus: 2 } },
  'witch/sea-witch': { swap: '1: touch of the sea; 2: gust of wind; 3: water breathing; 4: control water; 5: cloudkill; 6: control winds; 7: control weather; 8: vortex; 9: tsunami' },
  'witch/seducer': { cast: { stat: 'cha' } },
  'witch/spiteful-hag': { swap: '1: doom; 3: obscure object; 5: commune; 7: repulsion; 9: shapechange' },
  'witch/tatterdemalion': { known: '1: animate rope' },
  'witch/vellemancer': { known: '2: bear’s endurance@8, bull’s strength@8, cat’s grace@8, eagle’s splendor@8, fox’s cunning@8, owl’s wisdom@8', convert: ['2: bear’s endurance@8, bull’s strength@8, cat’s grace@8, eagle’s splendor@8, fox’s cunning@8, owl’s wisdom@8'] },
  'witch/winter-witch': { list: '0: ray of frost' },

  // Wizard
  'wizard/runic-specialist': { school: 'runic' },
  'wizard/elder-mythos-scholar': { known: '2: see invisibility@5; 3: invisibility purge@5', convert: ['2: see invisibility@5; 3: invisibility purge@5'] },
  'wizard/hallowed-necromancer': { convert: ['cure'] },
  'wizard/pact-wizard-hhh': { give: { patron: { how: 'known' }, curse: { how: 'known' } }, convert: ['patron'] },
  'wizard/spell-sage': { borrow: [{ key: 'study', label: 'Spell study', lists: ['bard', 'cleric', 'druid'] }] },
  'wizard/undead-master': { known: '1: repair undead; 2: lesser animate dead; 3: animate dead; 4: undead anatomy I; 5: create undead; 6: undeath to death; 7: create greater undead; 8: undead anatomy IV; 9: cursed earth', convert: ['1: repair undead; 2: lesser animate dead; 3: animate dead; 4: undead anatomy I; 5: create undead; 6: undeath to death; 7: create greater undead; 8: undead anatomy IV; 9: cursed earth'] },
  'wizard/worldseeker': { known: '4: lesser planar ally@7; 6: planar ally@11; 8: greater planar ally@15', convert: ['4: lesser planar ally@7; 6: planar ally@11; 8: greater planar ally@15'] },
};

const clean = (s) => String(s || '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// Unchained classes that take the first version's archetypes.
const SHARES = { 'rogue-unchained': 'rogue', 'summoner-unchained': 'summoner', summoner: 'summoner-unchained' };

/** What one archetype changes about a class's spells, or null. */
export function spellRule(classId, name) {
  const cls = String(classId || '').split('/').pop();
  return ARCHETYPE_SPELLS[`${cls}/${clean(name)}`] || ARCHETYPE_SPELLS[`${SHARES[cls]}/${clean(name)}`] || null;
}

/** What a class's picked archetypes change about its spells: [{ name, rule }]. */
export const spellRules = (cls, choices = {}) => pickedArchetypes(cls, choices).map((a) => ({ name: a.name, rule: spellRule(cls.id, a.name) })).filter((a) => a.rule);

/**
 * A written list as [{ level, name, at?, note? }]: "2: aid@3; 3: fly|self only" -> aid (2nd, from class level 3) and
 * fly (3rd, self only).
 */
export function readSpellList(text) {
  return String(text || '').split(';').flatMap((part) => {
    const m = /^\s*(\d):\s*(.*)$/s.exec(part);
    return m ? m[2].split(',').map((x) => x.trim()).filter(Boolean).map((x) => {
      const [, name, note, at] = /^([^|@]+)(?:\|([^@]+))?(?:@(\d+))?$/.exec(x);
      return { level: Number(m[1]), name: name.trim(), ...(note && { note: note.trim() }), ...(at && { at: Number(at) }) };
    }) : [];
  });
}

/**
 * A class with its archetypes' casting worked in: another ability, spells-per-day table or list, prepared or known, or no
 * spells at all. tables holds the other classes' tables by id; without them the class keeps its own.
 */
export function withArchetypeCasting(cls, choices = {}, tables = null, scores = null) {
  let out = cls;
  for (const { rule } of spellRules(cls, choices)) {
    const k = rule.cast;
    if (!k) continue;
    if (k.none) { out = { ...out, spellStat: null, spellsPerDay: null }; continue; }
    if (k.from && cls.levels < k.from) continue;
    const stat = Array.isArray(k.stat) ? [...k.stat].sort((a, b) => (scores?.[b] || 0) - (scores?.[a] || 0))[0] : k.stat;
    const table = k.table && (cls.castingTables?.[k.table] || tables?.[k.table]);
    out = {
      ...out, ...(stat && { spellStat: stat }), ...(table && { spellsPerDay: table, castTable: k.table }), ...(k.list && { castList: k.list }), ...(k.style && { castStyle: k.style }),
      ...(k.plus && { castPlus: k.plus }), ...(k.zero && { knowsZero: true }), ...(k.max && { castMax: k.max }),
    };
  }
  return out;
}

/** The tables other archetypes borrow, by class id, for loading them once. */
export const CASTING_TABLES = [...new Set(Object.values(ARCHETYPE_SPELLS).map((r) => r.cast?.table).filter(Boolean))];
