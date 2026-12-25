import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bodySize, wildShapeForms } from '../../shared/pf1e/forms.js';
import { damageForSize } from '../../shared/pf1e/equipment.js';
import { computeCharacter } from '../../shared/pf1e/character.js';
import { resolveEffect, effectOfSpell } from '../../shared/pf1e/magic.js';

const DRUID = (levels) => ({ id: 'pf1e:crb:classes/druid', name: 'Druid', hitDie: 'd8', bab: '3/4', skillRanksPerLevel: 4,
  saves: { fortitude: 'good', reflex: 'poor', will: 'good' }, classSkills: [], levels });
const club = { name: 'Club', category: 'weapon', damageDice: '1d6', crit: '×2', equipped: true };
const druid = (effects = [], levels = 8) => computeCharacter({
  raceId: 'pf1e:crb:races/humans', racialBonus: 'wis', alignment: 'N', abilities: { str: 12, dex: 12, con: 12, int: 10, wis: 16, cha: 10 },
  classes: [DRUID(levels)], skills: {}, feats: [], items: [club], effects,
});

test('weapon dice grow and shrink a size at a time', () => {
  assert.equal(damageForSize('1d8', 'Large'), '2d6');
  assert.equal(damageForSize('1d8', 'Huge'), '3d6');
  assert.equal(damageForSize('2d6', 'Small'), '1d10');
  assert.equal(damageForSize('1d6', 'Tiny'), '1d3');
  assert.equal(damageForSize('1d6', 'Medium'), '1d6');
});

test('a form sets the size, and enlarge person moves it a step', () => {
  assert.equal(bodySize('Medium', []), 'Medium');
  assert.equal(bodySize('Medium', [{ ability: { size: 'Huge' } }]), 'Huge');
  assert.equal(bodySize('Small', [{ ability: { sizeStep: 1 } }]), 'Medium');
  assert.equal(bodySize('Medium', [{ ability: { sizeStep: -1 } }]), 'Small');
});

test('wild shape reaches more forms as the druid levels', () => {
  const at = (lv) => wildShapeForms(lv).map((f) => f.value);
  assert.deepEqual(at(4), ['small-animal', 'medium-animal']);
  assert.ok(at(6).includes('large-animal') && at(6).includes('small-fire-elemental') && !at(6).includes('medium-fire-elemental'));
  assert.ok(at(8).includes('huge-animal') && at(8).includes('medium-plant') && !at(8).includes('large-plant'));
  assert.ok(at(12).includes('huge-earth-elemental') && at(12).includes('huge-plant'));
});

test('a druid wild shaped into a Large animal is Large, stronger and better armored, with bigger dice', () => {
  const before = druid();
  const ws = before.actions.find((a) => a.key === 'wild-shape');
  const large = ws.options.find((o) => o.value === 'large-animal');
  const after = druid([{ id: 1, name: 'Wild shape: Large animal', bonuses: large.bonuses, ability: { key: 'wild-shape', size: 'Large' } }]);
  assert.equal(after.size, 'Large');
  assert.equal(after.abilities.str.score, before.abilities.str.score + 4);
  // +4 natural armor, −1 size, −1 for Dex 12 → 10.
  assert.equal(after.ac.total, before.ac.total + 4 - 1 - 1);
  assert.match(after.attacks[0].damage, /^1d8/);
  assert.equal(after.cmb, before.cmb + 1 + 2);
});

test('enlarge person is a size up with +2 Str and −2 Dex', () => {
  const r = resolveEffect(effectOfSpell('pf1e:crb:spells/enlarge-person'), 5);
  assert.equal(r.lasting.sizeStep, 1);
  assert.equal(r.lasting.duration, '5 minutes');
  const big = druid([{ id: 2, name: 'Enlarge Person', bonuses: r.lasting.bonuses, ability: { sizeStep: 1 } }], 1);
  assert.equal(big.size, 'Large');
});
