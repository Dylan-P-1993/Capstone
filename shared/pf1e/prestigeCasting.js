// Prestige classes that raise another class's spellcasting: an eldritch knight's "+1 level of existing arcane
// spellcasting class". Each raise counts as a level of that class for spells per day, spells known and caster level only.
// A bloodline's, mystery's or patron's bonus spells still come only from the class's own levels.

const KINDS = {
  arcane: ['arcanist', 'bard', 'bloodrager', 'magus', 'skald', 'sorcerer', 'summoner', 'summoner-unchained', 'witch', 'wizard'],
  divine: ['antipaladin', 'cleric', 'druid', 'hunter', 'inquisitor', 'oracle', 'paladin', 'ranger', 'shaman', 'warpriest'],
  psychic: ['medium', 'mesmerist', 'occultist', 'psychic', 'spiritualist'],
};
const ANY = Object.values(KINDS).flat();

const ALL = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const FROM_2ND = ALL.slice(1);
// Not at 1st, 5th or 9th level.
const SEVEN = [2, 3, 4, 6, 7, 8, 10];
const EVEN = [2, 4, 6, 8, 10];

/**
 * By class id ending: [{ at, of, ... }]. at: the prestige levels that raise, of: the classes that can be raised.
 * optional: a player may pick something else instead. each: one pick per raise, up to max. full: every class feature
 * goes up, not only spells. wholeLevel: every level of the prestige class counts for caster level.
 */
export const PRESTIGE_CASTING = {
  'agent-of-the-grave': [{ at: [2, 3, 4, 5], of: ANY }],
  'arcane-archer': [{ at: SEVEN, of: KINDS.arcane }],
  'arcane-trickster': [{ at: ALL, of: ANY }],
  'arclord-of-a-wizard-ruled-nation': [{ at: ALL, of: KINDS.arcane }],
  'argent-dramaturge': [{ at: ALL, of: ANY }],
  'ashavic-dancer': [{ at: FROM_2ND, of: ANY }],
  'rival-company-agent': [{ at: EVEN, of: ['bard', 'inquisitor', 'mesmerist'], optional: true, each: true, max: 2, label: 'Master Caster secret' }],
  'balanced-scale-of-the-god-of-cities-and-wealth': [{ at: [2, 3, 4, 5, 6], of: KINDS.divine, wholeLevel: true }],
  'blackfire-adept': [{ at: SEVEN, of: ANY }],
  bloatmage: [{ at: ALL, of: KINDS.arcane }],
  brewkeeper: [{ at: FROM_2ND, of: ANY }],
  'chernasardo-warden': [{ at: EVEN, of: ANY, optional: true, full: true, label: 'Aligned class' }],
  cyphermage: [{ at: ALL, of: KINDS.arcane }],
  daivrat: [{ at: FROM_2ND, of: KINDS.arcane }],
  'the-sun-goddess-anchorite': [{ at: FROM_2ND, of: ANY }],
  'the-sun-goddess-dissident': [{ at: ALL, of: ANY }],
  'death-slayer': [{ at: [2, 3, 4, 5, 7, 8, 9, 10], of: ANY }],
  demoniac: [{ at: FROM_2ND, of: ANY }],
  diabolist: [{ at: FROM_2ND, of: ANY }],
  'divine-scion': [{ at: ALL, of: KINDS.divine }],
  'dragon-disciple': [{ at: SEVEN, of: KINDS.arcane }],
  'eldritch-knight': [{ at: FROM_2ND, of: KINDS.arcane }],
  'enchanting-courtesan': [{ at: FROM_2ND, of: ANY }],
  'envoy-of-balance': [{ at: ALL, of: ANY }],
  'esoteric-knight': [{ at: EVEN, of: KINDS.psychic }],
  exalted: [{ at: ALL, of: KINDS.divine }],
  feysworn: [{ at: FROM_2ND, of: ANY }],
  'genie-binder': [{ at: [2, 4, 5], of: ANY }],
  'gray-corsair': [{ at: EVEN, of: ['bard', 'cleric', 'inquisitor', 'magus', 'mesmerist', 'psychic', 'sorcerer', 'wizard'], optional: true, label: 'Gray focus' }],
  'gray-gardener': [{ at: SEVEN, of: KINDS.divine }],
  harrower: [{ at: ALL, of: ANY }],
  'knight-of-law-signifer': [{ at: ALL, of: ANY }],
  hinterlander: [{ at: FROM_2ND, of: ANY }],
  'holy-vindicator': [{ at: SEVEN, of: KINDS.divine }],
  'inheritors-crusader': [{ at: [1, 2, 3], of: ['cleric', 'paladin'] }],
  'living-monolith': [{ at: FROM_2ND, of: ANY, optional: true, label: 'Ib stone' }],
  loremaster: [{ at: ALL, of: ANY }],
  'academy-arcanist': [{ at: ALL, of: KINDS.arcane }],
  'master-chymist': [{ at: [2, 3, 5, 6, 7, 9, 10], of: ['alchemist'] }],
  'mortal-usher': [{ at: EVEN, of: ANY, optional: true, full: true, label: 'Mortal talents class' }],
  'mystery-cultist': [{ at: FROM_2ND, of: ANY }],
  'mystic-theurge': [{ at: ALL, of: KINDS.arcane, label: 'Arcane spellcasting raised' }, { at: ALL, of: KINDS.divine, label: 'Divine spellcasting raised' }],
  'nature-warden': [{ at: SEVEN, of: KINDS.divine }],
  'pathfinder-field-agent': [{ at: [3, 6, 9], of: ANY, optional: true, each: true, max: 1, label: 'Greater Casting training' }],
  'pathfinder-savant': [{ at: FROM_2ND, of: ANY }],
  proctor: [{ at: FROM_2ND, of: ANY }],
  'rage-prophet': [{ at: [2, 3, 4, 6, 7, 9, 10], of: KINDS.divine }],
  'false-god-priest': [{ at: SEVEN, of: KINDS.arcane }],
  riftwarden: [{ at: SEVEN, of: ANY }],
  ritualist: [{ at: ALL, of: ANY }],
  'spirit-binding-emissary': [{ at: SEVEN, of: ANY }],
  runeguard: [{ at: FROM_2ND, of: ANY }],
  'scar-seeker': [{ at: EVEN, of: ANY }],
  skyseeker: [{ at: SEVEN, of: KINDS.divine }],
  souldrinker: [{ at: [2, 3, 4, 5, 7, 8, 9, 10], of: ANY }],
  'sphere-singer': [{ at: [2, 3, 4, 5, 6, 7, 8, 10], of: ANY }],
  spherewalker: [{ at: [1, 2, 3, 4, 5], of: ANY }],
  'storm-kindler': [{ at: SEVEN, of: ANY }],
  'tattooed-mystic': [{ at: SEVEN, of: ANY }],
  'desert-alchemist': [{ at: ALL, of: [...KINDS.arcane, 'alchemist'] }],
  'umbral-court-agent': [{ at: SEVEN, of: ANY }],
  'veiled-illusionist': [{ at: ALL, of: ANY }],
  'a-city-devil': [{ at: [2, 6, 10], of: KINDS.psychic, optional: true, each: true, label: 'Occult studies' }],
};

const slug = (id) => String(id || '').split('/').pop();
const keyOf = (i) => (i ? `raises${i + 1}` : 'raises');

// The creator only knows its classes by id until they load, so "summoner-unchained" reads "Summoner (unchained)".
const nameOf = (k) => k.name || slug(k.id).replace(/^./, (c) => c.toUpperCase()).replace(/-unchained$/, ' (unchained)');

/** The character's classes one rule can raise, as choice options. */
const fitting = (rule, classes) => classes.filter((k) => rule.of.includes(slug(k.id))).map((k) => ({ id: k.id, name: nameOf(k), features: [] }));

/**
 * A prestige class's spellcasting choices, in the shape classOptions.js uses. There's none when only one class fits, since
 * that's the one raised. cls.others holds the character's classes (added by withFeatPicks).
 */
export function raiseGroups(cls) {
  return (PRESTIGE_CASTING[slug(cls?.id)] || []).flatMap((rule, i) => {
    const options = fitting(rule, cls.others || []);
    const at = rule.at.filter((n) => n <= cls.levels);
    if (!options.length || !at.length || (options.length === 1 && !rule.optional)) return [];
    const slots = (rule.optional && !rule.each ? at.slice(0, 1) : at.slice(0, rule.max || 99)).map((level) => ({ level }));
    return [{ key: keyOf(i), label: rule.label || 'Spellcasting raised', path: false, slots, options, repeat: true, optional: Boolean(rule.optional), follows: !rule.each, ask: 'which class its spellcasting levels go to' }];
  });
}

/**
 * What a character's prestige classes add to each casting class: { classId: { levels, caster, full, from: [[name, n]] } }.
 * levels: for spells per day, caster: for caster level, full: for everything else the class gives.
 */
export function prestigeRaises(classes = [], choices = {}, feats = []) {
  const out = {};
  const add = (id, name, n, { full = 0, spells = n } = {}) => {
    const r = (out[id] ||= { levels: 0, caster: 0, full: 0, from: [] });
    r.levels += spells;
    r.caster += n;
    r.full += full;
    const same = r.from.find((f) => f[0] === name);
    if (same) same[1] += n; else r.from.push([name, n]);
  };
  // Prestigious Spellcaster makes up a level that raised nothing, once each time it's taken.
  let makeUp = feats.filter((f) => slug(f?.id ?? f) === 'prestigious-spellcaster').length;
  for (const cls of classes) {
    (PRESTIGE_CASTING[slug(cls.id)] || []).forEach((rule, i) => {
      const options = fitting(rule, classes);
      if (!options.length) return;
      const at = rule.at.filter((n) => n <= cls.levels);
      const picks = choices.classOptions?.[cls.id]?.[keyOf(i)] || [];
      const known = (id) => options.find((o) => o.id === id)?.id;
      let last = options.length === 1 && !rule.optional ? options[0].id : null;
      at.slice(0, rule.max || 99).forEach((_, j) => {
        // An empty pick goes where the one before it went.
        const id = known(picks[j]) || (rule.each ? null : last);
        last = id || last;
        if (id) add(id, cls.name, 1, { full: rule.full ? 1 : 0 });
      });
      if (!last || rule.optional) return;
      const gaps = cls.levels - at.length;
      const made = Math.min(gaps, makeUp);
      if (made > 0) {
        makeUp -= made;
        add(last, 'Prestigious Spellcaster', made);
      }
      if (rule.wholeLevel && gaps - made > 0) add(last, cls.name, gaps - made, { spells: 0 });
    });
  }
  return out;
}
