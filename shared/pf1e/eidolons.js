// Eidolons: the Advanced Player's Guide summoner's and the Pathfinder Unchained summoner's, from their rules text.

// Table: Eidolon Base Statistics, one row per summoner level.
// [HD, BAB, good saves, bad save, skill ranks, feats, armor bonus, Str/Dex bonus, evolution pool, max attacks, special]
const APG = [
  [1, 1, 2, 0, 4, 1, 0, 0, 3, 3, 'darkvision, link, share spells'], [2, 2, 3, 0, 8, 1, 2, 1, 4, 3, 'evasion'],
  [3, 3, 3, 1, 12, 2, 2, 1, 5, 3], [3, 3, 3, 1, 12, 2, 2, 1, 7, 4], [4, 4, 4, 1, 16, 2, 4, 2, 8, 4, 'ability score increase'],
  [5, 5, 4, 1, 20, 3, 4, 2, 9, 4, 'devotion'], [6, 6, 5, 2, 24, 3, 6, 3, 10, 4], [6, 6, 5, 2, 24, 3, 6, 3, 11, 4],
  [7, 7, 5, 2, 28, 4, 6, 3, 13, 5, 'multiattack'], [8, 8, 6, 2, 32, 4, 8, 4, 14, 5, 'ability score increase'],
  [9, 9, 6, 3, 36, 5, 8, 4, 15, 5], [9, 9, 6, 3, 36, 5, 10, 5, 16, 5], [10, 10, 7, 3, 40, 5, 10, 5, 17, 5],
  [11, 11, 7, 3, 44, 6, 10, 5, 19, 6, 'improved evasion'], [12, 12, 8, 4, 48, 6, 12, 6, 20, 6, 'ability score increase'],
  [12, 12, 8, 4, 48, 6, 12, 6, 21, 6], [13, 13, 8, 4, 52, 7, 14, 7, 22, 6], [14, 14, 9, 4, 56, 7, 14, 7, 23, 6],
  [15, 15, 9, 5, 60, 8, 14, 7, 25, 7], [15, 15, 9, 5, 60, 8, 16, 8, 26, 7],
];
// Pathfinder Unchained's table: the same, but a much smaller evolution pool (its subtype gives evolutions instead).
const UNCHAINED_POOL = [1, 2, 3, 3, 4, 5, 6, 6, 7, 8, 9, 9, 10, 11, 12, 12, 13, 14, 15, 15];
const UNCHAINED = APG.map((r, i) => [...r.slice(0, 8), UNCHAINED_POOL[i], ...r.slice(9)]);
export const eidolonTable = (unchained) => (unchained ? UNCHAINED : APG);

// Base forms. good: its good saves. free: the free evolutions its starting statistics already count. Unchained summoners
// have only the first three, with no free-evolution list.
export const EIDOLON_FORMS = [
  { key: 'biped', name: 'Biped', speed: '30 ft.', natural: 2, good: ['fortitude', 'will'], attacks: '2 claws (1d4)', scores: [16, 12, 13, 7, 10, 11], free: 'claws, limbs (arms), limbs (legs)', limbs: ['arms', 'legs'] },
  { key: 'quadruped', name: 'Quadruped', speed: '40 ft.', natural: 2, good: ['fortitude', 'reflex'], attacks: 'bite (1d6)', scores: [14, 14, 13, 7, 10, 11], free: 'bite, limbs (legs) (2)', limbs: ['legs'] },
  { key: 'serpentine', name: 'Serpentine', speed: '20 ft., climb 20 ft.', natural: 2, good: ['reflex', 'will'], attacks: 'bite (1d6), tail slap (1d6)', scores: [12, 16, 13, 7, 10, 11], free: 'bite, climb, reach (bite), tail, tail slap', limbs: ['tail'] },
  { key: 'aquatic', name: 'Aquatic', speed: '20 ft., swim 40 ft.', natural: 4, good: ['fortitude', 'reflex'], attacks: 'bite (1d6)', scores: [16, 12, 13, 7, 10, 11], free: 'bite, improved natural armor, gills, swim (2)', limbs: ['tail'], apgOnly: true },
  { key: 'tauric', name: 'Tauric', speed: '40 ft.', natural: 2, good: ['fortitude', 'will'], attacks: '2 claws (1d4)', scores: [14, 14, 13, 7, 10, 11], free: 'claws, limbs (arms), limbs (legs) (2)', limbs: ['arms', 'legs'], small: true, apgOnly: true },
];
export const FORM_BY_KEY = Object.fromEntries(EIDOLON_FORMS.map((f) => [f.key, f]));

const MANY = ['claws', 'climb', 'improved-damage', 'improved-natural-armor', 'pincers', 'pull', 'push', 'resistance', 'skilled', 'slam', 'sting', 'swim', 'tail', 'tail-slap', 'tentacle', 'ability-increase', 'immunity', 'limbs'];
const MOST = ['agathion', 'daemon', 'demon', 'devil', 'div', 'elemental', 'protean', 'psychopomp'];
const FIENDS = ['daemon', 'demon', 'devil', 'elemental', 'protean'];
// Evolutions: [key, name, cost, rules]. Rules: min (summoner level), forms, needs (another evolution or 'arms'/'legs'/'tail'
// /'limbs'), choose (what's picked), plus what it changes. unchained: what's different for an unchained summoner
// (subtypes allowed, cost, level). up: an upgrade bought on top of another evolution. many: can be taken more than once
// (the rest only once, as both books say).
export const EVOLUTIONS = [
  ['bite', 'Bite', 1, { attack: 'bite (1d6)', unchained: { subtypes: MOST } }],
  ['claws', 'Claws', 1, { attack: '2 claws (1d4)', needs: 'limbs', unchained: { subtypes: MOST } }],
  ['climb', 'Climb', 1, { speed: 'climb', repeat: 'adds 20 ft. of climb speed' }],
  ['gills', 'Gills', 1, { note: 'breathes underwater' }],
  ['improved-damage', 'Improved damage', 1, { choose: 'attack', stepUp: true, different: true }],
  ['improved-natural-armor', 'Improved natural armor', 1, { natural: 2, max: (lv) => 1 + Math.floor(lv / 5) }],
  ['magic-attacks', 'Magic attacks', 1, { note: 'natural attacks count as magic for DR (and as its alignment at 10th level)' }],
  ['mount', 'Mount', 1, { forms: ['quadruped', 'serpentine'], note: 'a combat-trained mount for a smaller rider', unchained: { subtypes: FIENDS } }],
  ['pincers', 'Pincers', 1, { attack: '2 pincers (1d6)', needs: 'arms', unchained: { subtypes: MOST } }],
  ['pounce', 'Pounce', 1, { forms: ['quadruped'], note: 'full attack after a charge', unchained: { cost: 3, min: 7 } }],
  ['pull', 'Pull', 1, { choose: 'attack', note: 'free combat maneuver to pull a foe 5 ft. closer on a hit' }],
  ['push', 'Push', 1, { choose: 'attack', note: 'free combat maneuver to push a foe 5 ft. away on a hit' }],
  ['reach', 'Reach', 1, { choose: 'attack', note: 'reach +5 ft. with this attack' }],
  ['resistance', 'Resistance', 1, { choose: 'energy', resist: true, different: true }],
  ['scent', 'Scent', 1, { sense: 'scent' }],
  ['skilled', 'Skilled', 1, { choose: 'skill', skill: 8, different: true }],
  ['slam', 'Slam', 1, { attack: 'slam (1d8)', needs: 'arms' }],
  ['sting', 'Sting', 1, { attack: 'sting (1d4)', needs: 'tail', unchained: { subtypes: MOST } }],
  ['swim', 'Swim', 1, { speed: 'swim', repeat: 'adds 20 ft. of swim speed' }],
  ['tail', 'Tail', 1, { note: '+2 racial bonus on Acrobatics checks to balance', limb: 'tail', unchained: { subtypes: MOST } }],
  ['tail-slap', 'Tail slap', 1, { attack: 'tail slap (1d6)', needs: 'tail', unchained: { subtypes: MOST } }],
  ['tentacle', 'Tentacle', 1, { attack: 'tentacle (1d4)', unchained: { subtypes: ['daemon', 'demon', 'protean'] } }],
  ['wing-buffet', 'Wing buffet', 1, { attack: '2 wings (1d4)', needs: 'flight' }],
  ['ability-increase', 'Ability increase', 2, { choose: 'ability', ability: 2 }],
  ['constrict', 'Constrict', 2, { forms: ['serpentine'], needs: 'grab', note: 'grappled foes take the grabbing attack’s damage again' }],
  ['energy-attacks', 'Energy attacks', 2, { min: 5, choose: 'energy4', energyAttack: true }],
  ['flight', 'Flight', 2, { min: 5, speed: 'fly', limb: 'flight' }],
  ['flight-magic', 'Flight by magic', 2, { up: 'flight', note: 'flies by magic: no wings, perfect maneuverability' }],
  ['flight-speed', 'Faster flight', 1, { up: 'flight', repeat: 'adds 20 ft. of fly speed' }],
  ['gore', 'Gore', 2, { attack: 'gore (1d6)', unchained: { subtypes: MOST } }],
  ['grab', 'Grab', 2, { choose: 'attack', note: 'grab on a hit with this attack, +4 on CMB to grapple' }],
  ['immunity', 'Immunity', 2, { choose: 'energy', immune: true, different: true, unchained: { min: 7 } }],
  ['limbs', 'Limbs', 2, { choose: 'limbs', limb: true }],
  ['poison', 'Poison', 2, { min: 7, choose: 'biteOrSting', poison: true, many: true, unchained: { subtypes: FIENDS, many: false } }],
  ['poison-con', 'Constitution poison', 2, { up: 'poison', note: 'poison deals Constitution damage instead of Strength' }],
  ['rake', 'Rake', 2, { min: 4, forms: ['quadruped'], attack: '2 rakes (1d4)', rake: true, note: 'rakes only against a foe it’s grappling' }],
  ['rend', 'Rend', 2, { min: 6, needs: 'claws', note: 'rend when both claws hit: one claw’s damage plus 1-1/2 Strength' }],
  ['trample', 'Trample', 2, { forms: ['biped', 'quadruped'], trample: true }],
  ['tremorsense', 'Tremorsense', 2, { min: 7, sense: 'tremorsense 30 ft.' }],
  ['trip', 'Trip', 2, { needs: 'bite', note: 'free trip attempt on a bite hit', unchained: { subtypes: FIENDS } }],
  ['weapon-training', 'Weapon training', 2, { note: 'Simple Weapon Proficiency' }],
  ['weapon-training-martial', 'Martial weapon training', 2, { up: 'weapon-training', note: 'proficient with martial weapons' }],
  ['blindsense', 'Blindsense', 3, { min: 9, sense: 'blindsense 30 ft.' }],
  ['burrow', 'Burrow', 3, { min: 9, speed: 'burrow' }],
  ['damage-reduction', 'Damage reduction', 3, { min: 9, choose: 'alignment', dr: true, unchained: { min: 15, subtypeDr: true, choose: null } }],
  ['dr-10', 'Damage reduction 10', 2, { min: 12, up: 'damage-reduction', apgOnly: true }],
  ['frightful-presence', 'Frightful presence', 3, { min: 11, frightful: true }],
  ['swallow-whole', 'Swallow whole', 3, { min: 9, needs: 'grab', note: 'swallow a grabbed foe one size smaller', unchained: { subtypes: MOST } }],
  ['web', 'Web', 3, { min: 7, needs: 'climb', web: true, unchained: { subtypes: ['daemon', 'demon', 'protean'] } }],
  ['blindsight', 'Blindsight', 4, { min: 11, needs: 'blindsense', sense: 'blindsight 30 ft.' }],
  ['breath-weapon', 'Breath weapon', 4, { min: 9, choose: 'energy4', breath: true }],
  ['breath-extra', 'Extra breath', 1, { up: 'breath-weapon', max: () => 2, note: 'one more breath a day' }],
  ['fast-healing', 'Fast healing', 4, { min: 11, fastHealing: true }],
  ['fast-healing-more', 'Faster healing', 2, { up: 'fast-healing', max: () => 4, note: '+1 fast healing' }],
  ['large', 'Large', 4, { min: 8, size: 'Large' }],
  ['huge', 'Huge', 6, { min: 13, up: 'large', size: 'Huge' }],
  ['spell-resistance', 'Spell resistance', 4, { min: 9, sr: true }],
].map(([key, name, cost, rules]) => ({ key, name, cost, ...(MANY.includes(key) && { many: true }), ...rules }));
export const EVOLUTION_BY_KEY = Object.fromEntries(EVOLUTIONS.map((e) => [e.key, e]));
export const ENERGIES = ['acid', 'cold', 'electricity', 'fire', 'sonic'];
export const ALIGNMENT_WORDS = ['chaotic', 'evil', 'good', 'lawful'];

/** What an evolution costs and needs for this kind of summoner. */
export const evolutionRules = (ev, unchained) => ({ ...ev, ...(unchained ? ev.unchained : {}) });

// Unchained subtypes: alignment, the base forms allowed, and what each grants at 1st, 4th, 8th, 12th, 16th and 20th level.
// evo: free evolutions [key, choice] ('pick' means the summoner's pick); lose: ones it stops having; resist, immune, dr,
// pool (more evolution points), saves (a situational save bonus) and note.
const R = (types, n = 10) => Object.fromEntries(types.map((t) => [t, n]));
// Base forms' free evolutions for each subtype (these replace the base form's own attacks).
const ARMS_LEGS = [['limbs', 'arms'], ['limbs', 'legs']];
const CLAW_BIPED = [['claws'], ...ARMS_LEGS];
const SLAM_BIPED = [...ARMS_LEGS, ['slam']];
const QUADRUPED = [['limbs', 'legs'], ['limbs', 'legs'], ['bite']];
const SERPENT = (...more) => [['bite'], ...more, ['tail'], ['tail-slap']];
export const EIDOLON_SUBTYPES = {
  agathion: { name: 'Agathion', alignment: ['NG'], forms: ['biped', 'quadruped'], base: { biped: CLAW_BIPED, quadruped: QUADRUPED }, at: {
    1: { evo: [['resistance', 'electricity']], saves: '+4 on saves against poison and petrification' }, 4: { resist: R(['cold', 'sonic']) },
    8: { note: 'lay on hands as a paladin of its Hit Dice' }, 12: { dr: '5/evil', immune: ['petrification'], note: 'truespeech' },
    16: { lose: ['resistance:electricity'], evo: [['immunity', 'electricity']], note: 'speak with animals' }, 20: { dr: '10/evil', note: 'detect thoughts at will' } } },
  angel: { name: 'Angel', alignment: ['LG', 'NG', 'CG'], forms: ['biped'], base: { biped: SLAM_BIPED }, at: {
    1: { evo: [['resistance', 'acid'], ['resistance', 'cold']], saves: '+4 on saves against poison' }, 4: { resist: R(['electricity', 'fire']) },
    8: { evo: [['flight']] }, 12: { dr: '5/evil', immune: ['petrification'], note: 'truespeech' },
    16: { lose: ['resistance:acid', 'resistance:cold'], evo: [['immunity', 'acid'], ['immunity', 'cold']] }, 20: { note: 'protective aura' } } },
  archon: { name: 'Archon', alignment: ['LG'], forms: ['biped'], base: { biped: SLAM_BIPED }, at: {
    1: { evo: [['resistance', 'electricity'], ['skilled', 'Intimidate']], saves: '+4 on saves against poison' }, 4: { pool: 1 },
    8: { evo: [['ability-increase', 'pick']] }, 12: { dr: '5/evil', immune: ['petrification'], note: 'truespeech' },
    16: { lose: ['resistance:electricity', 'skilled:Intimidate'], evo: [['immunity', 'electricity']], note: 'aura of menace' },
    20: { note: 'greater teleport at will (self and 50 lb.)' } } },
  azata: { name: 'Azata', alignment: ['CG'], forms: ['biped', 'serpentine'], base: { biped: ARMS_LEGS, serpentine: [['limbs', 'arms'], ['tail'], ['tail-slap']] }, at: {
    1: { evo: [['resistance', 'electricity'], ['weapon-training'], ['weapon-training-martial']] }, 4: { resist: R(['cold', 'fire']) },
    8: { evo: [['flight']] }, 12: { dr: '5/evil', immune: ['petrification'], note: 'truespeech' },
    16: { lose: ['resistance:electricity'], evo: [['immunity', 'electricity'], ['ability-increase', 'pick']] },
    20: { note: 'can turn into an incorporeal energy form with double fly speed' } } },
  daemon: { name: 'Daemon', alignment: ['NE'], forms: ['biped', 'quadruped', 'serpentine'],
    base: { biped: CLAW_BIPED, quadruped: QUADRUPED, serpentine: [['bite'], ['reach', 'bite'], ['reach', 'sting'], ['sting'], ['tail']] }, at: {
    1: { evo: [['resistance', 'acid']], saves: '+4 on saves against death effects, disease and poison' }, 4: { resist: R(['cold', 'electricity', 'fire']) },
    8: { pool: 1 }, 12: { dr: '5/good', immune: ['death effects', 'disease', 'poison'] },
    16: { lose: ['resistance:acid'], evo: [['immunity', 'acid']], note: 'telepathy' }, 20: { note: 'devour a dying creature’s soul for a profane bonus' } } },
  demon: { name: 'Demon', alignment: ['CE'], forms: ['biped', 'quadruped', 'serpentine'],
    base: { biped: CLAW_BIPED, quadruped: QUADRUPED, serpentine: SERPENT(['improved-damage', 'bite'], ['reach', 'bite']) }, at: {
    1: { evo: [['resistance', 'electricity'], ['resistance', 'fire']], saves: '+4 on saves against poison' }, 4: { resist: R(['acid', 'cold']) },
    8: { pool: 1, immune: ['poison'], dropSaves: true }, 12: { dr: '5/good', evo: [['ability-increase', 'pick']] },
    16: { lose: ['resistance:electricity'], evo: [['immunity', 'electricity']], note: 'telepathy' }, 20: { note: 'constant true seeing' } } },
  devil: { name: 'Devil', alignment: ['LE'], forms: ['biped'], base: { biped: CLAW_BIPED }, at: {
    1: { evo: [['resistance', 'fire'], ['skilled', 'Bluff']], saves: '+4 on saves against poison' }, 4: { resist: R(['acid', 'cold']) },
    8: { evo: [['skilled', 'Diplomacy']], immune: ['poison'] }, 12: { dr: '5/good', note: 'see in darkness' },
    16: { lose: ['resistance:fire'], evo: [['immunity', 'fire']], note: 'telepathy' }, 20: { note: 'regeneration 5 (good weapons, good spells)' } } },
  div: { name: 'Div', alignment: ['NE'], forms: ['biped'], base: { biped: CLAW_BIPED }, at: {
    1: { evo: [['resistance', 'fire']], saves: '+4 on saves against poison' }, 4: { resist: R(['acid', 'electricity']) },
    8: { pool: 1, immune: ['poison'] }, 12: { dr: '5/good', note: 'see in darkness' },
    16: { lose: ['resistance:fire'], evo: [['immunity', 'fire']], note: 'telepathy' }, 20: { note: 'greater teleport at will (self and 50 lb.)' } } },
  elemental: { name: 'Elemental', alignment: ['N'], forms: ['biped', 'quadruped', 'serpentine'], element: true,
    base: { biped: SLAM_BIPED, quadruped: QUADRUPED, serpentine: SERPENT(['improved-natural-armor'], ['reach', 'bite']) }, at: {
    1: { immune: ['paralysis', 'sleep'], air: { evo: [['immunity', 'electricity']] } }, 4: { pool: 1 },
    8: { air: { evo: [['flight'], ['flight-magic']] } }, 12: { immune: ['bleed', 'poison', 'stun'], note: 'can’t be flanked' },
    16: { immune: ['critical hits', 'precision damage'] }, 20: { air: { note: 'whirlwind' } } } },
  inevitable: { name: 'Inevitable', alignment: ['LN'], forms: ['biped'], base: { biped: SLAM_BIPED }, at: {
    1: { saves: '+4 on saves against death effects, disease, necromancy, paralysis, poison, sleep and stun', note: 'counts as a construct and an outsider' },
    4: { saves: '+4 on saves against mind-affecting effects', immune: ['nonlethal damage', 'fatigue', 'exhaustion'] },
    8: { immune: ['death effects', 'disease', 'poison'] }, 12: { dr: '5/chaotic', immune: ['sleep'], note: 'truespeech' },
    16: { immune: ['ability damage', 'ability drain', 'energy drain', 'necromancy effects'] },
    20: { immune: ['paralysis', 'stun', 'effects that need a Fortitude save (unless they work on objects)'] } } },
  protean: { name: 'Protean', alignment: ['CN'], forms: ['serpentine'], base: { serpentine: SERPENT() }, grab: 'tail slap', at: {
    1: { evo: [['resistance', 'acid'], ['grab', 'pick']] }, 4: { resist: R(['electricity', 'sonic']) }, 8: { evo: [['constrict']] },
    12: { dr: '5/lawful', evo: [['blindsense'], ['flight'], ['flight-magic']] },
    16: { lose: ['resistance:acid'], evo: [['immunity', 'acid']], note: 'amorphous anatomy' }, 20: { note: 'constant freedom of movement; change shape (greater polymorph)' } } },
  psychopomp: { name: 'Psychopomp', alignment: ['N'], forms: ['biped', 'quadruped', 'serpentine'],
    base: { biped: SLAM_BIPED, quadruped: QUADRUPED, serpentine: SERPENT(['pull', 'bite'], ['reach', 'bite']) }, at: {
    1: { immune: ['death effects', 'disease', 'poison'] }, 4: { resist: R(['cold', 'electricity']) }, 8: { pool: 1, note: 'spirit touch' },
    12: { dr: '5/adamantine', note: 'spiritsense' }, 16: { evo: [['ability-increase', 'pick']], note: 'invisibility (self) at will' },
    20: { dr: '10/adamantine', evo: [['immunity', 'cold'], ['immunity', 'electricity']] } } },
};
export const ELEMENTS = ['air', 'earth', 'fire', 'water'];

/** What an unchained subtype grants by this level: { evo, resist, immune, dr, pool, saves, notes }. */
export function subtypeGrants(subtypeKey, level, picks = {}) {
  const st = EIDOLON_SUBTYPES[subtypeKey];
  const out = { evo: [], resist: {}, immune: [], dr: null, pool: 0, saves: [], notes: [] };
  if (!st) return out;
  const lost = new Set();
  for (const lv of [1, 4, 8, 12, 16, 20].filter((n) => n <= level)) {
    const steps = [st.at[lv], picks.element === 'air' ? st.at[lv]?.air : null].filter(Boolean);
    for (const g of steps) {
      for (const [key, choice] of g.evo || []) out.evo.push({ key, ...(choice && { choice: choice === 'pick' ? picks[key === 'grab' ? 'grab' : 'ability'] || (key === 'grab' && st.grab) || null : choice }), free: true, from: lv });
      for (const l of g.lose || []) lost.add(l);
      for (const [t, n] of Object.entries(g.resist || {})) out.resist[t] = Math.max(out.resist[t] || 0, n);
      out.immune.push(...(g.immune || []));
      if (g.dr) out.dr = g.dr;
      out.pool += g.pool || 0;
      if (g.dropSaves) out.saves = [];
      if (g.saves) out.saves.push(g.saves);
      if (g.note) out.notes.push(g.note);
    }
  }
  out.evo = out.evo.filter((e) => !lost.has(`${e.key}:${e.choice}`));
  return out;
}

const STEPS = { L: 0, N: 1, C: 2, G: 0, E: 2 };
/** Whether two alignments ("LG", "N") are within one step of each other on both axes together. */
export function withinOneStep(a, b) {
  const split = (x) => (x === 'N' ? ['N', 'N'] : [x[0], x[1]]);
  const [a1, a2] = split(a);
  const [b1, b2] = split(b);
  return Math.abs(STEPS[a1] - STEPS[b1]) + Math.abs((a2 === 'N' ? 1 : STEPS[a2]) - (b2 === 'N' ? 1 : STEPS[b2])) <= 1;
}
