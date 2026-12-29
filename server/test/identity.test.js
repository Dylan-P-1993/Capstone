import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeCharacter } from '../../shared/pf1e/character.js';
import { closeAlignments, identityOf } from '../../shared/pf1e/identity.js';

const V = 'pf1e:ui:classes/vigilante';
const option = (path) => ({ id: `pf1e:ui:${path}`, name: path.split('/').pop(), features: [] });
const groups = [
  { key: 'specialization', label: 'Specialization', path: true, slots: [{ level: 1 }], options: ['class-features/vigilante-specialization/avenger', 'class-features/vigilante-specialization/stalker'].map(option) },
  { key: 'social', label: 'Social talents', slots: [1, 3, 5, 7, 9].map((level) => ({ level })),
    options: ['social-grace', 'renown', 'quick-change', 'immediate-change', 'many-guises'].map((t) => option(`abilities/social-talent/${t}`)) },
];
const vigilante = (levels) => ({ id: V, name: 'Vigilante', levels, hitDie: 'd8', bab: '3/4', saves: { fortitude: 'good', will: 'good' },
  classSkills: ['Disguise', 'Diplomacy', 'Intimidate'], skillRanksPerLevel: 6, optionGroups: groups });
const picks = (social, spec = 'stalker') => ({ classOptions: { [V]: {
  specialization: [`pf1e:ui:class-features/vigilante-specialization/${spec}`],
  social: social.map((t) => `pf1e:ui:abilities/social-talent/${t}`),
} } });
const base = { raceId: 'pf1e:crb:races/humans', racialBonus: 'dex', abilities: { str: 12, dex: 16, con: 12, int: 12, wis: 10, cha: 14 },
  name: 'Edric Vale', alignment: 'LN', skills: { Diplomacy: 2, Intimidate: 2, Disguise: 2 } };
const sheet = (over = {}) => computeCharacter({ ...base, classes: [vigilante(over.levels || 5)], ...over });
const skill = (s, name) => s.skills.find((k) => k.name === name).total;

test('two alignments may be one step apart on each axis, not more', () => {
  for (const a of ['LG', 'LN', 'LE', 'N', 'NG', 'NE']) assert.ok(closeAlignments('LN', a), a);
  for (const a of ['CG', 'CN', 'CE']) assert.ok(!closeAlignments('LN', a), a);
  assert.ok(closeAlignments('N', 'CE'));
  assert.ok(!closeAlignments('LG', 'NE'));
});

test('only a vigilante has a dual identity, starting in the social one', () => {
  const rogue = computeCharacter({ ...base, classes: [{ id: 'pf1e:crb:classes/rogue', name: 'Rogue', levels: 3, hitDie: 'd8', bab: '3/4', saves: { reflex: 'good' }, classSkills: [], skillRanksPerLevel: 8 }] });
  assert.equal(rogue.identity, null);
  const s = sheet({ choices: picks([]) });
  assert.equal(s.identity.now, 'social');
  assert.equal(s.identity.name, 'Edric Vale');
  assert.equal(s.identity.alignment, 'LN');
  assert.equal(s.identity.change.label, '1 minute, out of sight');
  assert.equal(s.identity.change.rounds, 10);
});

test('the vigilante identity has its own name and alignment, which spells and abilities go by', () => {
  const s = sheet({ choices: picks([]), identity: { now: 'vigilante', vigilante: { name: 'The Crow', alignment: 'NG' } } });
  assert.equal(s.identity.name, 'The Crow');
  assert.equal(s.identity.alignment, 'NG');
  assert.ok(s.situational.some((n) => n.text.startsWith('Seamless Guise: +20 Disguise to pass as The Crow')));
  assert.ok(s.situational.find((n) => n.text.startsWith('Seamless Guise')).rolls[0].total === skill(s, 'Disguise') + 20);
  // Unnamed, the vigilante doesn't give away the true name.
  assert.equal(sheet({ choices: picks([]), identity: { now: 'vigilante' } }).identity.name, 'The Vigilante');
  // Too far apart is flagged.
  const far = sheet({ choices: picks([]), identity: { vigilante: { alignment: 'CN' } } });
  assert.ok(far.warnings.some((w) => /more than one step/.test(w)));
});

test('quick change and immediate change make the switch faster', () => {
  assert.equal(sheet({ choices: picks(['quick-change']) }).identity.change.label, 'a full-round action');
  assert.equal(sheet({ choices: picks(['quick-change', 'immediate-change']) }).identity.change.label, 'a move action');
});

test('social grace adds +4 to its skills only in the social identity, with another skill at 5th level', () => {
  const choices = picks(['social-grace']);
  const plain = sheet({ choices: picks([]) });
  const social = sheet({ choices, identity: { grace: ['Diplomacy', 'Intimidate'] } });
  assert.equal(social.identity.graceSlots, 2);
  assert.equal(skill(social, 'Diplomacy'), skill(plain, 'Diplomacy') + 4);
  assert.equal(skill(social, 'Intimidate'), skill(plain, 'Intimidate') + 4);
  const masked = sheet({ choices, identity: { now: 'vigilante', grace: ['Diplomacy'] } });
  assert.equal(skill(masked, 'Diplomacy'), skill(plain, 'Diplomacy'));
  // At 4th level there's one skill, and an unpicked one is a warning.
  const low = sheet({ levels: 4, choices, identity: {} });
  assert.equal(low.identity.graceSlots, 1);
  assert.ok(low.warnings.includes('Social Grace: choose a skill in the identity panel.'));
  // Perception and Use Magic Device can't be picked.
  assert.deepEqual(sheet({ choices, identity: { grace: ['Perception'] } }).identity.grace, []);
});

test('renown helps Intimidate in the vigilante identity, and many guises gives a neutral mundane identity', () => {
  const s = sheet({ choices: picks(['renown', 'many-guises']), identity: { now: 'vigilante', vigilante: { name: 'The Crow' } } });
  const renown = s.situational.find((n) => n.text.startsWith('Renown'));
  assert.equal(renown.rolls[0].total, skill(s, 'Intimidate') + 4);
  const m = sheet({ choices: picks(['renown', 'many-guises']), identity: { now: 'mundane' } });
  assert.equal(m.identity.alignment, 'N');
  assert.equal(m.identity.name, 'A stranger');
  assert.ok(m.situational.some((n) => n.text.startsWith('Many Guises: +20 Disguise to pass as an ordinary human')));
  // Without many guises, a stored mundane identity counts as social.
  assert.equal(sheet({ choices: picks([]), identity: { now: 'mundane' } }).identity.now, 'social');
});

test('a stalker gets hidden strike: 1d8, and 1d8 more at 3rd level and every 2 levels after', () => {
  const at = (levels) => sheet({ levels, choices: picks([]) }).actions.find((a) => a.key === 'hidden-strike')?.dice;
  assert.equal(at(1), '1d8');
  assert.equal(at(3), '2d8');
  assert.equal(at(8), '4d8');
  assert.equal(sheet({ choices: picks([], 'avenger') }).actions.find((a) => a.key === 'hidden-strike'), undefined);
});

test('identityOf leaves out a vigilante whose archetype replaces dual identity', () => {
  const cls = { ...vigilante(3), archetypes: [{ id: 'arch', name: 'No Mask', features: [{ name: 'Open face', level: 1, replaces: ['dual identity'] }] }] };
  const choices = { archetypes: { [V]: ['arch'] } };
  assert.equal(identityOf({ classes: [cls], choices, name: 'X', alignment: 'N' }), null);
});

test('an avenger’s base attack bonus equals the vigilante level; a stalker’s stays three-quarters', () => {
  assert.equal(sheet({ levels: 8, choices: picks([], 'avenger') }).bab, 8);
  assert.equal(sheet({ levels: 8, choices: picks([]) }).bab, 6);
});
