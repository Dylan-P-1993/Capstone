// Magic weapon, armor and shield special abilities from the Core Rulebook: what each costs (a +N equivalent, or a
// fixed price in gp) and what it does on the sheet. A weapon or armor needs at least a +1 enhancement bonus first,
// and its enhancement plus abilities can't go past +10.

const ENERGIES = ['acid', 'cold', 'electricity', 'fire', 'sonic'];

// [key, name, +N or null, fixed gp or null, what it does]
const WEAPON = [
  ['anarchic', 'Anarchic', 2, null, { note: '+2d6 damage against lawful creatures' }],
  ['axiomatic', 'Axiomatic', 2, null, { note: '+2d6 damage against chaotic creatures' }],
  ['bane', 'Bane', 1, null, { note: '+2 enhancement and +2d6 damage against one creature type (chosen when made)' }],
  ['brilliant-energy', 'Brilliant energy', 4, null, { note: 'ignores armor and shield bonuses to AC; can’t harm undead, constructs or objects' }],
  ['dancing', 'Dancing', 4, null, { note: 'can fight on its own for 4 rounds' }],
  ['defending', 'Defending', 1, null, { note: 'move some of its enhancement bonus to AC each round' }],
  ['disruption', 'Disruption', 2, null, { note: 'undead hit must make a DC 14 Will save or be destroyed' }],
  ['distance', 'Distance', 1, null, { note: 'double range increment' }],
  ['flaming', 'Flaming', 1, null, { damage: '1d6 fire' }],
  ['flaming-burst', 'Flaming burst', 2, null, { damage: '1d6 fire', burst: 'fire' }],
  ['frost', 'Frost', 1, null, { damage: '1d6 cold' }],
  ['ghost-touch', 'Ghost touch', 1, null, { note: 'hits incorporeal creatures normally' }],
  ['holy', 'Holy', 2, null, { note: '+2d6 damage against evil creatures' }],
  ['icy-burst', 'Icy burst', 2, null, { damage: '1d6 cold', burst: 'cold' }],
  ['keen', 'Keen', 1, null, { keen: true }],
  ['ki-focus', 'Ki focus', 1, null, { note: 'ki abilities work through it' }],
  ['merciful', 'Merciful', 1, null, { damage: '1d6 nonlethal', note: 'all its damage is nonlethal' }],
  ['mighty-cleaving', 'Mighty cleaving', 1, null, { note: 'Cleave can hit one more foe' }],
  ['returning', 'Returning', 1, null, { note: 'flies back after being thrown' }],
  ['seeking', 'Seeking', 1, null, { note: 'ignores concealment miss chances' }],
  ['shock', 'Shock', 1, null, { damage: '1d6 electricity' }],
  ['shocking-burst', 'Shocking burst', 2, null, { damage: '1d6 electricity', burst: 'electricity' }],
  ['speed', 'Speed', 3, null, { note: 'one extra attack at full bonus in a full attack' }],
  ['spell-storing', 'Spell storing', 1, null, { note: 'stores one spell of up to 3rd level' }],
  ['throwing', 'Throwing', 1, null, { note: 'can be thrown, range 10 ft.' }],
  ['thundering', 'Thundering', 1, null, { burst: 'sonic', note: 'deafens on a critical hit (DC 14 Fort)' }],
  ['unholy', 'Unholy', 2, null, { note: '+2d6 damage against good creatures' }],
  ['vicious', 'Vicious', 1, null, { damage: '2d6', note: 'also deals 1d6 to you' }],
  ['vorpal', 'Vorpal', 5, null, { note: 'beheads on a natural 20 confirmed critical (slashing only)' }],
  ['wounding', 'Wounding', 2, null, { note: '1 point of bleed damage on a hit' }],
];
const ARMOR = [
  ['fortification-light', 'Fortification, light', 1, null, { note: '25% chance to ignore a critical hit or sneak attack' }],
  ['fortification-moderate', 'Fortification, moderate', 3, null, { note: '50% chance to ignore a critical hit or sneak attack' }],
  ['fortification-heavy', 'Fortification, heavy', 5, null, { note: '75% chance to ignore a critical hit or sneak attack' }],
  ['glamered', 'Glamered', null, 2700, { note: 'can look like ordinary clothing' }],
  ['ghost-touch-armor', 'Ghost touch', 3, null, { note: 'its bonus counts against incorporeal attacks' }],
  ['invulnerability', 'Invulnerability', 3, null, { dr: '5/magic' }],
  ['reflecting', 'Reflecting', 5, null, { note: 'reflect a spell back at its caster once a day' }],
  ['shadow', 'Shadow', null, 3750, { skills: { Stealth: 5 } }],
  ['shadow-improved', 'Shadow, improved', null, 15000, { skills: { Stealth: 10 } }],
  ['shadow-greater', 'Shadow, greater', null, 33750, { skills: { Stealth: 15 } }],
  ['slick', 'Slick', null, 3750, { skills: { 'Escape Artist': 5 } }],
  ['slick-improved', 'Slick, improved', null, 15000, { skills: { 'Escape Artist': 10 } }],
  ['slick-greater', 'Slick, greater', null, 33750, { skills: { 'Escape Artist': 15 } }],
  ['spell-resistance-13', 'Spell resistance (13)', 2, null, { sr: 13 }],
  ['spell-resistance-15', 'Spell resistance (15)', 3, null, { sr: 15 }],
  ['spell-resistance-17', 'Spell resistance (17)', 4, null, { sr: 17 }],
  ['spell-resistance-19', 'Spell resistance (19)', 5, null, { sr: 19 }],
  ['etherealness', 'Etherealness', null, 49000, { note: 'become ethereal at will' }],
  ...ENERGIES.flatMap((e) => [
    [`${e}-resistance`, `Energy resistance (${e})`, null, 18000, { resist: [e, 10] }],
    [`${e}-resistance-improved`, `Energy resistance, improved (${e})`, null, 42000, { resist: [e, 20] }],
    [`${e}-resistance-greater`, `Energy resistance, greater (${e})`, null, 66000, { resist: [e, 30] }],
  ]),
];
const SHIELD = [
  ['arrow-catching', 'Arrow catching', 1, null, { note: '+1 deflection against ranged attacks; draws ranged attacks at nearby allies' }],
  ['bashing', 'Bashing', 1, null, { note: 'shield bash as a weapon two sizes larger' }],
  ['blinding', 'Blinding', 1, null, { note: 'flash of light twice a day (DC 14 Reflex or blinded)' }],
  ['animated', 'Animated', 2, null, { note: 'protects you without being held' }],
  ['arrow-deflection', 'Arrow deflection', 2, null, { note: 'deflect one ranged attack a round, as Deflect Arrows' }],
];

// How it reads in an item's name: "light fortification", "improved shadow", "greater energy resistance (fire)".
const shortName = (name) => {
  const paren = / \(.+\)$/.exec(name)?.[0] || '';
  const [base, kind] = name.replace(paren, '').split(', ');
  return `${kind ? `${kind} ` : ''}${base}${paren}`.toLowerCase();
};
const make = (list, kinds) => list.map(([key, name, bonus, price, does]) => ({ key, name, short: shortName(name), bonus, price, does, kinds }));
export const SPECIAL_ABILITIES = [...make(WEAPON, ['weapon']), ...make(ARMOR, ['armor', 'shield']), ...make(SHIELD, ['shield'])];
const byKey = new Map(SPECIAL_ABILITIES.map((a) => [a.key, a]));

/** The special abilities an item of this kind can have. */
export const abilitiesFor = (category) => SPECIAL_ABILITIES.filter((a) => a.kinds.includes(category));
/** An item's abilities, as their entries, leaving out any it can't have. */
export const itemAbilities = (item) => (item?.special || []).map((k) => byKey.get(k)).filter((a) => a && a.kinds.includes(item.category));

/** Checks a list of ability keys for an item: { special } or { problem }. */
export function cleanSpecial(raw, category, enhancement) {
  if (raw == null) return { special: [] };
  if (!Array.isArray(raw) || raw.length > 6) return { problem: 'An item can have up to 6 special abilities.' };
  const special = [...new Set(raw)];
  for (const k of special) if (!byKey.get(k)?.kinds.includes(category)) return { problem: 'One of those special abilities doesn’t fit this item.' };
  const plus = special.reduce((n, k) => n + (byKey.get(k).bonus || 0), 0);
  if (plus && !(enhancement >= 1)) return { problem: 'Special abilities need at least a +1 enhancement bonus.' };
  if ((enhancement || 0) + plus > 10) return { problem: 'Enhancement and special abilities can’t add up to more than +10.' };
  return { special };
}

/** What the abilities add on the sheet: worn bonuses, spell resistance, energy resistance and notes. */
export function abilityBonuses(abilities) {
  const bonuses = [];
  const notes = [];
  let sr = 0;
  for (const a of abilities) {
    for (const [skill, n] of Object.entries(a.does.skills || {})) bonuses.push({ stat: `skill:${skill}`, type: 'competence', value: n });
    if (a.does.dr) bonuses.push({ stat: 'dr', type: a.does.dr.split('/')[1], value: Number(a.does.dr.split('/')[0]) });
    if (a.does.resist) bonuses.push({ stat: `resist:${a.does.resist[0]}`, type: 'untyped', value: a.does.resist[1] });
    if (a.does.sr) sr = Math.max(sr, a.does.sr);
    if (a.does.note) notes.push(`${a.name}: ${a.does.note}`);
  }
  return { bonuses, notes, sr };
}

/** The +N an item's abilities count as, for its price. */
export const abilityPlus = (keys) => keys.reduce((n, k) => n + (byKey.get(k)?.bonus || 0), 0);
/** The fixed gp an item's abilities add to its price. */
export const abilityGp = (keys) => keys.reduce((n, k) => n + (byKey.get(k)?.price || 0), 0);
