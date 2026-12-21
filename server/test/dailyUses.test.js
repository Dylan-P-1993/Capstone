import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dailyUses, usesByPower, usesInText } from '../../shared/pf1e/dailyUses.js';
import { computeCharacter } from '../../shared/pf1e/character.js';
import { featureAt, readFeature } from '../../shared/pf1e/featureEffects.js';

const scores = { str: 10, dex: 14, con: 14, int: 10, wis: 12, cha: 14 };
const cls = (slug, levels) => ({ id: `pf1e:crb:classes/${slug}`, name: slug[0].toUpperCase() + slug.slice(1), levels, hitDie: 8 });
const sheet = (c) => computeCharacter({ raceId: 'pf1e:crb:humans', abilities: scores, ...c });

test('rage rounds count Con and level, and Extra Rage adds 6 each time', () => {
  const s = sheet({ classes: [cls('barbarian', 5)], feats: ['pf1e:crb:feats/extra-rage', 'pf1e:crb:feats/extra-rage'] });
  const rage = s.daily.find((a) => a.name === 'Rage');
  assert.deepEqual([rage.max, rage.unit, rage.used], [4 + 2 + 8 + 12, 'rounds', 0]);
});

test('a paladin smites and lays on hands, and a monk gets ki at 4th level', () => {
  const p = sheet({ classes: [cls('paladin', 7)] }).daily;
  assert.equal(p.find((a) => a.name === 'Smite Evil').max, 3);
  assert.equal(p.find((a) => a.name === 'Lay On Hands').max, 3 + 2);
  const monk3 = sheet({ classes: [cls('monk', 3)] }).daily;
  assert.ok(!monk3.some((a) => a.name === 'Ki Pool'));
  assert.equal(monk3.find((a) => a.name === 'Stunning Fist').max, 3);
  assert.equal(sheet({ classes: [cls('monk', 4)] }).daily.find((a) => a.name === 'Ki Pool').max, 2 + 1);
});

test('uses spent are kept by key and never go past the most', () => {
  const s = sheet({ classes: [cls('cleric', 1)], dailyUsed: { 'pf1e:crb:classes/cleric:channel-energy': 9 } });
  const ch = s.daily.find((a) => a.name === 'Channel Energy');
  assert.deepEqual([ch.max, ch.used], [5, 5]);
});

test('races’ spell-like abilities, and gnome magic only with Cha 11 or more', () => {
  const gnome = (cha) => computeCharacter({ raceId: 'pf1e:crb:races/gnomes', abilities: { ...scores, cha }, classes: [cls('fighter', 1)] }).daily;
  assert.equal(gnome(12).filter((a) => a.from === 'Gnome').length, 4);
  assert.equal(gnome(8).filter((a) => a.from === 'Gnome').length, 0);
  const tiefling = dailyUses({ m: {}, raceName: 'Tiefling', classes: [] });
  assert.deepEqual(tiefling.map((a) => [a.name, a.max]), [['Darkness', 1]]);
  // A trait that replaces the spell-like ability takes it away.
  assert.equal(dailyUses({ m: {}, raceName: 'Tiefling', raceTraits: [{ replaces: ['spell-like ability'] }] }).length, 0);
});

test('uses are read from worked-out text', () => {
  assert.deepEqual(usesInText('You can use this ability a number of times per day equal to 6.'), { max: 6, unit: 'uses' });
  assert.deepEqual(usesInText('She can rage for a number of rounds per day equal to 12.'), { max: 12, unit: 'rounds' });
  assert.deepEqual(usesInText('You can use this ability once per day.'), { max: 1, unit: 'uses' });
  assert.deepEqual(usesInText('He has a pool of ki points equal to 4.'), { max: 4, unit: 'points' });
  assert.equal(usesInText('You gain a +2 bonus on Will saves.'), null);
});

test('a bloodline’s powers each get their own row', () => {
  const text = 'Fire Ray (Sp) Starting at 1st level, you can unleash an elemental ray. This ray deals 1d6 points of fire damage. '
    + 'You can use this ability a number of times per day equal to 3 + your Charisma modifier. '
    + 'Elemental Resistance (Ex) At 3rd level, you gain fire resistance 10. At 9th level, your fire resistance increases to 20. '
    + 'Efreeti Form (Su) At 9th level, you gain the ability to assume the form of an efreeti once per day.';
  const worked = featureAt(readFeature(text, 'Efreeti'), 12, { cha: 3 }).text;
  assert.deepEqual(usesByPower('Efreeti', worked), [
    { name: 'Efreeti: Fire Ray', max: 6, unit: 'uses' },
    { name: 'Efreeti: Efreeti Form', max: 1, unit: 'uses' },
  ]);
  assert.match(worked, /fire resistance 20/);
});
