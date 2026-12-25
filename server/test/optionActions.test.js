import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readPlainBonuses } from '../../shared/pf1e/plainBonuses.js';
import { blessingActions, aspectActions } from '../../shared/pf1e/optionActions.js';
import { ragePowerEffects } from '../../shared/pf1e/ragePowers.js';

test('plain rules text becomes bonuses, extra damage, senses and notes', () => {
  const r = readPlainBonuses('You gain a +4 competence bonus on Acrobatics checks when jumping and on Swim checks. These bonuses increase to +6 at 8th level and +8 at 15th level.', 'Frog', 9);
  assert.deepEqual(r.bonuses, [{ stat: 'skill:Swim', type: 'competence', value: 6 }]);
  assert.deepEqual(r.situational.map((n) => n[1]), ['+6 Acrobatics when jumping']);
  assert.deepEqual(readPlainBonuses('For 1 minute, this weapon deals an additional 1d4 points of fire damage with each hit.', 'Fire Strike').dice, ['1d4 fire']);
  assert.deepEqual(readPlainBonuses('You gain darkvision with a range of 60 feet. At 8th level, you gain darkvision with a range of 90 feet instead.', 'Bat').senses, ['darkvision 90 ft.']);
});

test('a warpriest blessing is a one-minute action that spends a blessing', () => {
  const [fire] = blessingActions({ id: 'w', name: 'Warpriest', levels: 4 }, [{ name: 'Fire Strike (minor)', text: 'At 1st level, you can touch one weapon and enhance it with the grandeur of fire. For 1 minute, this weapon glows red-hot and deals an additional 1d4 points of fire damage with each hit.' }]);
  assert.equal(fire.name, 'Fire Strike');
  assert.equal(fire.daily, 'Blessings');
  assert.equal(fire.rounds, 10);
  assert.equal(fire.dice, '1d4 fire');
});

test('a shifter picks which aspect\'s minor form to take on', () => {
  const [a] = aspectActions({ id: 's', name: 'Shifter', levels: 3 }, [{ name: 'Bear', text: 'The aspect of the bear. Minor Form : You gain a +2 enhancement bonus to your Constitution score. Major Form : Your shape changes to that of a dire bear.' }]);
  assert.equal(a.daily, 'Shifter Aspect');
  assert.deepEqual(a.options[0].bonuses, [{ stat: 'con', type: 'enhancement', value: 2 }]);
});

test('bloodline powers work in a bloodrage: claws, resistances that grow, choices made when it starts', () => {
  const e = ragePowerEffects([
    { name: 'Claws', text: 'At 1st level, you grow claws while bloodraging. These claws are treated as natural weapons, allowing you to make two claw attacks as a full attack, using your full base attack bonus. These attacks deal 1d6 points of damage each (1d8 if you are Small) plus your Strength modifier.' },
    { name: 'Demon Resistances', text: 'At 8th level, you gain resistance 5 to acid, cold, and fire. At 16th level, these resistances increase to 10.' },
    { name: 'Demonic Bulk', text: 'At 4th level, when entering a bloodrage, you can choose to grow one size category larger than your base size (as enlarge person) even if you aren’t humanoid.' },
  ], { lv: 16, m: { con: 2 }, land: 40, needs: 'bloodrage' });
  assert.deepEqual(e.grants.attacks.map((a) => `${a.count} ${a.name} ${a.damage}`), ['2 claw 1d6']);
  assert.deepEqual(e.bonuses.filter((x) => x.stat.startsWith('resist:')).map((x) => x.value), [10, 10, 10]);
  const bulk = e.actions.find((a) => a.name === 'Demonic Bulk');
  assert.equal(bulk.sizeStep, 1);
  assert.deepEqual(bulk.needs, ['bloodrage']);
});
