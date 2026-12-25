// Class features that change numbers on the sheet. Core Rulebook classes are written as a whole; every other class
// is written feature by feature further down. The sheet adds up every class.
// Notes are for effects that only apply sometimes, as [what they affect, what they say].

const half = (n) => Math.max(1, Math.floor(n / 2));
const every = (level, start, step) => (level >= start ? 1 + Math.floor((level - start) / step) : 0);

const CORE_CLASSES = {
  barbarian: (lv) => {
    const rage = lv >= 20 ? 8 : lv >= 11 ? 6 : 4;
    const trapSense = Math.floor(lv / 3);
    return {
      fastMovement: 10, // not in heavy armor
      ...(lv >= 7 ? { dr: [{ value: every(lv, 7, 3), type: '—' }] } : {}),
      uncannyDodge: lv >= 2,
      notes: [
        ['other', `Rage: +${rage} Str and Con, +${rage / 2} Will, −2 AC while raging`],
        ...(trapSense ? [['saves', `Trap sense: +${trapSense} Reflex and AC against traps`]] : []),
      ],
    };
  },
  bard: (lv) => {
    const courage = lv >= 17 ? 4 : lv >= 11 ? 3 : lv >= 5 ? 2 : 1;
    return {
      // Bardic knowledge: half the bard's level on every Knowledge check, and they can all be used untrained.
      knowledgeBonus: half(lv),
      knowledgeUntrained: true,
      allUntrained: lv >= 10, // Jack of all trades
      allClassSkills: lv >= 16,
      notes: [
        ['attack', `Inspire courage: +${courage} attack and weapon damage, and +${courage} on saves against charm and fear, for allies who hear you`],
        ...(lv >= 2 ? [['saves', 'Well-versed: +4 on saves against bardic performance, sonic and language-dependent effects']] : []),
      ],
    };
  },
  cleric: (lv) => ({
    notes: [['other', `Channel energy: ${Math.ceil(lv / 2)}d6`]],
  }),
  druid: (lv) => ({
    skills: { 'Knowledge (nature)': 2, Survival: 2 }, // Nature sense
    notes: [
      ...(lv >= 4 ? [['saves', 'Resist nature’s lure: +4 on saves against the spell-like and supernatural abilities of fey, and plant-targeting effects']] : []),
      ...(lv >= 9 ? [['saves', 'Venom immunity: immune to all poisons']] : []),
    ],
  }),
  fighter: (lv) => ({
    // Armor training at 3, 7, 11 and 15: less armor check penalty, more max Dex, and no slowing in medium (then heavy) armor.
    armorTraining: Math.min(4, every(lv, 3, 4)),
    weaponTraining: every(lv, 5, 4),
    notes: lv >= 2 ? [['saves', `Bravery: +${every(lv, 2, 4)} on Will saves against fear`]] : [],
  }),
  monk: (lv) => {
    const unarmed = ['1d6', '1d8', '1d10', '2d6', '2d8', '2d10'][Math.min(5, Math.floor(lv / 4))];
    return {
      // AC bonus: Wisdom bonus plus +1 every 4 levels, when unarmored and without a shield.
      monkAc: Math.floor(lv / 4),
      monkSpeed: 10 * Math.floor(lv / 3),
      maneuverTraining: lv >= 3,
      unarmed,
      notes: [
        ['attack', `Flurry of blows: monk level as base attack (${lv}), −2 on each attack, plus extra attacks`],
        ...(lv >= 3 ? [['saves', 'Still mind: +2 on saves against enchantment spells and effects']] : []),
        ...(lv >= 5 ? [['skills', `High jump: +${lv} Acrobatics to jump`]] : []),
        ...(lv >= 5 ? [['saves', 'Purity of body: immune to all diseases']] : []),
        ...(lv >= 11 ? [['saves', 'Diamond body: immune to all poisons']] : []),
        ...(lv >= 13 ? [['other', `Spell resistance ${lv + 10}`]] : []),
      ],
    };
  },
  paladin: (lv) => ({
    divineGrace: lv >= 2,
    notes: [
      ['attack', `Smite evil: + Cha bonus to attack, +${lv} damage, + Cha bonus deflection to AC against the target`],
      ...(lv >= 2 ? [['other', `Lay on hands: heals ${half(lv)}d6`]] : []),
      ...(lv >= 3 ? [['saves', 'Aura of courage: immune to fear; allies within 10 ft. get +4 against fear']] : []),
      ...(lv >= 3 ? [['saves', 'Divine health: immune to all diseases']] : []),
      ...(lv >= 8 ? [['saves', 'Aura of resolve: immune to charm; allies within 10 ft. get +4 against charm']] : []),
    ],
  }),
  ranger: (lv) => ({
    notes: [
      ['attack', `Favored enemy: ${1 + Math.floor(lv / 5)} chosen types; +2 to +${2 + 2 * Math.floor(lv / 5)} attack, damage, Bluff, Knowledge, Perception, Sense Motive and Survival against them`],
      ['skills', `Track: +${half(lv)} Survival to follow tracks`],
      ...(lv >= 3 ? [['skills', `Favored terrain: ${every(lv, 3, 5)} chosen terrains; +2 initiative, Knowledge (geography), Perception, Stealth and Survival there`]] : []),
    ],
  }),
  rogue: (lv) => {
    const trapSense = Math.floor(lv / 3);
    return {
      // Trapfinding adds half the rogue's level to Disable Device (always) and to Perception to find traps.
      skills: { 'Disable Device': half(lv) },
      uncannyDodge: lv >= 4,
      notes: [
        ['attack', `Sneak attack: +${Math.ceil(lv / 2)}d6 damage against flat-footed or flanked foes`],
        ['skills', `Trapfinding: +${half(lv)} Perception to find traps`],
        ...(trapSense ? [['saves', `Trap sense: +${trapSense} Reflex and AC against traps`]] : []),
      ],
    };
  },
  sorcerer: () => ({}),
  wizard: () => ({}),
};

// What each class feature puts on the sheet, so an archetype that replaces it can take it away:
// field names to clear, and the start of the notes it adds.
const PARTS = {
  barbarian: {
    'fast movement': ['fastMovement'], 'uncanny dodge': ['uncannyDodge'], rage: [/^Rage/], 'trap sense': [/^Trap sense/],
    'damage reduction': ['dr'],
  },
  bard: {
    'bardic knowledge': ['knowledgeBonus', 'knowledgeUntrained'], 'jack of all trades': ['allUntrained', 'allClassSkills'],
    'jack-of-all-trades': ['allUntrained', 'allClassSkills'], 'inspire courage': [/^Inspire courage/], 'well-versed': [/^Well-versed/],
  },
  cleric: { 'channel energy': [/^Channel energy/] },
  druid: { 'nature sense': ['skills'], "resist nature's lure": [/^Resist nature/], 'venom immunity': [/^Venom immunity/] },
  fighter: { bravery: [/^Bravery/] },
  monk: {
    'ac bonus': ['monkAc'], 'fast movement': ['monkSpeed'], 'maneuver training': ['maneuverTraining'], 'unarmed strike': ['unarmed'],
    'flurry of blows': [/^Flurry/], 'still mind': [/^Still mind/], 'high jump': [/^High jump/], 'purity of body': [/^Purity of body/],
    'diamond body': [/^Diamond body/], 'diamond soul': [/^Spell resistance/],
  },
  paladin: {
    'divine grace': ['divineGrace'], 'smite evil': [/^Smite evil/], 'lay on hands': [/^Lay on hands/], 'aura of courage': [/^Aura of courage/],
    'divine health': [/^Divine health/], 'aura of resolve': [/^Aura of resolve/],
  },
  ranger: { 'favored enemy': [/^Favored enemy/], track: [/^Track/], 'favored terrain': [/^Favored terrain/] },
  rogue: { trapfinding: ['skills', /^Trapfinding/], 'uncanny dodge': ['uncannyDodge'], 'sneak attack': [/^Sneak attack/], 'trap sense': [/^Trap sense/] },
};
// Every other class's features that change numbers on the sheet, by feature name, so an archetype that replaces one
// takes it away. Each is [the level it comes at, what it gives at the class's level]. Bonuses can depend on an ability
// modifier (ab), count only when positive, stop at a most, or need light or no armor and no shield.
// What only applies sometimes is left to each feature's own text, which the sheet shows with the numbers worked out.
const LIGHT = ['none', 'light'];
const MONK_DICE = (lv) => ['1d6', '1d8', '1d10', '2d6', '2d8', '2d10'][Math.min(5, Math.floor(lv / 4))];
const atLeast1Half = (lv) => Math.max(1, Math.floor(lv / 2));
const bonus = (stat, type, value, more = {}) => ({ stat, type, value, ...more });
const skills = (names, type, value) => names.map((n) => bonus(`skill:${n}`, type, value));
const sneak = (dice) => ({ notes: [['attack', `Sneak attack: +${dice}d6 damage against flat-footed or flanked foes`]] });
const uncanny = () => ({ uncannyDodge: true });
const atLevel = (lv, fn) => [lv, fn];
// Light and one-handed melee weapons that deal piercing damage, for the swashbuckler's weapon training and precise strike.
export const PIERCING = ['Dagger', 'Punching dagger', 'Spiked gauntlet', 'Wooden stake', 'Shortspear', 'Gladius', 'Light pick', 'Short sword',
  'Spiked armor', 'Spiked light shield', 'Starknife', 'Heavy pick', 'Rapier', 'Scizore', 'Sibat', 'Spiked heavy shield', 'Sword cane',
  'Trident', 'Emei piercer', 'Quadrens', 'Siangham', 'Wakizashi', 'Morningstar', 'Shotel'];

const OTHER_CLASSES = {
  alchemist: {
    alchemy: atLevel(1, (lv) => ({ skills: { 'Craft (alchemy)': lv } })),
    bomb: atLevel(1, (lv) => ({ notes: [['attack', `Bomb: ${Math.ceil(lv / 2)}d6 + Int fire damage, splash ${Math.ceil(lv / 2)} + Int`]] })),
    // +2 at 2nd, +4 at 5th, +6 at 8th, immune at 10th.
    'poison resistance': atLevel(2, (lv) => ({ notes: [['saves', lv >= 10 ? 'Poison immunity: immune to poison' : `Poison resistance: +${lv >= 8 ? 6 : lv >= 5 ? 4 : 2} on saves against poison`]] })),
  },
  cavalier: {
    challenge: atLevel(1, (lv) => ({ notes: [['attack', `Challenge: +${lv} damage against the target; −2 AC against everyone else`]] })),
  },
  samurai: {
    challenge: atLevel(1, (lv) => ({ notes: [['attack', `Challenge: +${lv} damage against the target; −2 AC against everyone else`]] })),
    'weapon expertise': atLevel(3, () => ({ notes: [['attack', 'Weapon expertise: +2 to confirm critical hits with your chosen weapon']] })),
  },
  inquisitor: {
    'stern gaze': atLevel(1, (lv) => ({ bonuses: skills(['Intimidate', 'Sense Motive'], 'morale', atLeast1Half(lv)) })),
    'cunning initiative': atLevel(2, () => ({ bonuses: [bonus('initiative', 'untyped', 0, { ab: 'wis' })] })),
    'monster lore': atLevel(1, () => ({ notes: [['skills', 'Monster lore: + Wis on Knowledge checks to identify creatures']] })),
    track: atLevel(2, (lv) => ({ notes: [['skills', `Track: +${Math.floor(lv / 2)} Survival to follow tracks`]] })),
  },
  antipaladin: {
    'unholy resilience': atLevel(2, () => ({ divineGrace: true })),
    'smite good': atLevel(1, (lv) => ({ notes: [['attack', `Smite good: + Cha bonus to attack, +${lv} damage, + Cha bonus deflection to AC against the target`]] })),
    'touch of corruption': atLevel(2, (lv) => ({ notes: [['other', `Touch of corruption: ${Math.floor(lv / 2)}d6 damage`]] })),
  },
  'battle-herald': {
    'voice of authority': atLevel(1, () => ({ bonuses: skills(['Diplomacy', 'Intimidate'], 'untyped', 2) })),
  },
  'master-spy': {
    'art of deception': atLevel(1, (lv) => ({ bonuses: skills(['Bluff', 'Disguise', 'Sense Motive'], 'untyped', lv) })),
    'sneak attack': atLevel(1, (lv) => sneak(1 + Math.floor((lv - 1) / 3))),
  },
  'stalwart-defender': {
    'ac bonus': atLevel(1, (lv) => ({ bonuses: [bonus('ac', 'dodge', 1 + Math.floor((lv - 1) / 3))] })),
    'uncanny dodge': atLevel(3, uncanny),
    'damage reduction': atLevel(5, (lv) => ({ dr: [{ value: lv >= 10 ? 5 : lv >= 7 ? 3 : 1, type: '—' }] })),
  },
  'arcane-trickster': { 'sneak attack': atLevel(2, (lv) => sneak(Math.floor(lv / 2))) },
  assassin: {
    'sneak attack': atLevel(1, (lv) => sneak(Math.ceil(lv / 2))),
    'uncanny dodge': atLevel(2, uncanny),
    'save bonus against poison': atLevel(2, (lv) => ({ notes: [['saves', `+${Math.floor(lv / 2)} on saves against poison`]] })),
  },
  'dragon-disciple': {
    'natural armor increase': atLevel(1, (lv) => ({ naturalArmor: lv >= 7 ? 3 : lv >= 4 ? 2 : 1 })),
    'ability boost': atLevel(2, (lv) => ({ abilities: { str: lv >= 4 ? 4 : 2, con: lv >= 6 ? 2 : 0, int: lv >= 8 ? 2 : 0 } })),
    wings: atLevel(9, () => ({ fly: 60 })),
  },
  duelist: {
    'canny defense': atLevel(1, (lv) => ({ bonuses: [bonus('ac', 'dodge', 0, { ab: 'int', positive: true, most: lv, armor: ['none', 'light'], noShield: true, melee: true })] })),
    'precise strike': atLevel(1, (lv) => ({ notes: [['attack', `Precise strike: +${lv} damage with a light or one-handed piercing weapon, no off-hand attack`]] })),
    'improved reaction': atLevel(2, (lv) => ({ bonuses: [bonus('initiative', 'untyped', lv >= 8 ? 4 : 2)] })),
    grace: atLevel(4, () => ({ bonuses: [bonus('reflex', 'competence', 2, { armor: LIGHT, noShield: true })] })),
  },
  loremaster: { lore: atLevel(2, (lv) => ({ knowledgeBonus: Math.floor(lv / 2), knowledgeUntrained: true })) },
  shadowdancer: { 'uncanny dodge': atLevel(2, uncanny) },
  gunslinger: { nimble: atLevel(2, (lv) => ({ bonuses: [bonus('ac', 'dodge', Math.min(5, 1 + Math.floor((lv - 2) / 4)), { armor: LIGHT })] })) },
  ninja: {
    'sneak attack': atLevel(1, (lv) => sneak(Math.ceil(lv / 2))),
    'no trace': atLevel(3, (lv) => ({ bonuses: skills(['Disguise'], 'insight', 1 + Math.floor((lv - 3) / 3)) })),
    'uncanny dodge': atLevel(4, uncanny),
  },
  bloodrager: {
    'fast movement': atLevel(1, () => ({ fastMovement: 10 })),
    'uncanny dodge': atLevel(2, uncanny),
    'blood sanctuary': atLevel(3, () => ({ notes: [['saves', 'Blood sanctuary: +2 on saves against your own and allies’ spells']] })),
    'damage reduction': atLevel(7, (lv) => ({ dr: [{ value: 1 + Math.floor((lv - 7) / 3), type: '—' }] })),
  },
  brawler: {
    'unarmed strike': atLevel(1, (lv) => ({ unarmed: MONK_DICE(lv) })),
    'ac bonus': atLevel(4, (lv) => {
      const n = lv >= 18 ? 4 : lv >= 13 ? 3 : lv >= 9 ? 2 : 1;
      return { bonuses: [bonus('ac', 'dodge', n, { armor: LIGHT }), bonus('cmd', 'dodge', n, { armor: LIGHT })] };
    }),
  },
  hunter: { track: atLevel(2, (lv) => ({ notes: [['skills', `Track: +${Math.floor(lv / 2)} Survival to follow tracks`]] })) },
  investigator: {
    alchemy: atLevel(1, (lv) => ({ skills: { 'Craft (alchemy)': lv } })),
    trapfinding: atLevel(1, (lv) => ({ skills: { 'Disable Device': atLeast1Half(lv) }, notes: [['skills', `Trapfinding: +${atLeast1Half(lv)} Perception to find traps`]] })),
    'keen recollection': atLevel(3, () => ({ knowledgeUntrained: true })),
    'poison resistance': atLevel(2, (lv) => ({ notes: [['saves', lv >= 11 ? 'Poison immunity: immune to poison' : `+${lv >= 8 ? 6 : lv >= 5 ? 4 : 2} on saves against poison`]] })),
    'studied combat': atLevel(4, (lv) => ({ notes: [['attack', `Studied combat: +${Math.floor(lv / 2)} insight on attack and damage against your studied target`]] })),
    'studied strike': atLevel(4, (lv) => ({ notes: [['attack', `Studied strike: +${Math.floor((lv - 2) / 2)}d6 precision damage against your studied target`]] })),
  },
  skald: {
    'bardic knowledge': atLevel(1, (lv) => ({ knowledgeBonus: atLeast1Half(lv), knowledgeUntrained: true })),
    'well-versed': atLevel(2, () => ({ notes: [['saves', 'Well-versed: +4 on saves against bardic performance, sonic and language-dependent effects']] })),
    'uncanny dodge': atLevel(4, uncanny),
    'damage reduction': atLevel(9, (lv) => ({ dr: [{ value: lv >= 19 ? 3 : lv >= 14 ? 2 : 1, type: '—' }] })),
  },
  slayer: {
    'studied target': atLevel(1, (lv) => ({ notes: [['attack', `Studied target: +${1 + Math.floor(lv / 5)} on attack, damage, Bluff, Knowledge, Perception, Sense Motive and Survival against it`]] })),
    track: atLevel(1, (lv) => ({ notes: [['skills', `Track: +${atLeast1Half(lv)} Survival to follow tracks`]] })),
    'sneak attack': atLevel(3, (lv) => sneak(Math.floor(lv / 3))),
  },
  swashbuckler: {
    nimble: atLevel(3, (lv) => ({ bonuses: [bonus('ac', 'dodge', Math.min(5, 1 + Math.floor((lv - 3) / 4)), { armor: LIGHT })] })),
    'swashbuckler weapon training': atLevel(5, (lv) => {
      const n = Math.min(4, 1 + Math.floor((lv - 5) / 4));
      return { weaponBonus: [{ weapons: PIERCING, attack: n, damage: n }] };
    }),
  },
  warpriest: {
    'sacred weapon': atLevel(1, (lv) => ({ notes: [['attack', `Sacred weapon: your deity’s weapon and weapons with Weapon Focus deal ${['1d6', '1d8', '1d10', '2d6', '2d8'][Math.min(4, Math.floor(lv / 5))]} base damage`]] })),
  },
  mesmerist: {
    'consummate liar': atLevel(1, (lv) => ({ bonuses: skills(['Bluff'], 'untyped', atLeast1Half(lv)) })),
    'towering ego': atLevel(2, () => ({ bonuses: [bonus('will', 'untyped', 0, { ab: 'cha', positive: true })] })),
  },
  occultist: { 'magic item skill': atLevel(2, (lv) => ({ bonuses: skills(['Use Magic Device'], 'untyped', Math.floor(lv / 2)) })) },
  shifter: {
    'shifter claws': atLevel(1, (lv) => ({ naturalAttacks: [{ name: 'Claw', count: 2, damage: lv >= 13 ? '1d10' : lv >= 11 ? '1d8' : lv >= 7 ? '1d6' : '1d4' }] })),
    'defensive instinct': atLevel(2, (lv) => ({ monkAc: Math.floor(lv / 4) })),
    track: atLevel(2, (lv) => ({ notes: [['skills', `Track: +${Math.floor(lv / 2)} Survival to follow tracks`]] })),
  },
  'barbarian-unchained': {
    'fast movement': atLevel(1, () => ({ fastMovement: 10 })),
    rage: atLevel(1, (lv) => {
      const n = lv >= 20 ? 4 : lv >= 11 ? 3 : 2;
      return { notes: [['other', `Rage: +${n} melee attack, melee damage and Will, ${n} temporary hp per Hit Die, −2 AC`]] };
    }),
    'uncanny dodge': atLevel(2, uncanny),
    'danger sense': atLevel(3, (lv) => ({ notes: [['saves', `Danger sense: +${Math.floor(lv / 3)} Reflex and AC against traps, and Perception to avoid surprise`]] })),
    'damage reduction': atLevel(7, (lv) => ({ dr: [{ value: 1 + Math.floor((lv - 7) / 3), type: '—' }] })),
  },
  'monk-unchained': {
    'ac bonus': atLevel(1, (lv) => ({ monkAc: Math.floor(lv / 4) })),
    'unarmed strike': atLevel(1, (lv) => ({ unarmed: MONK_DICE(lv) })),
    'flurry of blows': atLevel(1, (lv) => ({ notes: [['attack', `Flurry of blows: ${lv >= 11 ? 'two extra attacks' : 'one extra attack'} at your full attack bonus`]] })),
    'fast movement': atLevel(3, (lv) => ({ monkSpeed: 10 * Math.floor(lv / 3) })),
    'still mind': atLevel(4, () => ({ notes: [['saves', 'Still mind: +2 on saves against enchantment spells and effects']] })),
    'purity of body': atLevel(5, () => ({ notes: [['saves', 'Purity of body: immune to all diseases']] })),
    'perfect self': atLevel(20, () => ({ dr: [{ value: 10, type: 'chaotic' }] })),
  },
  'rogue-unchained': {
    'sneak attack': atLevel(1, (lv) => sneak(Math.ceil(lv / 2))),
    trapfinding: atLevel(1, (lv) => ({ skills: { 'Disable Device': atLeast1Half(lv) }, notes: [['skills', `Trapfinding: +${atLeast1Half(lv)} Perception to find traps`]] })),
    'danger sense': atLevel(3, (lv) => ({ notes: [['saves', `Danger sense: +${Math.floor(lv / 3)} Reflex and AC against traps, and Perception to avoid surprise`]] })),
    'uncanny dodge': atLevel(4, uncanny),
  },
};

// Features that come in ranks, like armor training 1 to 4: [field, first level, levels between ranks, most ranks].
const RANKED = { fighter: { 'armor training': ['armorTraining', 3, 4, 4], 'weapon training': ['weaponTraining', 5, 4, 4] } };

/** True for the Core Rulebook's eleven classes, whose features are written as a whole above. */
export const isCoreClass = (classId) => Boolean(CORE_CLASSES[/:crb:classes\/([a-z]+)$/.exec(String(classId))?.[1]]);

/** Every other class's features it has reached and that no archetype replaced, merged into one set of effects. */
function otherClass(slug, levels, replaced) {
  const out = { name: slug, notes: [], bonuses: [], dr: [], naturalAttacks: [], weaponBonus: [], skills: {}, abilities: {} };
  for (const [key, [at, fn]] of Object.entries(OTHER_CLASSES[slug])) {
    if (levels < at || replaced.some((r) => r.base === key)) continue;
    for (const [field, v] of Object.entries(fn(levels))) {
      if (Array.isArray(v)) out[field].push(...v);
      else if (field === 'skills' || field === 'abilities') for (const [k, n] of Object.entries(v)) out[field][k] = (out[field][k] || 0) + n;
      else out[field] = v;
    }
  }
  return out;
}

/**
 * The class-feature effects for one class, or null if it has none that change numbers.
 * replaced is the features an archetype takes away, as { base, rank } (see archetypes.js).
 */
export function classFeatures(classId, levels, replaced = []) {
  const slug = String(classId).split('/').pop();
  if (!isCoreClass(classId)) return OTHER_CLASSES[slug] ? otherClass(slug, levels, replaced) : null;
  const m = /:crb:classes\/([a-z]+)$/.exec(String(classId));
  const fn = CORE_CLASSES[m[1]];
  const out = { name: m[1], ...fn(levels) };
  for (const r of replaced) {
    for (const part of PARTS[m[1]]?.[r.base] || []) {
      if (part instanceof RegExp) out.notes = (out.notes || []).filter(([, text]) => !part.test(text));
      else if (part === 'monkAc') out.monkAc = null;
      else delete out[part];
    }
  }
  // A ranked feature loses only the ranks replaced, so an archetype that swaps armor training 1 keeps 2, 3 and 4.
  for (const [base, [field, start, step, most]] of Object.entries(RANKED[m[1]] || {})) {
    const reached = Math.min(most, every(levels, start, step));
    const gone = replaced.filter((r) => r.base === base);
    if (!gone.length) continue;
    out[field] = gone.some((r) => r.rank == null) ? 0 : Math.max(0, reached - gone.filter((r) => r.rank <= reached).length);
  }
  return out;
}
