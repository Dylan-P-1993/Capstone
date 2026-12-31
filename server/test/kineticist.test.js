import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blastDamage, overflowOf, specialization, infusionOptions, internalBuffer } from '../../shared/pf1e/kineticist.js';
import { computeCharacter } from '../../shared/pf1e/character.js';

const ID = 'pf1e:oa:classes/kineticist';
const KIN = (levels) => ({ id: ID, name: 'Kineticist', hitDie: 'd8', bab: '3/4', skillRanksPerLevel: 4,
  saves: { fortitude: 'good', reflex: 'good', will: 'poor' }, classSkills: [], levels,
  optionGroups: [{ key: 'element', label: 'Element', path: true, slots: [{ level: 1, feature: 'elemental focus' }],
    options: [{ id: 'el/fire', name: 'Fire', features: [] }] }] });
const kin = (levels, burn = 0, more = {}) => computeCharacter({
  raceId: 'pf1e:crb:races/humans', racialBonus: 'con', alignment: 'N', abilities: { str: 10, dex: 16, con: 16, int: 10, wis: 10, cha: 10 },
  classes: [KIN(levels)], skills: {}, feats: [], items: [], dailyUsed: { [`${ID}:burn`]: burn, ...more },
  choices: { classOptions: { [ID]: { element: ['el/fire'] } } },
});

test('blasts deal more dice every 2 levels; physical adds Con, energy half', () => {
  assert.equal(blastDamage('physical', 5, 3), '3d6+6');
  assert.equal(blastDamage('energy', 5, 3), '3d6+1');
  assert.equal(blastDamage('energy', 1, 3, 2), '1d6+3');
});

test('elemental overflow grows with burn, up to +1 per 3 levels, with size bonuses from 6th level', () => {
  assert.deepEqual(overflowOf(6, 3), { attack: 2, damage: 4, bonuses: [{ stat: 'dex', type: 'size', value: 2 }, { stat: 'con', type: 'size', value: 2 }], ignore: 15 });
  assert.deepEqual(overflowOf(11, 5, ['con', 'dex', 'str']).bonuses.map((x) => `${x.stat}${x.value}`), ['con4', 'dex2', 'str2']);
  assert.equal(overflowOf(2, 4).attack, 0);
  assert.deepEqual([5, 8, 20].map(specialization), [1, 2, 6]);
});

test('an infusion costs its burn less infusion specialization', () => {
  const [, burning, chain] = infusionOptions([
    { name: 'Burning Infusion', text: 'Element(s) fire; Type substance infusion; Level 1; Burn 1 Associated Blasts fire Saving Throw Reflex negates Your kinetic blast ignites your foes. More.' },
    { name: 'Chain', text: 'Element(s) air; Type form infusion; Level 5; Burn 3 Saving Throw none Your electric blast leaps from target to target.' },
  ], 8);
  assert.equal(burning.burn, 0);
  assert.equal(chain.burn, 1);
  assert.equal(burning.note, 'Your kinetic blast ignites your foes.');
});

test('a kineticist\'s fire blast is on the sheet, and burn makes it and her scores better', () => {
  const cool = kin(6);
  const hot = kin(6, 3);
  const blast = (s) => s.attacks.find((a) => a.name === 'Fire blast');
  assert.ok(blast(cool), JSON.stringify(cool.attacks));
  // +2 Dex size (+1) and +2 overflow on the attack; +4 damage and +2 Con size (+1, half for energy) on damage.
  assert.equal(blast(hot).bonus, blast(cool).bonus + 1 + 2);
  assert.equal(hot.abilities.dex.score, cool.abilities.dex.score + 2);
  assert.match(blast(hot).note, /overflow \+2\/\+4/);
  assert.ok(hot.actions.some((a) => a.key === 'kinetic-blast' && a.options[0].value === 'none'));
});

test('the internal buffer holds 1 point at 6th, 2 at 11th and 3 at 16th, later for an elemental purist', () => {
  assert.equal(internalBuffer(5), null);
  assert.deepEqual([6, 11, 16].map((lv) => internalBuffer(lv).max), [1, 2, 3]);
  assert.equal(internalBuffer(10, ['Limited Buffer'], true), null);
  assert.deepEqual([11, 16].map((lv) => internalBuffer(lv, ['Limited Buffer'], true).max), [1, 2]);
  assert.deepEqual(internalBuffer(16, ['Photosynthetic Buffer'], true), { max: 1, sun: true });
  assert.equal(internalBuffer(12, ['Kinetic Healer'], true), null);
});

test('a kineticist\'s buffer is a row of stored points kept through rest, filled with burn and spent on a blast', () => {
  const empty = kin(11);
  const row = (s) => s.daily.find((d) => d.key === `${ID}:internal-buffer`);
  // Empty: no points stored, so all of it is room left.
  const { math, ...plainRow } = row(empty);
  assert.deepEqual(math.parts, [['At 6th level', 1], ['1 more at 11th level', 1]]);
  assert.deepEqual(plainRow, { key: `${ID}:internal-buffer`, name: 'Internal Buffer', from: 'Kineticist', max: 2, unit: 'points', stored: true, lasting: true, used: 2 });
  const fill = empty.actions.find((a) => a.key === 'internal-buffer');
  assert.equal(fill.daily.key, `${ID}:burn`);
  assert.equal(fill.cost, 1);
  assert.equal(fill.full, false);
  assert.equal(empty.actions.find((a) => a.key === 'kinetic-blast').buffer.left, 0);
  const full = kin(11, 2, { [`${ID}:internal-buffer`]: 2 });
  assert.equal(row(full).used, 0);
  assert.equal(full.actions.find((a) => a.key === 'internal-buffer').full, true);
  assert.equal(full.actions.find((a) => a.key === 'kinetic-blast').buffer.left, 2);
  // Stored points aren't burn: no nonlethal damage from them.
  assert.equal(full.hp.nonlethal, 2 * 11);
  assert.ok(!kin(5).actions.some((a) => a.key === 'internal-buffer'));
});
