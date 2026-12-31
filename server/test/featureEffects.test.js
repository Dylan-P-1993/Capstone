import { test } from 'node:test';
import assert from 'node:assert/strict';
import { featureAt, numbersOnly, readFeature, valueAt } from '../../shared/pf1e/featureEffects.js';
import { computeCharacter } from '../../shared/pf1e/character.js';

const mods = { str: 3, dex: 2, con: 1, int: 0, wis: 1, cha: 2 };

test('dice grow with level, up to their cap', () => {
  const fx = readFeature('A sword saint can perform an iaijutsu strike. If he hits, his attack deals an additional +1d6 points of damage. This bonus damage increases by an additional +1d6 at 3rd level and every two levels thereafter to a maximum of +10d6 damage at 19th level. This ability replaces a samurai’s mount.');
  assert.match(featureAt(fx, 1, mods).text, /additional \+1d6 points/);
  assert.match(featureAt(fx, 5, mods).text, /additional \+3d6 points/);
  assert.match(featureAt(fx, 20, mods).text, /additional \+10d6 points/);
  assert.doesNotMatch(featureAt(fx, 5, mods).text, /replaces|every two levels/);
});

test('save DCs and uses per day are worked out', () => {
  const fx = readFeature('At 5th level, all foes within 30 feet must succeed at a Will save (DC 10 + 1/2 the sword saint’s class level + the sword saint’s Cha modifier) or become shaken. She can use this ability a number of times per day equal to 3 + her Charisma modifier.');
  const r = featureAt(fx, 6, mods);
  assert.match(r.text, /Will save \(DC 15\)/);
  assert.match(r.text, /equal to 5\./);
});

test('growth written in other orders, die sizes and penalties', () => {
  const bomb = readFeature('The bomb deals 1d6 points of damage. At 5th level and every 2 levels thereafter, the bomb’s damage increases by 1d6, to a maximum of 9d6 points of damage at 19th level.');
  assert.match(featureAt(bomb, 10).text, /deals 4d6 points/);
  const bleed = readFeature('At 4th level, the target also takes 1d4 points of bleed damage. At 8th level, the bleed damage increases to 1d6 points; at 12th level, the bleed damage increases to 1d8 points.');
  assert.match(featureAt(bleed, 12).text, /1d8 points of bleed/);
  const per = readFeature('In addition, she gains a +1 bonus on damage rolls with improvised weapons for every three levels beyond 3rd.');
  assert.equal(featureAt(per, 9).text, 'In addition, she gains a +2 bonus on damage rolls with improvised weapons.');
  const uses = readFeature('Once per day, you can gain a glimpse into your future. At 5th level, and every four levels thereafter, you can use this ability one additional time per day.');
  assert.match(featureAt(uses, 9).text, /^3 times per day/);
  const challenge = readFeature('The samurai can use this ability once per day at 1st level, plus one additional time per day for every three levels beyond 1st, to a maximum of seven times per day at 19th level.');
  assert.equal(featureAt(challenge, 7).text, 'The samurai can use this ability 3 times per day.');
  assert.equal(featureAt(challenge, 20).text, 'The samurai can use this ability 7 times per day.');
  const tactician = readFeature('The cavalier can use this ability once per day at 1st level, plus one additional time per day at 5th level and for every 5 levels thereafter.');
  assert.equal(featureAt(tactician, 1).text, 'The cavalier can use this ability once per day.');
  assert.equal(featureAt(tactician, 10).text, 'The cavalier can use this ability 3 times per day.');
  const banner = readFeature('Allies receive a +2 morale bonus on saving throws against fear and a +1 morale bonus on attack rolls made as part of a charge. At 10th level, and every five levels thereafter, these bonuses increase by +1.');
  assert.equal(featureAt(banner, 15).text, 'Allies receive a +4 morale bonus on saving throws against fear and a +3 morale bonus on attack rolls made as part of a charge.');
  const call = readFeature('A shadowdancer can use this ability once per day at 4th level, plus one additional time per day for every two levels attained beyond 4th (2/day at 6th level, 3/day at 8th level, and 4/day at 10th level).');
  assert.equal(featureAt(call, 8).text, 'A shadowdancer can use this ability 3 times per day.');
  const strike = readFeature('The damage is 1d6 at 4th level, and increases by 1d6 for every 2 levels thereafter (to a maximum of 9d6 at 20th level).');
  assert.equal(featureAt(strike, 10).text, 'The damage is 4d6.');
  assert.equal(featureAt(readFeature('Allies keep it for 3 rounds plus 1 round for every two levels the cavalier possesses.'), 10).text, 'Allies keep it for 3 rounds plus 5 rounds.');
  assert.equal(featureAt(readFeature('Once per day, the skald can take 20.'), 7).text, 'Once per day, the skald can take 20.');
  // Growth it can't follow keeps the book's words rather than a wrong number.
  const odd = 'It deals 1d6 damage, rising with every odd level beyond 3rd.';
  assert.equal(featureAt(readFeature(odd), 9).text, odd);
  assert.match(featureAt(readFeature('At 3rd level, and every 2 levels thereafter, the power of this ability increases by one spell level. He can use it a number of times per day equal to 3 + his Charisma modifier.'), 9, { cha: 2 }).text, /equal to 5\./);
  // Only your own level counts: "equal to the spell’s level" stays as written.
  assert.match(featureAt(readFeature('The target gains fast healing 2 for a number of rounds equal to the spell’s level.'), 9).text, /the spell’s level/);
});

test('bonuses that always apply go on the sheet; ones that apply sometimes don’t', () => {
  const always = readFeature('At 2nd level, a tactician gains a +1 bonus on initiative checks. This bonus increases by +1 for every four levels after 2nd level (to a maximum of +5 at 18th level).');
  assert.deepEqual(featureAt(always, 1).bonuses, []);
  assert.deepEqual(featureAt(always, 10).bonuses, [{ stat: 'initiative', type: 'untyped', value: 3 }]);
  assert.deepEqual(featureAt(always, 20).bonuses[0].value, 5);
  const both = readFeature('He gains a +1 bonus on Perception checks and Will saves.');
  assert.deepEqual(featureAt(both, 3).bonuses.map((b) => b.stat), ['skill:Perception', 'will']);
  assert.deepEqual(featureAt(readFeature('She gains a +2 bonus on saving throws against disease.'), 5).bonuses, []);
  assert.deepEqual(featureAt(readFeature('When raging, he gains a +2 bonus on Will saves.'), 5).bonuses, []);
  // Option lists only give what's picked.
  assert.deepEqual(readFeature('Recluse’s Stride: Your base speed increases by 10 feet.', 'Revelations').stats, []);
  assert.deepEqual(featureAt(readFeature('Her base speed increases by 10 feet.'), 3).bonuses, [{ stat: 'speed', type: 'untyped', value: 10 }]);
  assert.deepEqual(featureAt(readFeature('At 6th level, she gains DR 2/cold iron.'), 6).bonuses, [{ stat: 'dr', type: 'cold iron', value: 2 }]);
});

test('class skills, skill ranks, bonus feats and fewer spells', () => {
  const fx = readFeature('A gulch gunner adds Disable Device, Escape Artist, and Knowledge (dungeoneering) to her list of class skills and removes Knowledge (local), Ride, and Swim from her list of class skills.');
  assert.deepEqual(fx.classSkills, { add: ['Disable Device', 'Escape Artist', 'Knowledge (dungeoneering)'], remove: ['Knowledge (local)', 'Ride', 'Swim'], set: null });
  assert.equal(readFeature('A scout gains a number of skill ranks equal to 6 + his Intelligence modifier at each level.').ranks, 6);
  assert.equal(featureAt(readFeature('She gains a bonus feat at 1st level and every 6 levels thereafter.'), 13).bonusFeats, 3);
  assert.equal(readFeature('He receives one fewer spell per day of each level than normal.').fewerSpells, true);
  assert.deepEqual(featureAt(readFeature('At 1st level, he gains Dodge as a bonus feat.'), 1).featNames, ['Dodge']);
  assert.equal(numbersOnly(readFeature('A pretty flourish with no numbers.')), null);
  assert.equal(numbersOnly(fx).lines, undefined);
});

test('formulas', () => {
  assert.equal(valueAt({ c: 1, steps: [{ at: 5, every: 4, by: 1 }], max: 4 }, 13), 4);
  assert.equal(valueAt({ c: 0, lv: [1, 2], min: 1 }, 1), 1);
  assert.equal(valueAt({ c: 3, ab: 'cha' }, 1, { cha: 4 }), 7);
});

test('the sheet uses archetype features: class skills, bonuses, feat slots and worked-out text', () => {
  const tactics = readFeature('At 2nd level, a tactician gains a +1 bonus on initiative checks. This bonus increases by +1 for every four levels after 2nd level (to a maximum of +5 at 18th level).');
  const scout = readFeature('A scout adds Stealth to his list of class skills and gains a +2 bonus on Perception checks.');
  const feat = readFeature('At 1st level, he gains a bonus feat.');
  const arch = { id: 'x', name: 'Tactician', features: [
    { name: 'Tactical Awareness', level: 2, replaces: ['bravery'], fx: tactics },
    { name: 'Scouting', level: 1, replaces: [], fx: scout },
    { name: 'Drill', level: 1, replaces: [], fx: feat },
  ] };
  const fighter = { id: 'pf1e:crb:classes/fighter', name: 'Fighter', levels: 6, hitDie: 'd10', bab: 'full', saves: { fortitude: 'good' },
    classSkills: ['Climb', 'Perception'], skillRanksPerLevel: 2, archetypes: [arch] };
  const base = { raceId: 'pf1e:crb:races/humans', racialBonus: 'str', abilities: { str: 14, dex: 14, con: 12, int: 10, wis: 10, cha: 10 }, skills: { Stealth: 2, Perception: 1 } };
  const plain = computeCharacter({ ...base, classes: [fighter] });
  const took = computeCharacter({ ...base, classes: [fighter], choices: { archetypes: { [fighter.id]: ['x'] } } });
  assert.equal(took.initiative, plain.initiative + 2);
  const skill = (s, n) => s.skills.find((k) => k.name === n);
  assert.equal(skill(took, 'Stealth').total, skill(plain, 'Stealth').total + 3);
  assert.equal(skill(took, 'Perception').total, skill(plain, 'Perception').total + 2);
  assert.equal(took.featSlots.available, plain.featSlots.available + 1);
  const { numbers, ...tactical } = took.archetypeFeatures.find((f) => f.name === 'Tactical Awareness');
  assert.deepEqual(tactical,
    { classId: fighter.id, archetype: 'Tactician', name: 'Tactical Awareness', level: 2, text: 'At 2nd level, a tactician gains a +2 bonus on initiative checks.' });
  // The +2 in the text can be right-clicked for its math.
  assert.equal(tactical.text.slice(numbers[0].at, numbers[0].at + numbers[0].len), '+2');
  assert.equal(numbers[0].math.total, 2);
});

test('growth read from class options: levels you possess, named levels, and each clause its own number', () => {
  // "+1 for every five wizard levels you possess": +1 at 5th, 10th, 15th and 20th.
  const smile = readFeature('You gain a +2 enhancement bonus on Bluff, Diplomacy, and Intimidate skill checks. This bonus increases by +1 for every five wizard levels you possess, up to a maximum of +6 at 20th level.');
  assert.deepEqual([4, 5, 10, 20].map((l) => featureAt(smile, l).bonuses[0].value), [2, 3, 4, 6]);
  const iron = readFeature('You gain a +1 bonus on Fortitude saves. At 7th level, and again at 14th level, this bonus increases by +1.');
  assert.deepEqual([1, 7, 14].map((l) => featureAt(iron, l).bonuses[0].value), [1, 2, 3]);
  const skin = readFeature('At 3rd level, you gain cold resistance 5 and a +1 natural armor bonus to AC. At 9th level, your cold resistance increases to 10 and natural armor bonus increases to +2. At 15th level, your natural armor bonus increases to +4.');
  assert.match(featureAt(skin, 9).text, /cold resistance 10 and a \+2 natural armor/);
  assert.match(featureAt(skin, 15).text, /cold resistance 10 and a \+4 natural armor/);
  assert.deepEqual(featureAt(skin, 15).bonuses, [{ stat: 'resist:cold', type: 'untyped', value: 10 }]);
});

test('picks and other creatures’ numbers stay off the sheet; class skills and bonus combat feats count', () => {
  // The player picks the energy, so none is added.
  assert.deepEqual(readFeature('She is surrounded by a nimbus, granting her resistance 5 to cold, electricity, or fire, respectively.').stats, []);
  assert.deepEqual(readFeature('When you summon a horse, the creature\'s land speed is increased by 10 feet.').stats, []);
  assert.deepEqual(readFeature('In addition, you treat Knowledge (nature) as a class skill.').classSkills.add, ['Knowledge (nature)']);
  assert.deepEqual(readFeature('An order of the cockatrice cavalier adds Appraise (Int) and Perform (Cha) to his list of class skills.').classSkills.add, ['Appraise', 'Perform']);
  // "Knowledge (any one)" is the player's pick.
  assert.deepEqual(readFeature('You add Knowledge (any one) to your list of class skills.').classSkills?.add || [], []);
  assert.deepEqual(readFeature('A rogue that selects this talent gains a bonus combat feat.').bonusFeats, [{ at: 1 }]);
});
