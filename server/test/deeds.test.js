import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeCharacter } from '../../shared/pf1e/character.js';
import { deedsOf } from '../../shared/pf1e/deeds.js';
import { readFeature } from '../../shared/pf1e/featureEffects.js';

const SWASH = (levels) => ({ id: 'pf1e:acg:classes/swashbuckler', name: 'Swashbuckler', hitDie: 'd10', bab: 'full', skillRanksPerLevel: 4,
  saves: { fortitude: 'poor', reflex: 'good', will: 'poor' }, classSkills: [], levels,
  // The panache pool the way the server reads it from the class's text.
  features: [{ name: 'Panache', level: 1, fx: readFeature('At the start of each day, a swashbuckler gains a number of panache points equal to her Charisma modifier (minimum 1). Her panache goes up or down throughout the day.', 'Panache') }] });
const rapier = { name: 'Rapier', category: 'weapon', damageDice: '1d6', crit: '18–20/×2', attackAbility: 'dex', equipped: true };
const swash = (levels, dailyUsed = {}) => computeCharacter({
  raceId: 'pf1e:crb:races/humans', racialBonus: 'dex', alignment: 'CG', abilities: { str: 12, dex: 16, con: 12, int: 10, wis: 10, cha: 16 },
  classes: [SWASH(levels)], skills: {}, feats: [{ id: 'pf1e:crb:feats/weapon-finesse' }], items: [rapier], dailyUsed,
});

test('a swashbuckler gets the deeds of her level, costing panache', () => {
  const [d] = deedsOf([SWASH(7)], () => [], { dex: 3, cha: 3 });
  assert.equal(d.pool, 'Panache');
  assert.deepEqual(d.keep.map((k) => k.name), ['Kip-up', 'Menacing swordplay', 'Precise strike', 'Swashbuckler initiative', 'Swashbuckler’s grace', 'Superior feint']);
  assert.ok(d.actions.some((a) => a.key === 'deed-derring-do' && a.roll === '1d6' && a.explode === 3));
  assert.ok(d.actions.some((a) => a.key === 'regain-panache' && a.regain));
  assert.ok(!d.actions.some((a) => a.name === 'Bleeding wound'));
  const [gone] = deedsOf([SWASH(7)], () => [{ base: 'precise strike' }], { dex: 3, cha: 3 });
  assert.ok(!gone.keep.some((k) => k.name === 'Precise strike'));
});

test('with panache left, precise strike and swashbuckler initiative go into the numbers; with none, they stop', () => {
  const s = swash(5);
  const pool = s.daily.find((x) => x.name === 'Panache');
  assert.ok(pool, JSON.stringify(s.daily));
  const none = swash(5, { [pool.key]: pool.max });
  assert.equal(s.initiative, none.initiative + 2);
  const r = s.attacks.find((a) => a.name === 'Rapier');
  const r0 = none.attacks.find((a) => a.name === 'Rapier');
  const mod = (x) => Number((/^\dd\d+([+-]\d+)/.exec(x.damage) || [0, 0])[1]);
  assert.equal(mod(r) - mod(r0), 5);
  assert.match(r.note, /precise strike \+5/);
  assert.ok(none.situational.some((n) => /need at least 1 panache point/.test(n.text)));
  const dizzy = swash(15).actions.find((a) => a.key === 'deed-dizzying-defense');
  assert.deepEqual(dizzy.bonuses, [{ stat: 'attack', type: 'untyped', value: -2 }, { stat: 'ac', type: 'dodge', value: 4 }]);
});

test('a gunslinger\'s grit deeds work the same way', () => {
  const [g] = deedsOf([{ id: 'pf1e:uc:classes/gunslinger', name: 'Gunslinger', levels: 11 }], () => [], { dex: 4, cha: 0, wis: 2 });
  assert.equal(g.pool, 'Grit');
  assert.ok(g.keep.some((k) => k.name === 'Gunslinger initiative' && k.initiative === 2));
  assert.match(g.actions.find((a) => a.name === 'Bleeding wound').note, /\+4 bleed/);
});
