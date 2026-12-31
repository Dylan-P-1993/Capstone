import { test } from 'node:test';
import assert from 'node:assert/strict';
import { workNote as workWithMath, workSituational } from '../../shared/pf1e/situational.js';

// The rolls and totals without their math, which has its own test below.
const bare = (list) => list.map(({ math, ...r }) => r);
const workNote = (text, s) => {
  const w = workWithMath(text, s);
  return { ...w, rolls: bare(w.rolls), totals: bare(w.totals) };
};

// Just enough of a sheet for the notes to be worked out against.
const sheet = {
  saves: { fortitude: 6, reflex: 3, will: 4 }, ac: { total: 17 }, cmd: 20, initiative: 2,
  abilities: { str: { mod: 3 }, dex: { mod: 1 }, con: { mod: 2 }, int: { mod: 0 }, wis: { mod: 2 }, cha: { mod: -1 } },
  skills: [
    { name: 'Survival', total: 7, usable: true }, { name: 'Perception', total: 5, usable: true }, { name: 'Stealth', total: 4, usable: true },
    { name: 'Knowledge (nature)', total: 3, usable: true }, { name: 'Knowledge (planes)', total: 0, usable: false }, { name: 'Spellcraft', total: 0, usable: false },
  ],
  attacks: [{ name: 'Longsword', bonus: 8 }],
};

test('save bonuses become rolls for the saves they name, or all three', () => {
  assert.deepEqual(workNote('Bravery: +2 on Will saves against fear', sheet).rolls, [{ label: 'Will save against fear', total: 6 }]);
  assert.deepEqual(workNote('+2 on saves against fear (on top of halfling luck)', sheet).rolls.map((r) => r.total), [8, 5, 6]);
  const trap = workNote('Trap sense: +1 Reflex and AC against traps', sheet);
  assert.deepEqual(trap.rolls, [{ label: 'Ref save against traps', total: 4 }]);
  assert.deepEqual(trap.totals, [{ label: 'AC against traps', value: 18 }]);
});

test('skill, attack, AC, CMD and initiative bonuses are worked out', () => {
  assert.deepEqual(workNote('Track: +3 Survival to follow tracks', sheet).rolls, [{ label: 'Survival to follow tracks', total: 10 }]);
  assert.deepEqual(workNote('+2 Perception and Stealth in dim light or darkness', sheet).rolls.map((r) => r.total), [7, 6]);
  // Only Knowledge skills it can use, with + Wis.
  assert.deepEqual(workNote('Monster lore: + Wis on Knowledge checks to identify creatures', sheet).rolls, [{ label: 'Knowledge (nature) to identify creatures', total: 5 }]);
  assert.deepEqual(workNote('+2 Spellcraft to identify the properties of magic items', sheet).rolls, []);
  assert.deepEqual(workNote('+1 on attack rolls against orcs and goblinoids', sheet).rolls, [{ label: 'Longsword against orcs and goblinoids', total: 9 }]);
  assert.deepEqual(workNote('+4 dodge bonus to AC against giants', sheet).totals, [{ label: 'AC against giants', value: 21 }]);
  assert.deepEqual(workNote('+4 CMD against bull rush and trip while standing on the ground', sheet).totals[0].value, 24);
  const terrain = workNote('Favored terrain: 1 chosen terrains; +2 initiative, Knowledge (geography), Perception, Stealth and Survival there', sheet).rolls;
  assert.deepEqual(terrain.map((r) => `${r.label} ${r.total}`), ['Initiative in favored terrain 4', 'Perception in favored terrain 7', 'Stealth in favored terrain 6', 'Survival in favored terrain 9']);
});

test('immunities in notes go on the defenses', () => {
  const { immune } = workSituational([
    { text: 'Venom immunity: immune to all poisons' }, { text: 'Purity of body: immune to all diseases' },
    { text: '+2 on saves against spells and spell-like abilities; immune to paralysis, phantasms and poison' },
  ], sheet);
  assert.deepEqual(immune, ['poison', 'disease', 'paralysis', 'phantasms']);
});

test('each roll shows the math of the number it starts from, with the bonus on the end', () => {
  const withMath = { ...sheet, math: { saves: { will: { total: 4, parts: [['Cleric 3 (good save)', 3], ['Wisdom', 1]] } } } };
  const [roll] = workWithMath('Bravery: +2 on Will saves against fear', withMath, 'Fighter').rolls;
  assert.deepEqual(roll.math, { total: 6, parts: [['Cleric 3 (good save)', 3], ['Wisdom', 1], ['Fighter (against fear)', 2]] });
  // Without the base number's math, it starts from the number itself.
  const [track] = workWithMath('Track: +3 Survival to follow tracks', sheet).rolls;
  assert.deepEqual(track.math.parts, [['Survival', 7], ['to follow tracks', 3]]);
});
