// Spells that come from a pick inside a class (a curse, a hex, an arcana) or from a feat or racial trait.
// Written the same way as the archetypes' rules in archetypeSpells.js.
const WIZ = ['wizard'];

export const CURE = '1: cure light wounds; 2: cure moderate wounds; 3: cure serious wounds; 4: cure critical wounds; 5: mass cure light wounds; 6: mass cure moderate wounds; 7: mass cure serious wounds; 8: mass cure critical wounds';
export const INFLICT = CURE.replaceAll('cure', 'inflict');
export const NATURE_ALLIES = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'].map((n, i) => `${i + 1}: summon nature’s ally ${n}`).join('; ');

// Spells an oracle's curse adds to her spells known.
export const CURSE_SPELLS = {
  haunted: '0: mage hand, ghost sound; 2: levitate@5, minor image@5; 5: telekinesis@10; 7: reverse gravity@15',
  aboleth: '1: charm person, hypnotism; 2: minor image@5; 4: modify memory@10; 6: veil@15',
  acursed: '2: ill omen@5; 4: greater brand@10',
  blackened: '1: burning hands; 2: scorching ray@5, flaming sphere@5; 4: wall of fire@10; 7: delayed blast fireball@15',
  covetous: '5: fabricate@10',
  ghoul: '2: ghoul touch@5',
  infested: '2: vomit swarm@5; 6: swarm skin@13',
  lich: '2: control undead@5; 3: undead anatomy I@10; 5: undead anatomy II@10',
  lycanthropy: '1: charm animal@5; 2: animal messenger@5; 3: beast shape I@10; 5: beast shape II@10',
  plagued: '2: pox pustules@5',
  possessed: '5: possession@10; 7: greater object possession@15',
  pranked: '0: ghost sound; 1: faerie fire; 2: glitterdust@5, minor image@5; 5: confusion@10; 7: project image@15',
  scourge: '2: feast of ashes@5; 4: explosion of rot@10; 6: swarm skin@15',
  shadowbound: '4: shadow conjuration@10; 5: shadow evocation@10; 6: shadow walk@15',
  'song-bound': '1: command@5; 2: suggestion@5; 5: greater command@15; 6: mass suggestion@15',
  vampirism: '3: vampiric touch@10; 5: undead anatomy II@10',
  'wrecking-mysticism': '1: ventriloquism@5; 2: minor image@5; 5: magic jar@10; 7: project image@15',
};

// The element picked for the Elemental Imbalance curse.
export const ELEMENT_CURSE = {
  fire: '1: burning hands; 2: scorching ray@5; 4: wall of fire@10; 7: contagious flame@15',
  earth: '1: grease; 2: glitterdust@5; 4: calcific touch@10; 6: flesh to stone@15',
  water: '1: hydraulic push; 2: frigid touch@5; 4: ice storm@10; 6: freezing sphere@15',
  air: '1: shocking grasp; 2: levitate@5; 4: ball lightning@10; 6: chain lightning@15',
};

// Picks inside a class: class/option name.
export const OPTION_SPELLS = {
  'shaman/arcane-enlightenment': { borrow: [{ key: 'enlightenment', label: 'Arcane Enlightenment', lists: WIZ, stat: 'cha', needs: 'int' }] },
  'oracle/dark-secrets': { borrow: [{ key: 'dark', label: 'Dark Secrets', lists: WIZ, stat: 'cha', subs: ['shadow'], orDesc: ['darkness'] }] },
  'oracle/friend-to-the-animals': { list: NATURE_ALLIES },
  'oracle/ensnare-the-soul': { list: '1: charm person; 5: dominate person' },
  'oracle/arcane-archivist': { borrow: [{ key: 'archivist', label: 'Arcane Archivist (in a spellbook you have)', lists: WIZ, up: 1 }] },
  'oracle/spontaneous-symbology': { borrow: [{ key: 'symbols', label: 'Spontaneous Symbology', lists: ['wizard', 'cleric'], word: 'symbol' }] },
  'sorcerer/phoenix': { known: '0: detect magic, read magic' },
  'magus/spell-blending': { borrow: [{ key: 'blending', label: 'Spell Blending', lists: WIZ, count: 2, one: 'One spell of the highest level you can cast, or two of lower levels.' }] },
  'alchemist/spell-knowledge': { borrow: [{ key: 'knowledge', label: 'Spell Knowledge', lists: WIZ, count: 1, under: 2, up: 1 }] },
  'psychic/rebirth': { borrow: [{ key: 'esoterica', label: 'Mnemonic Esoterica (today’s spells)', lists: ['any'], under: 1 }] },
  'vigilante/necromantic-focus': { known: '1: cause fear; 2: blindness/deafness; 3: bestow curse; 4: poison; 5: feast on fear; 6: slay living' },
};

// The spells Emotional Conduit adds, by the phantom's emotional focus.
const CONDUIT = {
  anger: '1: burst of adrenaline; 2: rage; 3: howling agony; 4: telekinetic charge; 5: vengeful outrage; 6: transformation',
  despair: '1: touch of gracelessness; 2: death knell; 3: ray of exhaustion; 4: crushing despair; 5: suffocation; 6: eyebite',
  devotion: '1: invisibility alarm; 2: spiritual weapon; 3: cure light wounds; 4: spell immunity; 5: vampiric shadow shield; 6: greater heroism',
  fear: '1: heightened awareness; 2: scare; 3: fear; 4: feast on fear; 5: nightmare; 6: frightful aspect',
  hatred: '1: murderous command; 2: disfiguring touch; 3: bestow curse; 4: debilitating portent; 5: foster hatred; 6: phantasmal revenge',
  jealousy: '1: compel hostility; 2: life pact; 3: ectoplasmic snare; 4: entrap spirit; 5: dominate person; 6: unwilling shield',
  zeal: '1: delusional pride; 2: false life; 3: heroism; 4: freedom of movement; 5: joyful rapture; 6: greater heroism',
};

// Feats, by the last part of their id. classes: the classes it works for (any caster when left out).
export const FEAT_SPELLS = {
  'unsanctioned-knowledge': { classes: ['paladin'], borrow: [{ key: 'unsanctioned', label: 'Unsanctioned Knowledge', lists: ['bard', 'cleric', 'inquisitor', 'oracle'], perLevel: 1 }] },
  'fey-spell-versatility': { classes: ['ranger'], borrow: [{ key: 'feyspell', label: 'Fey Spell Versatility', lists: ['bard', 'wizard', 'witch'], schools: ['enchantment', 'illusion'], orDesc: ['curse'], perLevel: 1 }] },
  'fey-spell-lore': { classes: ['druid'], list: '0: dancing lights; 1: lesser confusion; 2: charm person; 3: invisibility; 4: bestow curse; 5: charm monster; 6: major curse; 7: cloak of dreams; 8: insanity; 9: irresistible dance' },
  'shade-of-the-uskwood': { classes: ['druid'], list: '0: disrupt undead, ray of frost; 1: ghost sound, touch of fatigue; 2: chill touch, spectral hand; 3: ghoul touch, invisibility; 4: displacement, ray of exhaustion; 5: animate dead, phantasmal killer; 6: nightmare, waves of fatigue; 7: circle of death, shadow walk; 8: mass invisibility, waves of exhaustion; 9: horrid wilting, weird' },
  'ghost-whisperer': { known: '3: speak with dead; 4: speak with haunt' },
  'improved-plane-shift': { classes: ['wizard'], known: '5: plane shift' },
  'dreamed-secrets': { classes: ['cleric', 'druid', 'oracle', 'inquisitor', 'shaman', 'warpriest', 'hunter', 'paladin', 'ranger', 'antipaladin'], borrow: [{ key: 'dreamed', label: 'Dreamed Secrets (today’s spells)', lists: WIZ, count: 2, under: 1 }] },
  'sahir-afiyun': { borrow: [{ key: 'afiyun', label: 'Dream-drug spells', lists: ['own'], count: 2, one: 'One spell of the highest level you can cast, or two of lower levels.',
    names: '1: alleviate addiction, lesser confusion, night blindness, ray of sickening, remove fear, sleep; 2: augury, calm emotions, euphoric cloud; 3: contact high, deep slumber, imbue with addiction; 4: absorbing inhalation, confusion, divination; 5: symbol of sleep' }] },
  'emotional-conduit': { classes: ['spiritualist'], byFocus: CONDUIT },
};

// Alternate racial traits, by slug.
export const TRAIT_SPELLS = {
  'mystic-past-life': { borrow: [{ key: 'pastlife', label: 'Mystic Past Life', lists: ['any'], stat: 'own', plus: 1 }] },
};

// Every caster can add a spell from any list for what the app has no pick for: a trait, a boon, a homebrew rule.
export const ANY_LIST = { key: 'any', label: 'Any other list (a trait, a boon or your GM’s OK)', lists: ['any'] };

// A sin specialist's prohibited schools.
export const SIN_SCHOOLS = {
  abjuration: ['evocation', 'necromancy'], necromancy: ['abjuration', 'enchantment'], transmutation: ['enchantment', 'illusion'], enchantment: ['necromancy', 'transmutation'],
  illusion: ['conjuration', 'transmutation'], conjuration: ['evocation', 'illusion'], evocation: ['abjuration', 'conjuration'],
};
