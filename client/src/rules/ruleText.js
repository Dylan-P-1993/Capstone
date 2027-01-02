// Helpers for showing rules: tidy labels, stat blocks, and rule text that's safe to put on the page.
import { spellListName } from '../../../shared/pf1e/words.js';

/** Turns codes like "class-feature" or "castingTime" into "Class feature" or "Casting time". */
export function humanize(text) {
  const words = String(text)
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[-_]+/g, ' ')
    .toLowerCase()
    .trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Turns codes like "&times;" in the rules data into the real characters. */
export function decodeEntities(text) {
  if (!String(text).includes('&')) return String(text);
  return new DOMParser().parseFromString(`<!doctype html><body>${text}`, 'text/html').body.textContent;
}

const list = (value) => (Array.isArray(value) ? value.join(', ') : value);

// Removes empty rows and decodes the text in the rest.
const clean = (rows) =>
  rows
    .filter(([, value]) => value !== undefined && value !== null && value !== '' && String(value) !== '[]')
    .map(([label, value]) => [label, decodeEntities(value)]);

function spellRows(d) {
  const school = [d.school && humanize(d.school), d.subschool && `(${d.subschool})`, d.descriptors?.length && `[${list(d.descriptors)}]`]
    .filter(Boolean)
    .join(' ');
  // The target is stored like "Target: creature touched", so its label comes from the text itself.
  const [, targetLabel = 'Target', target = d.target] = /^(\w[\w ,]*?):\s*(.*)$/.exec(d.target || '') || [];
  return clean([
    ['School', school],
    ['Level', d.levels?.map((l) => `${spellListName(l.list)} ${l.level}`).join(', ')],
    ['Casting time', d.castingTime],
    ['Components', d.components],
    ['Range', d.range],
    [targetLabel, target],
    ['Duration', d.duration],
    ['Saving throw', d.save],
    ['Spell resistance', d.spellResistance],
  ]);
}

function creatureRows(d) {
  const s = d.stats || {};
  const scores = ['strength', 'dexterity', 'constitution', 'intelligence', 'wisdom', 'charisma']
    .map((a) => `${a.slice(0, 3).replace(/^./, (c) => c.toUpperCase())} ${s[a] ?? '—'}`)
    .join(', ');
  const saves = [`Fort ${s.fortitude ?? s.fort ?? '—'}`, `Ref ${s.reflex ?? s.ref ?? '—'}`, `Will ${s.will ?? '—'}`].join(', ');
  return clean([
    ['CR', d.cr && `${d.cr}${s.xp ? ` (${s.xp} XP)` : ''}`],
    ['Type', [d.alignment, d.size, d.type, d.subtypes?.length && `(${list(d.subtypes)})`].filter(Boolean).join(' ')],
    ['Initiative', s.init],
    ['Senses', s.senses],
    ['Aura', s.aura],
    ['AC', d.ac],
    ['HP', d.hp],
    ['Saves', saves],
    ['Defenses', [s.defensive_abilities, s.dr && `DR ${s.dr}`, s.immune && `immune ${s.immune}`, s.resist && `resist ${s.resist}`, s.sr && `SR ${s.sr}`].filter(Boolean).join('; ')],
    ['Weaknesses', s.weaknesses],
    ['Speed', s.speed],
    ['Melee', s.melee],
    ['Ranged', s.ranged],
    ['Space', s.space && `${s.space}${s.reach ? `, reach ${s.reach}` : ''}`],
    ['Special attacks', s.special_attacks],
    ['Ability scores', scores],
    ['Base attack', [s.base_attack ?? s.base_atk, s.cmb && `CMB ${s.cmb}`, s.cmd && `CMD ${s.cmd}`].filter(Boolean).join('; ')],
    ['Feats', s.feats],
    ['Skills', s.skills],
    ['Languages', s.languages],
    ['Special qualities', s.special_qualities],
    ['Gear', s.combat_gear || s.other_gear || s.gear],
    ['Environment', s.environment],
    ['Organization', s.organization],
    ['Treasure', s.treasure],
  ]);
}

function classRows(d) {
  const p = d.progression || {};
  const good = Object.entries(p.saves || {})
    .filter(([, v]) => v === 'good')
    .map(([save]) => humanize(save));
  return clean([
    ['Hit die', d.hitDie],
    ['Skill ranks per level', d.skillRanksPerLevel && `${d.skillRanksPerLevel} + Int modifier`],
    ['Class skills', list(d.classSkills)],
    ['Base attack bonus', p.babProgression && `${p.babProgression} progression`],
    ['Good saves', good.join(', ')],
  ]);
}

// Data that's only used behind the scenes, or that's shown elsewhere on the page.
const SKIP = new Set(['prereqs', 'progressionSource', 'componentFlags', 'builderRule', 'progression', 'stats', 'levels']);

/** Any other kind of rule: show each simple value in its data. */
function otherRows(d) {
  return clean(
    Object.entries(d)
      .filter(([key, value]) => !SKIP.has(key) && (typeof value !== 'object' || Array.isArray(value)))
      .filter(([, value]) => !Array.isArray(value) || value.every((v) => typeof v === 'string'))
      .map(([key, value]) => [humanize(key), typeof value === 'boolean' ? (value ? 'Yes' : 'No') : list(value)]),
  );
}

/** The label and value rows for a rule's stat block, or an empty list if it has no stats. */
export function statRows(entry) {
  const data = entry.data || {};
  if (entry.kind === 'spell') return spellRows(data);
  if (entry.kind === 'creature') return creatureRows(data);
  if (entry.kind === 'class') return classRows(data);
  return otherRows(data);
}

/** A class's features grouped by level, like [[1, ['Bonus feat']], [2, ['Bonus feat', 'Bravery +1']]]. */
export function featuresByLevel(entry) {
  const features = entry.data?.progression?.features;
  if (!Array.isArray(features)) return [];
  const byLevel = new Map();
  for (const f of features) byLevel.set(f.level, [...(byLevel.get(f.level) || []), decodeEntities(f.name)]);
  return [...byLevel.entries()].sort((a, b) => a[0] - b[0]);
}

/** Gets a rule's text ready for the page, pointing links to other rules at our own search. */
export function prepareBody(html) {
  const doc = new DOMParser().parseFromString(`<!doctype html><body>${html}`, 'text/html');
  // The picture files aren't part of the rules data, so pictures are removed.
  doc.querySelectorAll('img, script, style, iframe, object, embed').forEach((el) => el.remove());
  doc.querySelectorAll('*').forEach((el) => {
    for (const attr of [...el.attributes]) if (attr.name.startsWith('on')) el.removeAttribute(attr.name);
  });
  doc.querySelectorAll('a').forEach((a) => {
    const href = a.getAttribute('href');
    if (href && href.startsWith('pfsrd://')) {
      a.setAttribute('href', `/rules?q=${encodeURIComponent(a.textContent.trim())}`);
    } else if (href !== null && !/^https?:\/\//.test(href)) {
      a.removeAttribute('href');
    }
  });
  return doc.body.innerHTML;
}
