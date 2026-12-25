import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blastDamage, overflowOf, specialization, infusionOptions } from '../../shared/pf1e/kineticist.js';
import { computeCharacter } from '../../shared/pf1e/character.js';

const ID = 'pf1e:oa:classes/kineticist';
const KIN = (levels) => ({ id: ID, name: 'Kineticist', hitDie: 'd8', bab: '3/4', skillRanksPerLevel: 4,
  saves: { fortitude: 'good', reflex: 'good', will: 'poor' }, classSkills: [], levels,
  optionGroups: [{ key: 'element', label: 'Element', path: true, slots: [{ level: 1, feature: 'elemental focus' }],
    options: [{ id: 'el/fire', name: 'Fire', features: [] }] }] });
const kin = (levels, burn = 0) => computeCharacter({
  raceId: 'pf1e:crb:races/humans', racialBonus: 'con', alignment: 'N', abilities: { str: 10, dex: 16, con: 16, int: 10, wis: 10, cha: 10 },
  classes: [KIN(levels)], skills: {}, feats: [], items: [], dailyUsed: { [`${ID}:burn`]: burn },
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
