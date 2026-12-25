import { test } from 'node:test';
import assert from 'node:assert/strict';
import { companionSheet, ANIMAL_BY_KEY } from '../../shared/pf1e/companions.js';
import { withinOneStep } from '../../shared/pf1e/eidolons.js';

const summoner = (levels, alignment = 'NG') => ({ alignment, classes: [{ id: 'pf1e:apg:classes/summoner', name: 'Summoner', levels }] });
const unchained = (levels, alignment = 'NG') => ({ alignment, classes: [{ id: 'pf1e:pu:classes/summoner-unchained', name: 'Summoner (Unchained)', levels }] });
const eidolon = (base, master, more = {}) => companionSheet({ kind: 'eidolon', name: 'E', base, increases: ['str', 'str', 'str'], ...more }, master);
const warned = (s, re) => s.warnings.some((w) => re.test(w));

test('an unchained eidolon has the smaller Unchained pool and must pick a subtype', () => {
  assert.equal(eidolon('biped', summoner(1)).pool.size, 3);
  const e = eidolon('biped', unchained(1));
  assert.equal(e.pool.size, 1);
  assert.ok(e.unchained);
  assert.ok(warned(e, /subtype/));
  assert.ok(warned(eidolon('aquatic', unchained(1), { subtype: 'demon' }), /biped, quadruped or serpentine/));
});

test('an angel eidolon gains its resistances, wings, DR and immunities as the summoner levels', () => {
  const at = (lv) => eidolon('biped', unchained(lv), { subtype: 'angel' });
  assert.equal(at(1).defenses.resist, 'acid 5, cold 5');
  assert.equal(at(4).defenses.resist, 'acid 5, cold 5, electricity 10, fire 10');
  assert.match(at(8).speed, /fly 30 ft\. \(good\)/);
  assert.equal(at(12).defenses.dr, '5/evil');
  // The Damage Reduction evolution adds 5 to the subtype's DR at 15th level.
  const dr = (lv) => eidolon('biped', unchained(lv), { subtype: 'angel', evolutions: [{ key: 'damage-reduction' }] });
  assert.equal(dr(15).defenses.dr, '10/evil');
  assert.equal(dr(20).defenses.dr, '10/evil');
  assert.equal(eidolon('biped', unchained(20), { subtype: 'agathion', evolutions: [{ key: 'damage-reduction' }] }).defenses.dr, '15/evil');
  assert.ok(warned(dr(12), /15th level/));
  assert.ok(!warned(dr(15), /pick what/));
  assert.ok(warned(eidolon('biped', unchained(15), { subtype: 'angel', evolutions: [{ key: 'damage-reduction' }, { key: 'damage-reduction' }] }), /taken only once/));
  const sixteen = at(16);
  assert.equal(sixteen.defenses.resist, 'electricity 10, fire 10');
  assert.match(sixteen.defenses.immune, /acid/);
  assert.match(sixteen.defenses.immune, /cold/);
  assert.ok(warned(eidolon('quadruped', unchained(1), { subtype: 'angel' }), /can only be biped/));
  assert.ok(warned(eidolon('biped', unchained(1, 'CE'), { subtype: 'angel' }), /won’t come when called/));
  assert.equal(eidolon('biped', unchained(8), { subtype: 'archon', subtypePicks: { ability: 'cha' } }).abilities.cha, 13);
  assert.equal(eidolon('biped', unchained(4), { subtype: 'archon' }).pool.size, 4); // +1 point at 4th level
});

test('alignment steps', () => {
  assert.ok(withinOneStep('NG', 'LG'));
  assert.ok(withinOneStep('N', 'CN'));
  assert.ok(!withinOneStep('LG', 'CG'));
  assert.ok(!withinOneStep('LG', 'N'));
});

test('evolutions check summoner level, base form, what they need and how often they can be taken', () => {
  assert.ok(warned(eidolon('biped', summoner(5), { evolutions: [{ key: 'pounce' }] }), /only for quadruped/));
  assert.ok(warned(eidolon('biped', summoner(3), { evolutions: [{ key: 'energy-attacks', choice: 'fire' }] }), /5th level/));
  assert.ok(warned(eidolon('quadruped', summoner(5), { evolutions: [{ key: 'sting' }] }), /needs the tail evolution/));
  assert.ok(warned(eidolon('biped', summoner(4), { evolutions: [{ key: 'improved-natural-armor' }, { key: 'improved-natural-armor' }] }), /can be taken 1 time/));
  assert.ok(!warned(eidolon('biped', summoner(5), { evolutions: [{ key: 'improved-natural-armor' }, { key: 'improved-natural-armor' }] }), /natural armor can/));
  assert.ok(warned(eidolon('biped', summoner(5), { evolutions: [{ key: 'ability-increase', choice: 'str' }, { key: 'ability-increase', choice: 'str' }] }), /one score 1 time/));
  assert.ok(warned(eidolon('biped', summoner(5), { evolutions: [{ key: 'skilled', choice: 'Stealth' }, { key: 'skilled', choice: 'Stealth' }] }), /different each time/));
  assert.ok(warned(eidolon('biped', unchained(5), { subtype: 'angel', evolutions: [{ key: 'bite' }] }), /isn’t open to angel/));
  assert.ok(warned(eidolon('biped', unchained(5), { subtype: 'demon', evolutions: [{ key: 'immunity', choice: 'fire' }] }), /7th level/));
});

test('an unchained subtype gives its base form\'s own evolutions, and Unchained sizes follow its book', () => {
  // An angel biped has a slam, not claws; a daemon serpentine has a sting with 10-ft. reach and no tail slap.
  const angel = eidolon('biped', unchained(1), { subtype: 'angel' });
  assert.deepEqual(angel.attacks.map((a) => a.name), ['slam']);
  assert.match(angel.speed, /^30 ft\./);
  const daemon = eidolon('serpentine', unchained(1), { subtype: 'daemon' });
  assert.deepEqual(daemon.attacks.map((a) => a.name), ['bite', 'sting']);
  assert.ok(daemon.attacks.every((a) => a.note === 'reach 10 ft.'));
  assert.equal(eidolon('biped', unchained(1), { subtype: 'azata' }).attacks.length, 0);
  // Large gives +4 Str and +2 Con to an unchained eidolon, +8 and +4 to the original.
  const big = (m, evo = [{ key: 'large' }]) => eidolon('biped', m, { subtype: 'devil', increases: [], evolutions: evo });
  assert.equal(big(unchained(8)).abilities.str - big(unchained(8), []).abilities.str, 4);
  assert.equal(big(summoner(8)).abilities.str - big(summoner(8), []).abilities.str, 8);
  // A Small unchained eidolon: -4 Str, +2 Dex, smaller claws.
  const small = eidolon('biped', unchained(1), { subtype: 'devil', increases: [], small: true });
  assert.equal(small.size, 'Small');
  assert.deepEqual([small.abilities.str, small.abilities.dex], [12, 14]);
  assert.match(small.attacks[0].damage, /^1d3/);
});

test('each evolution is taken once unless its text says otherwise, and its requirements are checked', () => {
  assert.ok(warned(eidolon('biped', summoner(5), { evolutions: [{ key: 'scent' }, { key: 'scent' }] }), /Scent can be taken only once/));
  assert.ok(!warned(eidolon('biped', summoner(5), { evolutions: [{ key: 'claws' }, { key: 'limbs', choice: 'arms' }, { key: 'claws' }] }), /only once/));
  assert.ok(warned(eidolon('biped', unchained(8), { subtype: 'angel', evolutions: [{ key: 'flight' }] }), /already has this from its subtype/));
  assert.ok(warned(eidolon('quadruped', unchained(1), { subtype: 'demon', evolutions: [{ key: 'pull', choice: 'bite' }] }), /reach of 10 feet/));
  assert.ok(warned(eidolon('biped', summoner(7), { evolutions: [{ key: 'poison', choice: 'sting' }] }), /no sting attack/));
  assert.ok(warned(eidolon('quadruped', summoner(9), { evolutions: [{ key: 'swallow-whole' }, { key: 'grab', choice: 'bite' }] }), /needs grab/) === false);
  assert.ok(warned(eidolon('biped', summoner(9), { evolutions: [{ key: 'swallow-whole' }, { key: 'grab', choice: 'claw' }] }), /needs grab tied to its bite/));
  assert.ok(warned(eidolon('biped', summoner(5), { evolutions: [{ key: 'flight' }, { key: 'flight-magic' }, { key: 'wing-buffet' }] }), /needs wings/));
});

test('evolutions change speed, resistance, attacks and size the way their text says', () => {
  const legs = eidolon('biped', summoner(4), { evolutions: [{ key: 'limbs', choice: 'legs' }] });
  assert.match(legs.speed, /^40 ft\./);
  assert.match(eidolon('serpentine', summoner(2), { evolutions: [{ key: 'climb' }] }).speed, /climb 40 ft\./);
  assert.equal(eidolon('biped', summoner(10), { evolutions: [{ key: 'resistance', choice: 'fire' }] }).defenses.resist, 'fire 15');
  const big = eidolon('biped', summoner(8), { evolutions: [{ key: 'large' }, { key: 'slam' }] });
  assert.equal(big.size, 'Large');
  assert.equal(big.reach, 10);
  assert.deepEqual(big.attacks.map((a) => a.damage.split(/[+-]/)[0]), ['1d6', '2d6']); // claws 1d6, slam 2d6 when Large
  const rake = eidolon('quadruped', summoner(4), { evolutions: [{ key: 'rake' }] });
  assert.ok(rake.attacks.some((a) => /rake/.test(a.name) && a.note));
  const breath = eidolon('biped', summoner(9), { evolutions: [{ key: 'breath-weapon', choice: 'fire' }, { key: 'breath-extra' }] });
  assert.ok(breath.abilityNotes.some((n) => /7d6 fire, Reflex DC \d+ half, 2\/day/.test(n)), breath.abilityNotes.join(' | '));
  assert.equal(eidolon('biped', summoner(9), { evolutions: [{ key: 'spell-resistance' }] }).defenses.sr, 20);
  const fire = eidolon('biped', summoner(5), { evolutions: [{ key: 'energy-attacks', choice: 'fire' }] });
  assert.match(fire.attacks[0].text, /plus 1d6 fire/);
});

test('an eidolon is sent back at negative hit points equal to its Con; an animal dies there', () => {
  const e = eidolon('biped', summoner(1), { hpCurrent: -13 });
  assert.equal(e.hp.status, 'sent back to its home plane');
  const wolf = (hp) => companionSheet({ kind: 'animal', base: 'wolf', name: 'W', hpCurrent: hp }, { classes: [{ id: 'pf1e:crb:classes/druid', levels: 1 }] });
  assert.equal(wolf(-3).hp.status, 'dying');
  assert.equal(wolf(-15).hp.status, 'dead');
  assert.equal(wolf(0).hp.status, 'disabled');
});

test('feats, conditions, size and barding change a companion’s numbers', () => {
  const druid = { classes: [{ id: 'pf1e:crb:classes/druid', levels: 3 }] };
  const plain = companionSheet({ kind: 'animal', base: 'dog', name: 'D' }, druid);
  const featured = companionSheet({ kind: 'animal', base: 'dog', name: 'D', feats: ['Skill Focus (Perception)', 'Weapon Focus (bite)', 'Improved Natural Attack (bite)'] }, druid);
  const skill = (s, n) => s.skills.find((k) => k.name === n).total;
  assert.equal(skill(featured, 'Perception') - skill(plain, 'Perception'), 3);
  assert.equal(featured.attacks[0].bonus - plain.attacks[0].bonus, 1);
  assert.match(featured.attacks[0].damage, /^1d6/); // a Small dog's 1d4 bite, one step up
  assert.equal(skill(plain, 'Stealth'), plain.mods.dex + 4); // Small: +4 Stealth
  const shaken = companionSheet({ kind: 'animal', base: 'dog', name: 'D', conditions: ['shaken'] }, druid);
  assert.equal(plain.attacks[0].bonus - shaken.attacks[0].bonus, 2);
  assert.equal(plain.saves.will - shaken.saves.will, 2);
  const barded = companionSheet({ kind: 'animal', base: 'dog', name: 'D', armor: { name: 'Studded leather barding', bonus: 3, maxDex: 5, check: -1 } }, druid);
  assert.equal(barded.ac.total - plain.ac.total, 3);
  assert.equal(skill(plain, 'Stealth') - skill(barded, 'Stealth'), 1);
});

test('the Core Rulebook animals match the book: a crocodile gains no natural armor at 4th, a deinonychus gains 2 claws', () => {
  assert.equal(ANIMAL_BY_KEY['crocodile-alligator'].adv.natural, undefined);
  assert.equal(ANIMAL_BY_KEY['dinosaur-deinonychus-velociraptor'].adv.attacks, '2 talons (1d8), bite (1d6), 2 claws (1d4)');
  const horse = companionSheet({ kind: 'animal', base: 'horse', name: 'H' }, { classes: [{ id: 'pf1e:crb:classes/druid', levels: 1 }] });
  assert.ok(horse.attacks.find((a) => /hooves/.test(a.name)).secondary);
});

test('limbs cap claws, pincers, slams, stings and tail slaps', () => {
  // A biped starts with claws, one pair of arms and one of legs: claws fit twice (arms and legs), not three times.
  assert.ok(!warned(eidolon('biped', summoner(5), { evolutions: [{ key: 'claws' }] }), /Claws can be taken/));
  assert.ok(warned(eidolon('biped', summoner(5), { evolutions: [{ key: 'claws' }, { key: 'claws' }] }), /Claws can be taken once for each pair of arms and one pair of legs \(2 here\)/));
  assert.ok(!warned(eidolon('biped', summoner(5), { evolutions: [{ key: 'limbs', choice: 'arms' }, { key: 'claws' }, { key: 'claws' }] }), /Claws can be taken/));
  assert.ok(warned(eidolon('biped', summoner(5), { evolutions: [{ key: 'slam' }, { key: 'slam' }] }), /Slam can be taken once for each pair of arms \(1 here\)/));
  // A serpentine eidolon has one tail, with its tail slap already.
  assert.ok(warned(eidolon('serpentine', summoner(5), { evolutions: [{ key: 'tail-slap' }] }), /Tail slap can be taken once for each tail/));
  assert.ok(!warned(eidolon('serpentine', summoner(5), { evolutions: [{ key: 'tail' }, { key: 'tail-slap' }] }), /Tail slap can be taken/));
});

test('an eidolon’s breath weapon, web and an agathion’s lay on hands get daily uses', () => {
  const e = eidolon('biped', summoner(9), { evolutions: [{ key: 'breath-weapon', choice: 'fire' }, { key: 'breath-extra' }], dailyUsed: { 'breath-weapon': 1 } });
  assert.deepEqual(e.daily, [{ key: 'breath-weapon', name: 'Breath weapon', max: 2, unit: 'uses', used: 1 }]);
  const ag = eidolon('biped', unchained(8), { subtype: 'agathion' });
  const loh = ag.daily.find((d) => d.key === 'lay-on-hands');
  assert.equal(loh.max, Math.floor(ag.hd / 2) + ag.mods.cha);
  assert.deepEqual(eidolon('biped', summoner(1)).daily, []);
});
