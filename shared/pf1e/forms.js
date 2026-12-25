// Shape changes: the forms of beast shape, elemental body and plant shape (which wild shape uses), and enlarge and
// reduce person. Each form sets the character's size and gives its bonuses, from the Core Rulebook's spell text.
// Picking the creature itself (a wolf, a dire bear) brings its natural attacks, speeds and senses, as far as the
// spell allows (formGrants).

export const SIZE_ORDER = ['Fine', 'Diminutive', 'Tiny', 'Small', 'Medium', 'Large', 'Huge', 'Gargantuan', 'Colossal'];
const b = (stat, type, value) => ({ stat, type, value });
const size = (stat, value) => b(stat, 'size', value);
const na = (value) => b('ac', 'natural', value);

// What each spell lets a form keep, if the creature has it: speeds up to these, these senses, these special attacks.
const LOOKS = ['low-light vision', 'scent'];
const BEAST = [
  { climb: 30, fly: 30, flyMan: 'average', swim: 30, darkvision: 60, senses: LOOKS, specials: [] },
  { climb: 60, fly: 60, flyMan: 'good', swim: 60, darkvision: 60, senses: LOOKS, specials: ['grab', 'pounce', 'trip'] },
  { burrow: 30, climb: 90, fly: 90, flyMan: 'good', swim: 90, darkvision: 60, blindsense: 30, senses: LOOKS,
    specials: ['constrict', 'ferocity', 'grab', 'jet', 'poison', 'pounce', 'rake', 'trample', 'trip', 'web'] },
];
const PLANT = [
  { darkvision: 60, senses: ['low-light vision'], specials: ['constrict', 'grab', 'poison'], plant: true },
  { darkvision: 60, senses: ['low-light vision'], specials: ['constrict', 'grab', 'poison'], plant: true, resist: true },
  { darkvision: 60, senses: ['low-light vision'], specials: ['constrict', 'grab', 'poison', 'trample', 'regeneration'], plant: true, resist: true, dr: true },
];
const ROMAN = ['I', 'II', 'III', 'IV'];

// [key, name, size, bonuses, the spell that first reaches it]
const ANIMALS = [
  ['small-animal', 'Small animal', 'Small', [size('dex', 2), na(1)], 0],
  ['medium-animal', 'Medium animal', 'Medium', [size('str', 2), na(2)], 0],
  ['tiny-animal', 'Tiny animal', 'Tiny', [size('dex', 4), size('str', -2), na(1)], 1],
  ['large-animal', 'Large animal', 'Large', [size('str', 4), size('dex', -2), na(4)], 1],
  ['diminutive-animal', 'Diminutive animal', 'Diminutive', [size('dex', 6), size('str', -4), na(1)], 2],
  ['huge-animal', 'Huge animal', 'Huge', [size('str', 6), size('dex', -4), na(6)], 2],
];
const ELEMENTS = {
  // Elemental body I to IV: Small, Medium, Large, Huge.
  air: [[size('dex', 2), na(2)], [size('dex', 4), na(3)], [size('str', 2), size('dex', 4), na(4)], [size('str', 4), size('dex', 6), na(4)]],
  earth: [[size('str', 2), na(4)], [size('str', 4), na(5)], [size('str', 6), size('dex', -2), size('con', 2), na(6)], [size('str', 8), size('dex', -2), size('con', 4), na(6)]],
  fire: [[size('dex', 2), na(2)], [size('dex', 4), na(3)], [size('dex', 4), size('con', 2), na(4)], [size('dex', 6), size('con', 4), na(4)]],
  water: [[size('con', 2), na(4)], [size('con', 4), na(5)], [size('str', 2), size('dex', -2), size('con', 6), na(6)], [size('str', 4), size('dex', -2), size('con', 8), na(6)]],
};
// What each elemental form gives, from elemental body I (IV raises air's fly and water's swim to 120 feet).
const ELEMENT_GIFTS = {
  air: { speeds: { fly: [60, 'perfect'] }, specials: ['whirlwind'] },
  earth: { speeds: { burrow: [20] }, specials: ['earth glide'] },
  fire: { resist: { fire: 20 }, vulnerable: ['cold'], specials: ['burn'] },
  water: { speeds: { swim: [60] }, specials: ['vortex', 'breathe water'] },
};
const PLANTS = [
  ['small-plant', 'Small plant', 'Small', [size('con', 2), na(2)], 0],
  ['medium-plant', 'Medium plant', 'Medium', [size('str', 2), b('con', 'enhancement', 2), na(2)], 0],
  ['large-plant', 'Large plant', 'Large', [size('str', 4), size('con', 2), na(4)], 1],
  ['huge-plant', 'Huge plant', 'Huge', [size('str', 8), size('dex', -2), size('con', 4), na(6)], 2],
];
const SIZES4 = ['Small', 'Medium', 'Large', 'Huge'];
const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// tier: the spell the shape change works as (0 for beast shape I), which sets what the form keeps.
const animal = (tier) => ([key, name, sz, bonuses]) => ({
  value: key, label: `${name} (beast shape ${ROMAN[tier]})`, size: sz, bonuses, meld: true,
  creature: { type: 'animal', size: sz }, allow: BEAST[tier],
});
const plant = (tier) => ([key, name, sz, bonuses]) => ({
  value: key, label: `${name} (plant shape ${ROMAN[tier]})`, size: sz, bonuses, meld: true,
  creature: { type: 'plant', size: sz }, allow: PLANT[tier],
});
const elemental = (el, i) => ({
  value: `${SIZES4[i].toLowerCase()}-${el}-elemental`, label: `${SIZES4[i]} ${el} elemental (elemental body ${ROMAN[i]})`,
  size: SIZES4[i], bonuses: ELEMENTS[el][i], meld: true, creatureName: `Elemental, ${capital(el)}, ${SIZES4[i]}`,
  element: el, tier: i,
});

/**
 * The forms a druid's wild shape reaches at this druid level: animals (beast shape I at 4th, II at 6th, III at 8th),
 * elementals (elemental body I at 6th to IV at 12th) and plants (plant shape I at 8th to III at 12th). Every form
 * keeps what the highest spell reached allows: a druid of 8th level as a wolf gets beast shape III's list.
 */
export function wildShapeForms(lv) {
  const beast = lv >= 8 ? 2 : lv >= 6 ? 1 : 0;
  const animals = ANIMALS.filter((a) => a[4] <= beast).map(animal(beast));
  const tier = lv >= 12 ? 4 : lv >= 10 ? 3 : lv >= 8 ? 2 : lv >= 6 ? 1 : 0;
  const elementals = Object.keys(ELEMENTS).flatMap((el) => Array.from({ length: tier }, (_, i) => elemental(el, i)));
  const plantTier = lv >= 12 ? 2 : lv >= 10 ? 1 : 0;
  const plants = lv >= 8 ? PLANTS.filter((p) => p[4] <= plantTier).map(plant(plantTier)) : [];
  return [...animals, ...elementals, ...plants];
}

/** A shifter's wild shape works as beast shape II: Tiny to Large animals. */
export const shifterForms = () => ANIMALS.filter((a) => a[4] <= 1).map(animal(1));

/** The character's size with shape changes on: a form sets it, and enlarge or reduce person moves it a step. */
export function bodySize(raceSize = 'Medium', effects = []) {
  const set = effects.map((e) => e.ability?.size).find(Boolean);
  const step = effects.reduce((n, e) => n + (Number(e.ability?.sizeStep) || 0), 0);
  const at = SIZE_ORDER.indexOf(set || raceSize);
  return SIZE_ORDER[Math.max(0, Math.min(SIZE_ORDER.length - 1, (at < 0 ? 4 : at) + step))];
}

// Natural attacks (Bestiary): these are secondary, the rest primary.
const SECONDARY = /^(hoof|tentacle|wing|pincer|tail slap|tail)$/;
const ONE = { claws: 'claw', hooves: 'hoof', wings: 'wing', slams: 'slam', gores: 'gore', bites: 'bite', stings: 'sting',
  tentacles: 'tentacle', pincers: 'pincer', 'tail slaps': 'tail slap', talons: 'talon', tails: 'tail', rakes: 'rake' };
const MAN = ['clumsy', 'poor', 'average', 'good', 'perfect'];
// Weapons a creature might hold, which a shape change doesn't give.
const WEAPONISH = /spear|sword|axe|bow|club|dagger|mace|javelin|rock|hammer|flail|lance|staff|sling|whip|net|trident|pick|scythe|halberd/i;

/** Splits "2 claws +7 (1d6+5 plus grab), bite +7 (1d6+5)" on the commas outside brackets. */
const parts = (text) => {
  const out = [];
  let depth = 0;
  let cur = '';
  for (const ch of String(text || '')) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) { out.push(cur.trim()); cur = ''; } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
};

/** A creature's natural attacks from its Melee line: [{ name, count, damage, crit, plus, secondary }]. */
export function naturalAttacksOf(melee) {
  // "2 claws +1 (1d4) or longspear +1 (1d6)": the first way of attacking.
  const first = String(melee || '').split(/\s+or\s+(?![^(]*\))/)[0];
  return parts(first).flatMap((p) => {
    const m = /^(?:(\d+)\s+)?([a-z][a-z' -]*?)\s+[+−–-]\d+(?:\/[+−–-]\d+)*\s*(?:touch\s*)?\(([^)]*)\)/i.exec(p);
    if (!m || WEAPONISH.test(m[2])) return [];
    const said = m[2].toLowerCase().trim();
    const name = ONE[said] || said;
    const dice = /\d+d\d+/.exec(m[3]);
    const plus = [...m[3].matchAll(/\bplus ([a-z][a-z ]*?)(?=,| and |$)/gi)].map((x) => x[1].trim().toLowerCase());
    return [{ name, count: Number(m[1]) || 1, damage: dice ? dice[0] : '1', plus, secondary: SECONDARY.test(name) }];
  });
}

/** "50 ft., climb 30 ft., fly 40 ft. (good)" -> { land, climb, fly: [40, 'good'], ... }. */
function speedsOf(text) {
  const s = String(text || '');
  const out = {};
  const land = /^\s*(\d+)\s*ft/.exec(s);
  if (land) out.land = Number(land[1]);
  for (const m of s.matchAll(/\b(climb|fly|swim|burrow)\s+(\d+)\s*ft\.?(?:\s*\((\w+)\))?/gi)) out[m[1].toLowerCase()] = [Number(m[2]), m[3]?.toLowerCase()];
  return out;
}

/**
 * What a form brings when the creature is picked: its natural attacks, base speed and other speeds, senses and special
 * attacks, as far as the spell allows (Core Rulebook, Polymorph: a lesser ability than the spell's is kept as it is).
 * data: the creature's rules data ({ size, type, stats: { melee, speed, senses, special_attacks, reach, ... } }).
 * Returns { creature, attacks, land, speeds: ['fly 30 ft. (average)'], senses, specials, bonuses (DR and resistances),
 * immune, vulnerable, notes }.
 */
export function formGrants(name, data = {}, option = {}) {
  const st = data.stats || {};
  const speeds = speedsOf(st.speed);
  const out = { creature: name, size: option.size, attacks: naturalAttacksOf(st.melee), speeds: [], senses: [], specials: [], bonuses: [], immune: [], vulnerable: [], notes: [] };
  const resist = (e, n) => out.bonuses.push(b(`resist:${e}`, 'untyped', n));
  const senses = String(st.senses || '').split(';')[0].toLowerCase();
  const allSpecials = `${st.melee || ''} ${st.special_attacks || ''} ${st.defensive_abilities || ''} ${st.special_qualities || ''}`.toLowerCase();
  if (option.element) {
    const gift = ELEMENT_GIFTS[option.element];
    const big = option.tier === 3;
    out.land = speeds.land ?? null;
    for (const [k, [ft, man]] of Object.entries(gift.speeds || {})) {
      const far = big && (k === 'fly' || k === 'swim') ? 120 : ft;
      out.speeds.push(`${k} ${far} ft.${man ? ` (${man})` : ''}`);
    }
    out.senses.push('darkvision 60 ft.');
    out.specials.push(...gift.specials);
    for (const [e, n] of Object.entries(gift.resist || {})) resist(e, n);
    out.vulnerable.push(...(gift.vulnerable || []));
    // Elemental body III and IV: immune to bleed, critical hits and sneak attacks; IV adds DR 5/—.
    if (option.tier >= 2) out.immune.push('bleed', 'critical hits', 'sneak attacks');
    if (option.tier === 3) out.bonuses.push(b('dr', '—', 5));
  } else {
    const allow = option.allow || {};
    // A plant that can't move leaves you with a speed of 5 feet and no other movement.
    out.land = allow.plant && !speeds.land && !speeds.fly && !speeds.swim ? 5 : speeds.land ?? null;
    for (const k of ['climb', 'fly', 'swim', 'burrow']) {
      if (!speeds[k] || !allow[k]) continue;
      const ft = Math.min(speeds[k][0], allow[k]);
      if (k !== 'fly') { out.speeds.push(`${k} ${ft} ft.`); continue; }
      const own = MAN.indexOf(speeds.fly[1] || 'average');
      const man = MAN[Math.min(own < 0 ? 2 : own, MAN.indexOf(allow.flyMan || 'average'))];
      out.speeds.push(`fly ${ft} ft. (${man})`);
    }
    const dv = /darkvision (\d+)/.exec(senses);
    if (dv && allow.darkvision) out.senses.push(`darkvision ${Math.min(Number(dv[1]), allow.darkvision)} ft.`);
    const bs = /blindsense (\d+)/.exec(senses);
    if (bs && allow.blindsense) out.senses.push(`blindsense ${Math.min(Number(bs[1]), allow.blindsense)} ft.`);
    for (const sense of allow.senses || []) if (senses.includes(sense)) out.senses.push(sense);
    for (const sp of allow.specials || []) if (new RegExp(`\\b${sp}\\b`).test(allSpecials)) out.specials.push(sp);
    // Plant shape II and III: an element the plant is immune or resistant to gives resistance 20; its vulnerability comes too.
    if (allow.resist) {
      const elements = `${st.immune || ''} ${st.resist || ''}`.toLowerCase();
      for (const e of ['acid', 'cold', 'electricity', 'fire', 'sonic']) if (elements.includes(e)) resist(e, 20);
    }
    if (allow.plant) for (const m of String(st.weaknesses || '').toLowerCase().matchAll(/vulnerab\w* to (acid|cold|electricity|fire|sonic)/g)) out.vulnerable.push(m[1]);
    const dr = allow.dr && /(\d+)\/([\w—-]+)/.exec(st.dr || '');
    if (dr) out.bonuses.push(b('dr', dr[2].replace('-', '—'), Number(dr[1])));
    // Rake: extra claw attacks when grappling or pouncing.
    const rake = /rake \((\d+) (?:claws?|talons?) [+−–-]\d+, (\d+d\d+)/i.exec(st.special_attacks || '');
    if (rake && out.specials.includes('rake')) out.attacks.push({ name: 'rake', count: Number(rake[1]), damage: rake[2], plus: [], secondary: false, note: 'when grappling or pouncing' });
  }
  // The form's own riders, like "plus trip", stay only if the spell allows them (burn for a fire elemental).
  for (const a of out.attacks) a.plus = a.plus.filter((p) => out.specials.includes(p));
  if (st.reach) out.notes.push(`reach ${st.reach}`);
  return out;
}
