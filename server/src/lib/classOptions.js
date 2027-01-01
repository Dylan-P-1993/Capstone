// The choices a class makes as it levels: a bloodline, an order, a mystery, two domains, rage powers, rogue talents, hexes.
// Each class's options are read from the rules library: headings in its rules page, or entries filed under one path.
// What each option does is read from its text the same way as archetype features (see featureEffects.js).
import { levelOf, plain } from './archetypes.js';
import { featureNameKey } from './classFeatureText.js';
import { readFeature } from '../../../shared/pf1e/featureEffects.js';

const CLERIC = 'pf1e:crb:classes/cleric';
const UM = 'pf1e:um:rules/spellcasting-class-options';
const UC = 'pf1e:uc:rules/class-archetypes';
const APG = 'pf1e:apg:rules/core-classes';
// Options from Paizo's other books, added from data/pf1e-class-options.ndjson.gz (see seedRules.js).
const extra = (list, minLevel) => ({ under: `pf1e:extra:class-options/${list}`, ...(minLevel && { minLevel }) });
const every = (from, step, to = 20) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);

// Mercies and cruelties come in tiers: a condition can be picked once the paladin reaches its level.
const CONDITION_LEVELS = {
  fatigued: 3, shaken: 3, sickened: 3, dazed: 6, diseased: 6, staggered: 6,
  cursed: 9, exhausted: 9, frightened: 9, nauseated: 9, poisoned: 9, blinded: 12, deafened: 12, paralyzed: 12, stunned: 12,
};

// Ranger choices the library keeps only in tables.
const ENEMIES = ['Aberration', 'Animal', 'Construct', 'Dragon', 'Fey', 'Humanoid (aquatic)', 'Humanoid (dwarf)', 'Humanoid (elf)',
  'Humanoid (giant)', 'Humanoid (goblinoid)', 'Humanoid (gnoll)', 'Humanoid (gnome)', 'Humanoid (halfling)', 'Humanoid (human)',
  'Humanoid (orc)', 'Humanoid (reptilian)', 'Humanoid (other subtype)', 'Magical beast', 'Monstrous humanoid', 'Ooze',
  'Outsider (air)', 'Outsider (chaotic)', 'Outsider (earth)', 'Outsider (evil)', 'Outsider (fire)', 'Outsider (good)',
  'Outsider (lawful)', 'Outsider (native)', 'Outsider (water)', 'Plant', 'Undead', 'Vermin'];
const TERRAINS = ['Cold (ice, glaciers, snow, and tundra)', 'Desert (sand and wastelands)', 'Forest (coniferous and deciduous)',
  'Jungle', 'Mountain (including hills)', 'Plains', 'Planes (pick one, other than the Material Plane)', 'Swamp', 'Underground (caves and dungeons)',
  'Urban (buildings, streets, and sewers)', 'Water (above and below the surface)'];
const made = (names, text) => names.map((name) => ({ name, text: text(name) }));

// A wizard's arcane bond, from the Core Rulebook: a bonded object (a spell a day from it) or a familiar.
const ARCANE_BONDS = [
  { name: 'Bonded object', text: 'The wizard bonds with an amulet, ring, staff, wand or weapon. Once per day, the bonded object can be used to cast any one spell that the wizard has in his spellbook and is capable of casting, even if the spell is not prepared. Without the object worn or in hand, the wizard must make a concentration check (DC 20 + the spell\'s level) to cast a spell.' },
  { name: 'Familiar', text: 'The wizard gains a familiar, a magical animal that grants him a special ability and becomes stronger as he gains levels.' },
];

// The domains a druid can take with nature bond.
const DRUID_DOMAINS = ['Air Domain', 'Animal Domain', 'Earth Domain', 'Fire Domain', 'Plant Domain', 'Water Domain', 'Weather Domain'];

// Sources: page (headings in the class's own page, or another class's), under (entries filed one level under a path),
// bundle (a set of entries that together make one option), made (written here). Each group is one kind of choice;
// slots are the class levels a pick comes at (a table name is read from the class table).
const RAGE_POWERS = [{ page: ['Rage Powers'], of: 'pf1e:crb:classes/barbarian' }, { under: `${APG}/barbarian/rage-powers` },
  { under: `${UC}/barbarian/rage-powers` }, { under: 'pf1e:acg:abilities/rage-power' }, extra('rage-powers')];
const ROGUE_TALENTS = [{ page: ['Rogue Talents'], of: 'pf1e:crb:classes/rogue' }, { under: `${APG}/rogue/rogue-talents` },
  { under: `${UC}/rogue/rogue-talents` }, extra('rogue-talents')];
const ADVANCED_TALENTS = [{ page: ['Advanced Talents'], of: 'pf1e:crb:classes/rogue' }, { under: `${APG}/rogue/advanced-rogue-talents` },
  { under: `${UC}/rogue/advanced-rogue-talents` }, extra('rogue-talents-level-10')].map((s) => ({ ...s, minLevel: 10 }));
const CLERIC_DOMAINS = [{ page: ['Domains'], of: CLERIC }, { under: `${APG}/cleric/subdomains` }, extra('cleric-domains')];
const CAVALIER_ORDERS = [{ page: ['Cavalier Orders'], of: 'pf1e:apg:classes/cavalier' }, { under: `${UC}/cavalier/cavalier-orders` },
  { bundle: 'pf1e:acg:abilities/order-of-the-beast', name: 'Order of the Beast' },
  { bundle: 'pf1e:oa:abilities/order-of-the-eastern-star', name: 'Order of the Eastern Star' },
  { bundle: 'pf1e:oa:abilities/order-of-the-shroud', name: 'Order of the Shroud' },
  { bundle: 'pf1e:uw:abilities/order-of-the-green', name: 'Order of the Green' }, extra('cavalier-orders')];

// Rage powers work while raging and aspects while assumed, so their bonuses are shown, not added to the sheet.
export const OPTION_GROUPS = {
  alchemist: [{ key: 'discovery', label: 'Discoveries', slots: /^discovery/i, from: [{ page: ['Discovery'] },
    { under: `${UM}/alchemist/discoveries` }, { under: `${UC}/alchemist/discoveries` }, extra('alchemist-discoveries'), extra('alchemist-discoveries-level-20', 20)] }],
  barbarian: [{ key: 'ragePower', label: 'Rage powers', slots: /^rage power/i, situational: true, from: RAGE_POWERS }],
  'barbarian-unchained': [{ key: 'ragePower', label: 'Rage powers', slots: /^rage power/i, situational: true, from: [{ under: 'pf1e:pu:abilities/unchained-rage-power' }, extra('unchained-rage-powers'), ...RAGE_POWERS] }],
  skald: [{ key: 'ragePower', label: 'Rage powers', slots: every(3, 3, 18), situational: true, from: RAGE_POWERS }],
  cavalier: [{ key: 'order', label: 'Order', path: true, slots: [1], feature: 'order', from: CAVALIER_ORDERS }],
  samurai: [{ key: 'order', label: 'Order', path: true, slots: [1], feature: 'order', from: [{ page: ['Samurai Orders'] }, ...CAVALIER_ORDERS] }],
  cleric: [{ key: 'domain', label: 'Domains', path: true, slots: [1, 1], feature: 'domains', from: CLERIC_DOMAINS }],
  druid: [{ key: 'natureBond', label: 'Nature bond', path: true, slots: [1], feature: 'nature bond', from: [
    { made: [{ name: 'Animal companion', text: 'You gain an animal companion: a loyal animal that fights beside you and grows stronger as your druid level rises. Your druid level is your effective level for the companion.' }] },
    { page: ['Domains'], of: CLERIC, only: DRUID_DOMAINS }, { under: `${UM}/druid/animal-and-terrain-domains` }, extra('druid-domains')] }],
  inquisitor: [{ key: 'domain', label: 'Domain or inquisition', path: true, slots: [1], feature: 'domain', from: [
    ...CLERIC_DOMAINS, { under: `${UM}/inquisitor/inquisitions` }, { under: `${UC}/inquisitor/inquisitions` }, extra('inquisitions')] }],
  magus: [{ key: 'arcana', label: 'Magus arcana', slots: /^magus arcana/i, from: [{ page: ['Magus Arcana'] }, { under: `${UC}/magus/magus-arcana` }, extra('magus-arcana')] }],
  ninja: [{ key: 'trick', label: 'Ninja tricks', slots: /^ninja trick/i, from: [{ page: ['Ninja Tricks'] }, { page: ['Master Tricks'], minLevel: 10 }, extra('ninja-tricks'), extra('ninja-tricks-level-10', 10)] }],
  oracle: [
    { key: 'mystery', label: 'Mystery', path: true, slots: [1], feature: 'mystery', from: [{ page: ['Mysteries'] }, { under: `${UM}/oracle/mysteries` }, extra('oracle-mysteries')],
      sub: { key: 'revelation', label: 'Revelations', match: /^revelations$/i, slots: /^revelation/i } },
    { key: 'curse', label: 'Curse', path: true, slots: [1], feature: "oracle's curse", from: [{ page: ["Oracle's Curse"] }, { under: `${UM}/oracle/curses` }, extra('oracle-curses')] },
  ],
  paladin: [{ key: 'mercy', label: 'Mercies', slots: /^mercy/i, levels: CONDITION_LEVELS, from: [{ page: ['Mercy'] },
    extra('paladin-mercies'), extra('paladin-mercies-level-6', 6), extra('paladin-mercies-level-9', 9), extra('paladin-mercies-level-12', 12)] }],
  antipaladin: [{ key: 'cruelty', label: 'Cruelties', slots: every(3, 3, 18), levels: CONDITION_LEVELS,
    from: [{ under: `${APG}/paladin/antipaladin/class-features/cruelty` }] }],
  ranger: [
    { key: 'favoredEnemy', label: 'Favored enemies', slots: [1, 5, 10, 15, 20], from: [{ made: made(ENEMIES, (n) => `You gain a +2 bonus on Bluff, Knowledge, Perception, Sense Motive, and Survival checks against ${n.toLowerCase()} creatures, and a +2 bonus on weapon attack and damage rolls against them. Each time you gain a new favored enemy, the bonus against one of your favored enemies (your choice) goes up by 2.`) }] },
    { key: 'combatStyle', label: 'Combat style', slots: [2], from: [{ page: ['Combat Style Feat'] }, { under: `${APG}/ranger/new-combat-styles` }, extra('ranger-combat-styles')] },
    { key: 'favoredTerrain', label: 'Favored terrains', slots: [3, 8, 13, 18], from: [{ made: made(TERRAINS, () => 'While in this terrain you gain a +2 bonus on initiative checks and on Knowledge (geography), Perception, Stealth, and Survival checks, and you leave no trail. Each time you gain a new favored terrain, the bonus in one of your favored terrains (your choice) goes up by 2.') }] },
  ],
  rogue: [{ key: 'talent', label: 'Rogue talents', slots: /^rogue talent/i, from: [...ROGUE_TALENTS, ...ADVANCED_TALENTS] }],
  'rogue-unchained': [{ key: 'talent', label: 'Rogue talents', slots: /^rogue talent/i,
    from: [{ under: 'pf1e:pu:abilities/unchained-rogue-talent' }, extra('unchained-rogue-talents'), extra('unchained-rogue-talents-level-10', 10), ...ROGUE_TALENTS, ...ADVANCED_TALENTS] }],
  shadowdancer: [{ key: 'talent', label: 'Rogue talents', slots: /^rogue talent/i, from: ROGUE_TALENTS }],
  sorcerer: [{ key: 'bloodline', label: 'Bloodline', path: true, slots: [1], feature: 'bloodline', from: [{ page: ['Sorcerer Bloodlines'] },
    { under: `${APG}/sorcerer/bloodlines` }, { under: 'pf1e:mc:rules/ghouls/new-rules/ghoul-sorcerer-bloodline' }, extra('sorcerer-bloodlines')] }],
  // Not in the rules library, so added from data/pf1e-class-options.ndjson.gz. Bloodline powers work while bloodraging
  // and blessings when called on, so they're shown, not added.
  bloodrager: [{ key: 'bloodline', label: 'Bloodline', path: true, slots: [1], feature: 'bloodline', situational: true, ladder: [1, 4, 8, 12, 16, 20],
    from: [{ under: 'pf1e:extra:class-options/bloodrager-bloodlines' }] }],
  warpriest: [{ key: 'blessing', label: 'Blessings', path: true, slots: [1, 1], feature: 'blessings', situational: true,
    from: [{ under: 'pf1e:extra:class-options/warpriest-blessings' }] }],
  'stalwart-defender': [{ key: 'power', label: 'Defensive powers', slots: /^defensive power/i, from: [{ page: ['Defensive Powers'] }] }],
  witch: [
    { key: 'patron', label: 'Patron', path: true, slots: [1], feature: 'patron', from: [{ page: ['Patron Spells'] }, { under: `${UM}/witch/witch-patron-themes` }, extra('witch-patrons'), extra('witch-unique-patrons')] },
    { key: 'hex', label: 'Hexes', slots: /^hex/i, from: [{ page: ['Hex'] }, { under: `${UM}/witch/hexes` },
      { page: ['Major Hex'], minLevel: 10 }, { under: `${UM}/witch/major-hexes`, minLevel: 10 },
      { page: ['Grand Hex'], minLevel: 18 }, { under: `${UM}/witch/grand-hexes`, minLevel: 18 },
      extra('witch-hexes'), extra('witch-hexes-level-10', 10), extra('witch-hexes-level-18', 18)] },
  ],
  wizard: [{ key: 'school', label: 'Arcane school', path: true, slots: [1], feature: 'arcane school', from: [{ page: ['Arcane Schools'] },
    { under: `${APG}/wizard/elemental-arcane-schools` }, { under: `${APG}/wizard/focused-arcane-schools` }, extra('wizard-schools')] },
  { key: 'bond', label: 'Arcane bond', path: true, slots: [1], feature: 'arcane bond', from: [{ made: ARCANE_BONDS }] }],
  arcanist: [{ key: 'exploit', label: 'Arcanist exploits', slots: every(1, 2), from: [{ under: 'pf1e:acg:class-features/arcanist-exploit' }, extra('arcanist-exploits'), extra('arcanist-exploits-level-11', 11)] }],
  investigator: [{ key: 'talent', label: 'Investigator talents', slots: every(3, 2), from: [{ under: 'pf1e:acg:class-features/investigator', talents: true }, extra('investigator-talents')] }],
  slayer: [{ key: 'talent', label: 'Slayer talents', slots: every(2, 2), from: [{ under: 'pf1e:acg:class-features/slayer-talent' },
    { under: 'pf1e:acg:class-features/slayer', talents: true }, extra('slayer-talents')] }],
  shaman: [
    // A spirit's own hexes are listed with it, and only its shaman can take them. Its abilities come at 1st, 8th and 16th level.
    { key: 'spirit', label: 'Spirit', path: true, slots: [1], feature: 'spirit', hexList: /^hexes$/i, magic: true, parts: { spirit: 1, greater: 8, true: 16, manifestation: 20 },
      from: [{ under: 'pf1e:acg:class-features/shaman-spirit' }, { under: 'pf1e:uw:class-features/shaman-spirit' }, extra('shaman-spirits')] },
    // Picked again each day: a second spirit's abilities at 4th, 12th and 20th level, but not its hexes.
    { key: 'wanderingSpirit', label: 'Wandering spirit', path: true, slots: [4], feature: 'wandering spirit', copyOf: 'spirit', parts: { spirit: 4, greater: 12, true: 20 } },
    // Hexes at 2nd, 4th, 8th, 10th, 12th, 16th, 18th and 20th level.
    { key: 'hex', label: 'Hexes', slots: [2, 4, 8, 10, 12, 16, 18, 20], limit: { groups: ['spirit'], field: 'hexes' },
      from: [{ under: 'pf1e:acg:class-features/shaman-hex' }, { under: 'pf1e:acg:class-features/shaman-spirit-hex' }, { under: 'pf1e:uw:class-features/shaman-spirit-hex' }, extra('shaman-hexes')] },
    // Also picked each day: a hex of either spirit, two from 14th level.
    { key: 'wanderingHex', label: 'Wandering hexes', slots: [6, 14], feature: 'wandering hex', copyOf: 'hex', limit: { groups: ['spirit', 'wanderingSpirit'], field: 'hexes', only: true } },
    // Unsworn shaman: a shaman or witch hex (not a major or grand one) from a minor spirit each day, or one of her wandering
    // spirit's hexes; one at 1st level, two at 4th and another every 4 levels after.
    { key: 'minorSpirit', label: 'Minor spirit hexes', slots: [1, 4, 8, 12, 16, 20], feature: 'minor spirit', archetype: 'unsworn-shaman',
      limit: { groups: ['spirit', 'wanderingSpirit'], field: 'hexes' },
      from: [{ under: 'pf1e:acg:class-features/shaman-hex' }, { under: 'pf1e:acg:class-features/shaman-spirit-hex' }, { under: 'pf1e:uw:class-features/shaman-spirit-hex' }, extra('shaman-hexes'),
        { page: ['Hex'], of: 'pf1e:apg:classes/witch' }, { under: `${UM}/witch/hexes` }, extra('witch-hexes')] },
  ],
  kineticist: [
    { key: 'element', label: 'Element', path: true, slots: [1], feature: 'elemental focus', from: [{ under: 'pf1e:oa:class-features/kineticist-primary-element' }, extra('kineticist-elements')] },
    { key: 'infusion', label: 'Infusions', slots: [1, 3, 5, 9, 11, 13, 17, 19], from: [{ under: 'pf1e:oa:abilities/wild-talent', type: /infusion/i }, { ...extra('wild-talents'), type: /infusion/i }] },
    { key: 'utility', label: 'Utility wild talents', slots: every(2, 2), from: [{ under: 'pf1e:oa:abilities/wild-talent', type: /utility/i }, { ...extra('wild-talents'), type: /utility/i }] },
  ],
  mesmerist: [{ key: 'trick', label: 'Mesmerist tricks', slots: [1, ...every(2, 2)], from: [{ under: 'pf1e:oa:class-features/mesmerist-trick' },
    { under: 'pf1e:oa:abilities/masterful-trick', minLevel: 12 }, extra('mesmerist-tricks')] }],
  occultist: [
    { key: 'implement', label: 'Implement schools', slots: [1, 1, 2, 6, 10, 14, 18], from: [{ under: 'pf1e:oa:abilities/base-focus-power', school: true }, extra('occultist-implements')] },
    { key: 'focusPower', label: 'Focus powers', slots: every(1, 2), from: [{ under: 'pf1e:oa:abilities/implement-school-focus-power' }] },
  ],
  psychic: [
    { key: 'discipline', label: 'Psychic discipline', path: true, slots: [1], feature: 'psychic discipline', from: [{ under: 'pf1e:oa:class-features/psychic-discipline' }, extra('psychic-disciplines')] },
    { key: 'amplification', label: 'Phrenic amplifications', slots: [1, ...every(3, 4)], from: [{ under: 'pf1e:oa:abilities/phrenic-amplification' },
      { under: 'pf1e:oa:abilities/major-amplification', minLevel: 11 }, extra('phrenic-amplifications')] },
  ],
  spiritualist: [{ key: 'focus', label: 'Emotional focus', path: true, slots: [1], feature: 'phantom', from: [{ under: 'pf1e:oa:abilities/emotional-focus', parts: 'pf1e:oa:abilities/emotional-focus-' }, extra('phantom-emotional-focus')] }],
  vigilante: [
    { key: 'specialization', label: 'Specialization', path: true, slots: [1], feature: 'vigilante specialization', from: [{ under: 'pf1e:ui:class-features/vigilante-specialization' }] },
    { key: 'social', label: 'Social talents', slots: every(1, 2), from: [{ under: 'pf1e:ui:abilities/social-talent' }, extra('vigilante-social-talents')] },
    { key: 'talent', label: 'Vigilante talents', slots: every(2, 2), from: [{ under: 'pf1e:ui:class-features/vigilante-talent' }, extra('vigilante-talents')] },
  ],
  shifter: [{ key: 'aspect', label: 'Aspects', slots: [1, 5, 10, 15, 20], situational: true, from: [{ page: ['Aspects'] }] }],
  'monk-unchained': [
    { key: 'kiPower', label: 'Ki powers', slots: /^ki power/i, from: [{ under: 'pf1e:pu:abilities/unchained-ki-power' }, extra('unchained-ki-powers')] },
    { key: 'styleStrike', label: 'Style strikes', slots: /^style strike/i, from: [{ under: 'pf1e:pu:abilities/unchained-style-strike' }, extra('unchained-style-strikes')] },
  ],
};

// Sections of an option that aren't abilities to show, like an order's edicts or a mystery's deities.
const SKIP = /^(edicts|deities|associated domains?(?:\(s\))?|subdomains?|associated deities|table: .*)$/i;
// Headings that only introduce the abilities under them.
const INTRO = /^(bloodline powers|order abilities|revelations|replacement power|powers|abilities|.* abilities|(?:greater |true )?spirit ability)$/i;
const MOST = 1500;
const cleanName = (n) => plain(n).replace(/^[•·]\s*/, '').replace(/\*+$/, '').replace(/\s*\((Ex|Su|Sp)[^)]*\)\s*$/i, '').replace(/:$/, '').trim();
const slug = (n) => String(n).toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Names from Paizo's world in the options' text, with plain words in their place.
const SETTING = [[/\bin Garund and Vudra\b/g, 'in many lands']];

/** Paragraphs as plain text, cut short once the text is long enough. Book codes ("Source PPC:HoG") are left out. */
function shortText(html) {
  const out = [];
  let size = 0;
  const paragraphs = String(html).split(/<\/p>|<br\s*\/?>|<\/li>/i).map(plain).filter((p) => p && !/^Source\b/.test(p));
  for (const p of paragraphs.map((t) => SETTING.reduce((x, [re, to]) => x.replace(re, to), t))) {
    if (size && size + p.length > MOST) return `${out.join(' ')} …`;
    out.push(p);
    size += p.length;
  }
  return out.join(' ');
}

/**
 * Rules HTML as a tree of its headings: { name, html, children }. A link to another entry ("see-entry") becomes a child
 * with that entry's own tree, so options split across entries read the same as ones written in one page.
 */
export function htmlTree(html, entry, seen = new Set()) {
  const root = { name: '', level: 0, html: '', children: [] };
  const stack = [root];
  const body = String(html || '').replace(/<table[\s\S]*?<\/table>/g, ' ');
  const re = /<h([1-6])[^>]*>([\s\S]*?)<\/h\1>|<p class="see-entry">\s*<a data-entry-id="([^"]+)"[^>]*>([\s\S]*?)<\/a>\s*<\/p>/g;
  let last = 0;
  let m;
  while ((m = re.exec(body))) {
    stack.at(-1).html += body.slice(last, m.index);
    last = re.lastIndex;
    if (m[1]) {
      const level = Number(m[1]);
      while (stack.length > 1 && stack.at(-1).level >= level) stack.pop();
      const node = { name: cleanName(m[2]), level, html: '', children: [] };
      stack.at(-1).children.push(node);
      stack.push(node);
    } else {
      const e = entry(m[3]);
      if (!e || seen.has(m[3])) continue;
      const sub = htmlTree(e.body_html, entry, new Set([...seen, m[3]]));
      stack.at(-1).children.push({ name: cleanName(m[4]) || cleanName(e.name), id: m[3], html: sub.html, children: sub.children });
    }
  }
  stack.at(-1).html += body.slice(last);
  return root;
}

/** The first node with this name, searching the whole tree. */
function findNode(node, name) {
  const want = name.toLowerCase();
  for (const c of node.children) {
    if (c.name.toLowerCase() === want) return c;
    const deeper = findNode(c, name);
    if (deeper) return deeper;
  }
  return null;
}

/** A node's text with its children's, as one piece. */
const allText = (node) => shortText([node.html, ...node.children.map((c) => `<p>${c.name}.</p>${c.html}${c.children.map((d) => `<p>${d.name}.</p>${d.html}`).join('')}`)].join(''));

/** The lowest class level an option can be picked at, from text like "You must be at least 8th level to select this". */
function minLevelOf(text, name, levels) {
  if (levels) return levels[name.toLowerCase()] || null;
  if (/\bthis is a masterful trick\b/i.test(text)) return 12;
  const m = /\bmust be (?:at least )?(\d+)(?:st|nd|rd|th)[ -]level\b/i.exec(text)
    || /\bprerequisites?(?:\(s\))?\s*:?[^.]{0,60}?\b(\d+)(?:st|nd|rd|th) level\b/i.exec(text)
    || /^Element\(s\) [^;]+; Type [^;]+; Level (\d+)/.exec(text);
  if (!m) return null;
  // A wild talent's level is half the kineticist level it needs (level 1 talents come at 1st).
  if (/^Element/.test(text)) return Number(m[1]) > 1 ? Number(m[1]) * 2 : null;
  return Number(m[1]);
}

/** A feature of an option, with what its text says worked out. Class skill sections that only list skills say so. */
function feature(name, text, level = null, fallback = null) {
  const said = /^class skills?$|^skills$/i.test(name) && !/class skill/i.test(text) ? `You add ${text.replace(/\.$/, '')} to your list of class skills.` : text;
  return { name, level: level || levelOf(text) || fallback || (/final revelation/i.test(name) ? 20 : 1), fx: readFeature(said, name) };
}

/** An option that's one ability (a rage power, a hex): its whole text is the feature. */
function talentOption(node, id, group, source) {
  const text = allText(node);
  if (!text) return null;
  const name = cleanName(node.name);
  // A talent works from the level it's picked at, so its text is read from 1st level on.
  return { id, name, summary: text.slice(0, 280), minLevel: source.minLevel || minLevelOf(text, name, group.levels), features: [feature(name, text, 1)] };
}

/** A shaman spirit's magic, from "Spirit Magic Spells enlarge person (1st), fog cloud (2nd)...": [{ level, name, note? }]. */
export function spiritMagicIn(html) {
  const list = /Spirit Magic Spells\s*:?\s*(.*?\(9th\))/i.exec(plain(html))?.[1] || '';
  return [...list.matchAll(/([^,()]+?)\s*(?:\(([^)]*?)\)\s*)?\((?:([^()]*?),\s*)?(\d)(?:st|nd|rd|th)\)/g)].map((m) => {
    const note = m[2] || m[3];
    // Names carry a book's initials when they aren't from the Core Rulebook: "tar pool UC".
    return { level: Number(m[4]), name: m[1].replace(/\s+(?:UC|UM|APG|ACG)$/, '').trim(), ...(note && { note }) };
  });
}

/** An option with its own abilities at set levels (a bloodline, an order): each section is a feature, picked lists are sub-choices. */
function pathOption(node, id, group) {
  const features = [];
  const sub = {};
  let replaces = null;
  // Powers whose text doesn't say their level come at the usual ones, in order (a bloodrager's at 1st, 4th, 8th...).
  let hexes = null;
  let hexOptions = null;
  // part: which of a shaman spirit's abilities a heading holds, so it comes at its own level.
  const partOf = (name) => (/^spirit ability$/i.test(name) ? 'spirit' : /^greater spirit ability$/i.test(name) ? 'greater'
    : /^true spirit ability$/i.test(name) ? 'true' : /^manifestation$/i.test(name) ? 'manifestation' : null);
  const walk = (children, ladder = null, part = null) => {
    for (const c of children) {
      if (SKIP.test(c.name)) continue;
      // The hexes a spirit offers are a list to pick from, not abilities the spirit gives.
      if (group.hexList?.test(c.name)) {
        hexes = c.children.map((d) => cleanName(d.name));
        // Kept as options too, for spirits whose hexes have no entries of their own.
        hexOptions = c.children.map((d) => talentOption(d, `${id}#${slug(cleanName(d.name))}`, { label: 'Hexes' }, {})).filter(Boolean);
        continue;
      }
      const here = group.parts ? partOf(c.name) || part : null;
      const at = here ? group.parts[here] : null;
      // A subdomain swaps one power of its domain: "replaces the holy lance power of the Good domain".
      const swap = /replaces the (.+?) (?:granted )?(?:power|ability) of the (.+?) domain/i.exec(plain(c.html));
      if (/^replacement power$/i.test(c.name) && swap) replaces = { power: swap[1], domain: swap[2] };
      if (group.sub && group.sub.match.test(c.name)) {
        sub[group.sub.key] = c.children.map((d) => talentOption(d, d.id || `${id}#${slug(d.name)}`, group.sub, {})).filter(Boolean);
        continue;
      }
      if (c.children.length) {
        // A heading's own text comes first, unless it only introduces what's under it.
        const own = shortText(c.html);
        if (own && !INTRO.test(c.name)) features.push({ ...feature(cleanName(c.name), own, at), ...(here && { part: here }) });
        walk(c.children, group.ladder && /powers/i.test(c.name) ? group.ladder : null, here);
      } else if (!INTRO.test(c.name)) {
        const text = shortText(c.html);
        if (text) features.push({ ...feature(cleanName(c.name), text, at, ladder?.[children.indexOf(c)]), ...(here && { part: here }) });
      }
    }
  };
  walk(node.children);
  const summary = shortText(node.html).slice(0, 400);
  if (!features.length && summary) features.push(feature(cleanName(node.name), shortText(node.html)));
  return { id, name: cleanName(node.name), summary, features, ...(Object.keys(sub).length && { sub }), ...(replaces && { replaces }), ...(hexes && { hexes, hexOptions }) };
}

/** Every option one source gives. pages holds class pages by id; entries is every entry the sources need. */
function optionsFrom(source, group, cls, pages, entries) {
  const entry = (id) => entries.get(id) || pages.get(id);
  const make = (node, id) => (group.path ? pathOption(node, id, group) : talentOption(node, id, group, source));
  if (source.made) {
    return source.made.map((o) => ({ ...(group.path ? pathOption({ name: o.name, html: `<p>${o.text}</p>`, children: [] }, `${cls.id}#${slug(o.name)}`, group)
      : talentOption({ name: o.name, html: `<p>${o.text}</p>`, children: [] }, `${cls.id}#${slug(o.name)}`, group, source)) }));
  }
  if (source.page) {
    const page = pages.get(source.of || cls.id);
    if (!page) return [];
    const node = findNode(htmlTree(page.body_html, entry), source.page[0]);
    if (!node) return [];
    const only = source.only?.map((n) => n.toLowerCase());
    return node.children.filter((c) => (!only || only.includes(c.name.toLowerCase())) && !SKIP.test(c.name))
      .map((c) => make(c, c.id || `${page.id}#${slug(c.name)}`)).filter(Boolean);
  }
  if (source.bundle) {
    const parts = [...entries.values()].filter((e) => e.id.startsWith(`${source.bundle}/`));
    if (!parts.length) return [];
    const node = { name: source.name, html: '', children: parts.map((e) => ({ ...htmlTree(e.body_html, entry), name: cleanName(e.name), id: e.id })) };
    return [make(node, source.bundle)].filter(Boolean);
  }
  // Entries filed one level under a path: each is an option.
  const base = new Set((cls.features || []).map((f) => featureNameKey(f.name)));
  return [...entries.values()]
    .filter((e) => e.id.startsWith(`${source.under}/`) && !e.id.slice(source.under.length + 1).includes('/'))
    .filter((e) => !/^(weapon and armor|class skills?|skill ranks)/i.test(e.name))
    // Talents filed with the class's own features: only the ones that aren't class features.
    .filter((e) => !source.talents || (!base.has(featureNameKey(cleanName(e.name))) && /prerequisite|benefit|\*$|you gain|the (investigator|slayer)/i.test(`${e.name} ${plain(e.body_html).slice(0, 60)}`)))
    .filter((e) => !source.type || source.type.test(/Type ([^;]+);/.exec(plain(e.body_html))?.[1] || ''))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((e) => {
      const tree = htmlTree(e.body_html, entry);
      const parts = source.parts ? [...entries.values()].filter((p) => p.id.startsWith(`${source.parts}${e.id.split('/').pop()}/`)) : [];
      const node = { ...tree, name: e.name, id: e.id, children: [...tree.children, ...parts.map((p) => ({ ...htmlTree(p.body_html, entry), name: cleanName(p.name), id: p.id }))] };
      const o = make(node, e.id);
      if (o && group.magic) o.magic = spiritMagicIn(e.body_html);
      // An implement school is named for its school: "Mind Barrier (Abjuration)" -> "Abjuration".
      if (o && source.school) o.name = /[[(]([^\])]+)[\])]/.exec(e.name)?.[1] || o.name.split(/[-\s]/).pop();
      return o;
    })
    .filter(Boolean);
}

/** The class levels each pick comes at, from the class table or as written above: [{ level, feature }]. */
function slotsOf(group, cls) {
  const name = group.feature || group.label;
  if (Array.isArray(group.slots)) return group.slots.map((level) => ({ level, feature: name }));
  const table = (cls.data?.progression?.features || []).filter((f) => group.slots.test(f.name));
  return table.map((f) => ({ level: Number(f.level), feature: f.name })).sort((a, b) => a.level - b.level);
}

/** Each option once, by name: the first book's version wins, so the Core Rulebook's comes first. */
function unique(options) {
  const seen = new Set();
  return options.filter((o) => {
    const k = o.name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/ (domain|school|subdomain)$/, '').trim();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/** A subdomain is its domain with one power swapped, plus the subdomain's own spells. */
function withDomains(options) {
  return options.map((o) => {
    if (!o.replaces) return o;
    const parent = options.find((p) => [`${o.replaces.domain.toLowerCase()} domain`, o.replaces.domain.toLowerCase()].includes(p.name.toLowerCase()));
    if (!parent) return o;
    const swapped = featureNameKey(o.replaces.power);
    const own = o.features.filter((f) => !/spells/i.test(f.name));
    const features = parent.features.flatMap((f) => (featureNameKey(f.name) === swapped ? own : [f]))
      .concat(o.features.filter((f) => /spells/i.test(f.name)));
    const { replaces, ...rest } = o;
    return { ...rest, summary: `${parent.name}, with ${own.map((f) => f.name).join(' and ')} in place of ${o.replaces.power}. ${o.summary}`.slice(0, 400), features };
  });
}

/**
 * A class's choices: [{ key, label, path, slots: [{ level, feature }], options, sub? }]. cls is the class entry
 * { id, body_html, data, features? }; pages and entries are Maps of rules entries by id.
 */
export function classOptionGroups(cls, pages, entries) {
  const groups = OPTION_GROUPS[cls.id.split('/').pop()] || [];
  const made = {};
  return groups.map((g) => {
    // A choice made again each day (a shaman's wandering spirit) offers the same options, its abilities at its own levels.
    if (g.copyOf) {
      const from = (made[g.copyOf] || []).map(({ hexOptions: _hexOptions, ...o }) => o);
      const options = g.parts
        ? from.map((o) => ({ ...o, features: o.features.filter((x) => g.parts[x.part]).map((x) => ({ ...x, level: g.parts[x.part] })) }))
        : from;
      return { key: g.key, label: g.label, path: Boolean(g.path), slots: slotsOf(g, cls), options, ...(g.limit && { limit: g.limit }) };
    }
    // A limited group also offers the hexes its spirits list that have no entries of their own (the Wood or Mammoth spirit's).
    const listed = g.limit ? g.limit.groups.flatMap((k) => made[k] || []).flatMap((o) => o.hexOptions || []) : [];
    const read = withDomains(unique([...g.from.flatMap((s) => optionsFrom(s, g, cls, pages, entries)), ...listed]));
    const options = g.situational ? read.map((o) => ({ ...o, features: o.features.map((f) => ({ ...f, fx: { ...f.fx, stats: [] } })) })) : read;
    const slots = slotsOf(g, cls);
    made[g.key] = options;
    // The spirits' hex texts were only needed to build the hex list.
    const sent = options.map(({ hexOptions: _hexOptions, ...o }) => o);
    return {
      key: g.key, label: g.label, path: Boolean(g.path), slots, options: sent, ...(g.limit && { limit: g.limit }), ...(g.archetype && { archetype: g.archetype }),
      ...(g.sub && { sub: { key: g.sub.key, label: g.sub.label, slots: slotsOf(g.sub, cls) } }),
    };
  }).filter((g) => g.options.length && g.slots.length);
}

/** The entries one class's choices are read from: class pages and every entry under the paths named. */
function sourcesOf(classId) {
  const groups = OPTION_GROUPS[classId.split('/').pop()] || [];
  const all = groups.flatMap((g) => g.from || []);
  return {
    pages: [classId, ...all.map((s) => s.of).filter(Boolean)],
    prefixes: all.flatMap((s) => [s.under, s.bundle, s.parts].filter(Boolean)),
  };
}

const cache = new Map();

/** Drops the saved options, so the next request reads them again. */
export const forgetClassOptions = () => cache.clear();

/** The choices for each class: { classId: groups }. Read once per class while the server runs. */
export async function classOptionsFor(db, classIds, features = {}) {
  const missing = [...new Set(classIds)].filter((id) => !cache.has(id) && OPTION_GROUPS[id.split('/').pop()]);
  if (missing.length) {
    const want = missing.map(sourcesOf);
    const pageIds = [...new Set(want.flatMap((w) => w.pages))];
    const patterns = [...new Set(want.flatMap((w) => w.prefixes))].map((p) => `${p.replace(/[\\%_]/g, '\\$&')}%`);
    const { rows: pageRows } = await db.query('SELECT id, name, body_html, data FROM rule_entries WHERE id = ANY($1)', [pageIds]);
    const { rows } = patterns.length
      ? await db.query('SELECT id, name, body_html FROM rule_entries WHERE id LIKE ANY($1)', [patterns])
      : { rows: [] };
    const entries = new Map(rows.map((r) => [r.id, r]));
    // Pages link to other entries for parts of an option (a mystery's revelations); those are read too.
    for (let round = 0; round < 3; round++) {
      const linked = [...pageRows, ...entries.values()].flatMap((r) => [...String(r.body_html).matchAll(/data-entry-id="([^"]+)"/g)].map((x) => x[1]))
        .filter((id) => !entries.has(id));
      if (!linked.length) break;
      const { rows: more } = await db.query('SELECT id, name, body_html FROM rule_entries WHERE id = ANY($1)', [[...new Set(linked)]]);
      if (!more.length) break;
      for (const r of more) entries.set(r.id, r);
    }
    const pages = new Map(pageRows.map((r) => [r.id, r]));
    for (const id of missing) {
      const page = pages.get(id);
      cache.set(id, page ? classOptionGroups({ ...page, features: features[id] }, pages, entries) : []);
    }
  }
  return Object.fromEntries(classIds.filter((id) => cache.get(id)?.length).map((id) => [id, cache.get(id)]));
}
