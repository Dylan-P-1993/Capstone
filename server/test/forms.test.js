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

const TIGER = { size: 'Large', type: 'Animal', stats: { melee: '2 claws +10 (1d8+6 plus grab), bite +10 (2d6+6 plus grab)', speed: '40 ft.',
  senses: 'low-light vision, scent; Perception +8', special_attacks: 'pounce, rake (2 claws +10, 1d8+6)', reach: '5 ft.' } };
const EAGLE = { size: 'Small', type: 'Animal', stats: { melee: '2 talons +3 (1d4), bite +3 (1d4)', speed: '10 ft., fly 80 ft. (average)', senses: 'low-light vision; Perception +10' } };

test('a creature\'s natural attacks come from its Melee line, and weapons are left out', async () => {
  const { naturalAttacksOf } = await import('../../shared/pf1e/forms.js');
  assert.deepEqual(naturalAttacksOf('2 claws +1 (1d4) or longspear +1 (1d6)').map((a) => `${a.count} ${a.name} ${a.damage}`), ['2 claw 1d4']);
  const pony = naturalAttacksOf('2 hooves –3 (1d3)');
  assert.equal(pony[0].name, 'hoof');
  assert.equal(pony[0].secondary, true);
});

test('a form keeps only what the spell allows: speeds capped, maneuverability no better, riders the spell lists', async () => {
  const { formGrants } = await import('../../shared/pf1e/forms.js');
  const at = (lv, key) => wildShapeForms(lv).find((f) => f.value === key);
  const eagle = formGrants('Eagle', EAGLE, at(4, 'small-animal'));
  assert.deepEqual(eagle.speeds, ['fly 30 ft. (average)']);
  assert.equal(eagle.land, 10);
  const tiger6 = formGrants('Tiger', TIGER, at(6, 'large-animal'));
  assert.deepEqual(tiger6.specials, ['grab', 'pounce']);
  assert.ok(!tiger6.attacks.some((a) => a.name === 'rake'));
  const tiger8 = formGrants('Tiger', TIGER, at(8, 'large-animal'));
  assert.ok(tiger8.attacks.some((a) => a.name === 'rake' && a.count === 2));
  const fire = formGrants('Elemental, Fire, Huge', { size: 'Huge', stats: { melee: '2 slams +15 (2d6+4 plus burn)', speed: '60 ft.' } }, at(12, 'huge-fire-elemental'));
  assert.deepEqual(fire.bonuses, [{ stat: 'resist:fire', type: 'untyped', value: 20 }, { stat: 'dr', type: '—', value: 5 }]);
  assert.deepEqual(fire.vulnerable, ['cold']);
});

test('a druid as a tiger uses its claws and bite with her own attack bonus, its speed, and no armor or weapons', async () => {
  const { formGrants } = await import('../../shared/pf1e/forms.js');
  const option = wildShapeForms(8).find((f) => f.value === 'large-animal');
  const grants = formGrants('Tiger', TIGER, option);
  const hide = { name: 'Hide armor', category: 'armor', armorBonus: 4, maxDex: 4, armorCheck: -3, equipped: true };
  const base = computeCharacter({
    raceId: 'pf1e:crb:races/humans', racialBonus: 'wis', alignment: 'N', abilities: { str: 12, dex: 12, con: 12, int: 10, wis: 16, cha: 10 },
    classes: [DRUID(8)], skills: {}, feats: [], items: [club, hide],
    effects: [{ id: 1, name: 'Wild shape: Tiger', bonuses: [...option.bonuses, ...grants.bonuses], ability: { key: 'wild-shape', size: 'Large', meld: true, grants } }],
  });
  assert.deepEqual(base.attacks.map((a) => a.name), ['2 × claw', 'bite', '2 × rake']);
  // BAB 6, Str 16 (+3), Large −1.
  assert.equal(base.attacks[0].bonus, 6 + 3 - 1);
  assert.equal(base.attacks[1].damage, '2d6+3');
  assert.equal(base.attacks[0].note, 'plus grab');
  assert.equal(base.speed, 40);
  assert.deepEqual(base.senses, ['low-light vision', 'scent']);
  // The hide armor melds in: 10 + 4 natural − 1 size + Dex 10 (+0).
  assert.equal(base.ac.total, 10 + 4 - 1 + 0);
  assert.ok(base.situational.some((n) => /Tiger form: grab, pounce, rake/.test(n.text)));
});

test('a lone natural attack adds 1½ × Strength, and secondary ones are at −5 with half', () => {
  const wolf = { attacks: [{ name: 'bite', count: 1, damage: '1d6', plus: [], secondary: false }], speeds: [], senses: [], specials: [], notes: [], creature: 'Wolf', size: 'Medium', land: 50 };
  const s = druid([{ id: 1, name: 'Wild shape: Wolf', bonuses: [{ stat: 'str', type: 'size', value: 2 }], ability: { key: 'wild-shape', size: 'Medium', meld: true, grants: wolf } }]);
  // Str 14: +2, times 1½ is +3.
  assert.equal(s.attacks[0].damage, '1d6+3');
  const pony = { ...wolf, attacks: [{ name: 'bite', count: 1, damage: '1d4', plus: [], secondary: false }, { name: 'hoof', count: 2, damage: '1d3', plus: [], secondary: true }] };
  const p = druid([{ id: 1, name: 'Wild shape', bonuses: [{ stat: 'str', type: 'size', value: 2 }], ability: { key: 'wild-shape', size: 'Medium', meld: true, grants: pony } }]);
  assert.equal(p.attacks[1].name, '2 × hoof (secondary)');
  assert.equal(p.attacks[1].bonus, p.attacks[0].bonus - 5);
  assert.equal(p.attacks[1].damage, '1d3+1');
});
