// Core Rulebook class features that change numbers on the sheet.
// Each class gives a function of its level that returns its effects, and the sheet adds up every class.
// Notes are for effects that only apply sometimes, as [what they affect, what they say].

const half = (n) => Math.max(1, Math.floor(n / 2));
const every = (level, start, step) => (level >= start ? 1 + Math.floor((level - start) / step) : 0);

const CORE_CLASSES = {
  barbarian: (lv) => {
    const rage = lv >= 20 ? 8 : lv >= 11 ? 6 : 4;
    const trapSense = Math.floor(lv / 3);
    return {
      fastMovement: 10, // not in heavy armor
      uncannyDodge: lv >= 2,
      notes: [
        ['other', `Rage: +${rage} Str and Con, +${rage / 2} Will, −2 AC while raging`],
        ...(trapSense ? [['saves', `Trap sense: +${trapSense} Reflex and AC against traps`]] : []),
        ...(lv >= 7 ? [['other', `Damage reduction ${every(lv, 7, 3)}/—`]] : []),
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
    'damage reduction': [/^Damage reduction/],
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
// Features that come in ranks, like armor training 1 to 4: [field, first level, levels between ranks, most ranks].
const RANKED = { fighter: { 'armor training': ['armorTraining', 3, 4, 4], 'weapon training': ['weaponTraining', 5, 4, 4] } };

/**
 * The class-feature effects for one class, or null if it isn't one of the Core Rulebook classes.
 * replaced is the features an archetype takes away, as { base, rank } (see archetypes.js).
 */
export function classFeatures(classId, levels, replaced = []) {
  const m = /:crb:classes\/([a-z]+)$/.exec(String(classId));
  const fn = m && CORE_CLASSES[m[1]];
  if (!fn) return null;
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
