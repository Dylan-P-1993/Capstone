import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dailyUses, itemDailyUses, usesByPower as byPower, usesInText as inText } from '../../shared/pf1e/dailyUses.js';
import { computeCharacter } from '../../shared/pf1e/character.js';
import { featureAt, readFeature } from '../../shared/pf1e/featureEffects.js';

const scores = { str: 10, dex: 14, con: 14, int: 10, wis: 12, cha: 14 };
const cls = (slug, levels) => ({ id: `pf1e:crb:classes/${slug}`, name: slug[0].toUpperCase() + slug.slice(1), levels, hitDie: 8 });
const sheet = (c) => computeCharacter({ raceId: 'pf1e:crb:humans', abilities: scores, ...c });
// What the reader found, without what makes up each number (checked in its own test below).
const plain = ({ parts, ...u }) => u;
const usesInText = (...a) => { const u = inText(...a); return u && plain(u); };
const usesByPower = (...a) => byPower(...a).map(plain);

test('rage rounds count Con and level, and Extra Rage adds 6 each time', () => {
  const s = sheet({ classes: [cls('barbarian', 5)], feats: ['pf1e:crb:feats/extra-rage', 'pf1e:crb:feats/extra-rage'] });
  const rage = s.daily.find((a) => a.name === 'Rage');
  assert.deepEqual([rage.max, rage.unit, rage.used], [4 + 2 + 8 + 12, 'rounds', 0]);
});

test('rage’s own Con and a spell’s don’t add rounds of rage', () => {
  const rounds = (effects, items = []) => sheet({ classes: [cls('barbarian', 1)], effects, items }).daily.find((a) => a.name === 'Rage').max;
  const rage = { name: 'Rage', bonuses: [{ stat: 'con', type: 'morale', value: 4 }] };
  const bears = { name: 'Bear’s endurance', bonuses: [{ stat: 'con', type: 'enhancement', value: 4 }] };
  assert.equal(rounds([]), 6);
  assert.equal(rounds([rage, bears]), 6);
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

test('uses that grow every level, "equal" without "to", and a Charisma bonus with a minimum', () => {
  const at = (text, level) => usesInText(featureAt(readFeature(text, 'x'), level, { cha: 3 }).text);
  assert.deepEqual(at('An elegist can keep his apparition manifested for a total number of rounds each day equal to 3 + his Charisma modifier. '
    + 'For each skald level beyond 1st, he can manifest his apparition 2 additional rounds per day.', 10), { max: 24, unit: 'rounds' });
  assert.deepEqual(at('She can use this ability for a number of rounds per day equal 1/2 her cavalier level; this need not be continuous.', 10), { max: 5, unit: 'rounds' });
  assert.deepEqual(at('A number of times per day equal to his Charisma bonus (minimum 1 per day), he can breathe.', 4), { max: 3, unit: 'uses' });
  assert.deepEqual(usesInText('Up to seven times per day, you may speak.'), { max: 7, unit: 'uses' });
});

test('spells cast "once each per day" get a row each', () => {
  assert.deepEqual(usesByPower('Drow Magic', 'She can cast dancing lights, darkness, and faerie fire, once each per day.').map((u) => u.name),
    ['Drow Magic: Dancing lights', 'Drow Magic: Darkness', 'Drow Magic: Faerie fire']);
});

test('magic items with daily uses, each copy counted apart', () => {
  const rows = itemDailyUses([
    { id: 7, name: 'Boots of speed', text: '<p>As a free action, the wearer can activate the boots, acting as if affected by haste for up to 10 rounds per day.</p>' },
    { id: 8, name: 'Bag of tricks', text: 'Usable 3/day.' },
    { id: 9, name: 'Cloak of resistance +1', text: 'This cloak grants a +1 resistance bonus on all saves.' },
  ], { 'item:8': 1 });
  assert.deepEqual(rows.map((r) => [r.key, r.max, r.unit, r.used]), [['item:7', 10, 'rounds', 0], ['item:8', 3, 'uses', 1]]);
});

test('a shaman gets a spirit magic box for each spell level she can cast', () => {
  const rows = dailyUses({ m: {}, spells: [{ classId: 'pf1e:acg:classes/shaman', className: 'Shaman', levels: [{ level: 0, perDay: 4 }, { level: 1, perDay: 5 }, { level: 2, perDay: 3 }, { level: 3, perDay: 0 }] }] });
  assert.deepEqual(rows.map((r) => [r.name, r.max]), [['Spirit magic, 1st-level spell', 1], ['Spirit magic, 2nd-level spell', 1]]);
  // An unsworn shaman has none until 2nd level.
  assert.deepEqual(dailyUses({ m: {}, noSpiritMagic: ['pf1e:acg:classes/shaman'], spells: [{ classId: 'pf1e:acg:classes/shaman', className: 'Shaman', levels: [{ level: 1, perDay: 2 }] }] }), []);
});

test('a hex that lasts longer at 8th and 16th level', () => {
  const t = 'The shaman grants a creature within 30 feet a bit of good luck for 1 round. At 8th and 16th levels, the duration of this hex is extended by 1 round.';
  assert.deepEqual([2, 8, 16].map((lv) => /for (\d+) rounds?/.exec(featureAt(readFeature(t, 'Fortune'), lv, {}).text)[1]), ['1', '2', '3']);
});

test('pools and uses the reader missed before: bombs, pools, tricks, a modifier after the number, and uses each level', () => {
  const m = { str: 0, dex: 0, con: 2, int: 2, wis: 3, cha: 2 };
  assert.deepEqual(usesInText('An alchemist can use a number of bombs each day equal to 14. Bombs are', { m }), { max: 14, unit: 'uses' });
  assert.deepEqual(usesInText('The investigator has an inspiration pool equal to 8. An', { m }), { max: 8, unit: 'points' });
  assert.deepEqual(usesInText("The number of points in the ninja's ki pool is equal to 8. As", { m }), { max: 8, unit: 'points' });
  assert.deepEqual(usesInText('An occultist has a number of points of mental focus equal to 14; these', { m }), { max: 14, unit: 'points' });
  assert.deepEqual(usesInText('This arcane pool has a number of points equal to 6 (minimum 1) + his Intelligence modifier.', { m }), { max: 8, unit: 'points' });
  assert.deepEqual(usesInText('for a number of rounds per day equal to 5. For each level thereafter, he can use raging song for 2 additional rounds per day.', { m, level: 12 }), { max: 27, unit: 'rounds' });
  // The first number, not the cap; and a fraction isn't a count.
  assert.deepEqual(usesInText('a number of times per day (in any combination) equal to 9 (to a maximum of 13 times per day at 20th level)'), { max: 9, unit: 'uses' });
  assert.equal(usesInText('he expends a number of points from his arcane pool equal to 1/2 the spell’s level'), null);
  assert.deepEqual(usesInText('A shifter can use wild shape for a number of hours each day equal to 15.'), { max: 15, unit: 'hours' });
});

test('an antipaladin smites good and touches with corruption; a kineticist’s burn is nonlethal damage', () => {
  const anti = { id: 'pf1e:apg:rules/core-classes/paladin/antipaladin', name: 'Antipaladin', levels: 7, hitDie: 10 };
  const d = sheet({ classes: [anti] }).daily;
  assert.equal(d.find((a) => a.name === 'Smite Good').max, 3);
  assert.equal(d.find((a) => a.name === 'Touch of Corruption').max, 3 + 2);
  const kin = { id: 'pf1e:oa:classes/kineticist', name: 'Kineticist', levels: 6, hitDie: 8 };
  const burn = sheet({ classes: [kin] }).daily.find((a) => a.name === 'Burn');
  assert.deepEqual([burn.max, burn.nonlethalEach], [3 + 2, 6]);
  const burnt = sheet({ classes: [kin], dailyUsed: { [burn.key]: 2 } });
  assert.equal(burnt.hp.nonlethal, 12);
});
