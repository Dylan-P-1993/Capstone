import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeCharacter } from '../../shared/pf1e/character.js';
import { classFeatures } from '../../shared/pf1e/classFeatures.js';
import { featureKey } from '../../shared/pf1e/archetypes.js';
import { bonusFeatLevels } from '../../shared/pf1e/build.js';
import { readFeature } from '../../shared/pf1e/featureEffects.js';
import { classFeatureList, featureNameKey } from '../src/lib/classFeatureText.js';

const human = { raceId: 'pf1e:crb:races/humans', racialBonus: 'str', abilities: { str: 14, dex: 14, con: 12, int: 14, wis: 14, cha: 14 } };
const cls = (id, levels, more = {}) => ({
  id, name: id.split('/').pop(), levels, hitDie: 'd10', bab: 'full', saves: { fortitude: 'good' }, classSkills: [], skillRanksPerLevel: 4, ...more,
});
const sheet = (classes, more = {}) => computeCharacter({ ...human, classes, ...more });
const skill = (s, n) => s.skills.find((k) => k.name === n).total;
const LEATHER = { name: 'Leather', category: 'armor', armorBonus: 2, maxDex: 6, armorCheck: 0, equipped: true };
const FULL_PLATE = { name: 'Full plate', category: 'armor', armorBonus: 9, maxDex: 1, armorCheck: -6, equipped: true };
const BUCKLER = { name: 'Buckler', category: 'shield', armorBonus: 1, armorCheck: -1, equipped: true };
const RAPIER = { name: 'Rapier', category: 'weapon', damageDice: '1d6', crit: '18–20/×2', equipped: true };

test('other classes’ features are written by feature, and an archetype takes one away', () => {
  assert.match(classFeatures('pf1e:uc:classes/samurai', 5).notes.find(([, t]) => /^Challenge/.test(t))[1], /\+5 damage/);
  assert.equal(classFeatures('pf1e:uc:classes/ninja', 4).uncannyDodge, true);
  assert.equal(classFeatures('pf1e:uc:classes/ninja', 4, [featureKey('uncanny dodge')]).uncannyDodge, undefined);
  assert.equal(classFeatures('pf1e:uc:classes/ninja', 3).uncannyDodge, undefined);
  assert.equal(classFeatures('pf1e:apg:classes/summoner', 5), null);
});

test('inquisitor: stern gaze and cunning initiative', () => {
  const plain = sheet([cls('pf1e:crb:classes/fighter', 6)]);
  const inq = sheet([cls('pf1e:apg:classes/inquisitor', 6)]);
  assert.equal(inq.initiative, plain.initiative + 2); // Wis 14
  assert.equal(skill(inq, 'Intimidate'), skill(plain, 'Intimidate') + 3);
  assert.equal(skill(inq, 'Sense Motive'), skill(plain, 'Sense Motive') + 3);
});

test('bonuses that need light or no armor', () => {
  const brawler = [cls('pf1e:acg:classes/brawler', 9)];
  const light = sheet(brawler, { items: [LEATHER] });
  const heavy = sheet(brawler, { items: [FULL_PLATE] });
  assert.equal(light.ac.total, 10 + 2 + 2 + 2); // leather, Dex, AC bonus +2 at 9th
  assert.equal(light.cmd - heavy.cmd, 2 + 2); // the dodge bonus and Dex, which full plate doesn't take from CMD
  const duelist = sheet([cls('pf1e:crb:classes/fighter', 5), cls('pf1e:crb:classes/duelist', 4)], { items: [RAPIER] });
  const fighter = sheet([cls('pf1e:crb:classes/fighter', 9)], { items: [RAPIER] });
  assert.equal(duelist.ac.total - fighter.ac.total, 2); // canny defense: Int 14 is +2, capped at 4 levels
  assert.equal(duelist.initiative - fighter.initiative, 2);
  // A shield turns off canny defense (+2 AC) and grace (+2 Reflex), and adds its own +1.
  const shielded = sheet([cls('pf1e:crb:classes/fighter', 5), cls('pf1e:crb:classes/duelist', 4)], { items: [RAPIER, BUCKLER] });
  assert.equal(duelist.ac.total - shielded.ac.total, 2 - 1);
  assert.equal(duelist.saves.reflex - shielded.saves.reflex, 2);
});

test('swashbuckler weapon training, unchained monk, dragon disciple and damage reduction', () => {
  const swash = sheet([cls('pf1e:acg:classes/swashbuckler', 9)], { items: [RAPIER] });
  const fighter = sheet([cls('pf1e:crb:classes/fighter', 9)], { items: [RAPIER] });
  assert.equal(swash.attacks[0].bonus - fighter.attacks[0].bonus, 2);
  const monk = sheet([cls('pf1e:pu:classes/monk-unchained', 8)]);
  assert.equal(monk.ac.total, 10 + 2 + 2 + 2); // Dex, Wis and +2 at 8th
  assert.equal(monk.speed, 30 + 20);
  assert.match(monk.attacks.find((a) => a.name === 'Unarmed strike').damage, /^1d10/);
  const dd = sheet([cls('pf1e:crb:classes/sorcerer', 6), cls('pf1e:crb:classes/dragon-disciple', 9)]);
  assert.equal(dd.abilities.str.score, 16 + 4);
  assert.equal(dd.abilities.con.score, 12 + 2);
  assert.equal(dd.ac.total - dd.ac.touch, 3); // natural armor +3
  assert.ok(dd.otherSpeeds.includes('fly 60 ft.'));
  assert.equal(sheet([cls('pf1e:acg:classes/bloodrager', 13)]).defenses.dr, '3/—');
  assert.equal(sheet([cls('pf1e:crb:classes/barbarian', 10)]).defenses.dr, '2/—');
});

test('bonus feats from teamwork, bloodline and classes whose table lists them once', () => {
  const feats = (id, names) => bonusFeatLevels({ progression: { features: names.map(([level, name]) => ({ level, name })) } }, id);
  assert.deepEqual(feats('pf1e:crb:classes/sorcerer', [[7, 'Bloodline feat'], [13, 'Bloodline feat']]), [7, 13]);
  assert.deepEqual(feats('pf1e:apg:classes/inquisitor', [[3, 'Teamwork feat'], [6, 'Teamwork feat']]), [3, 6]);
  assert.deepEqual(feats('pf1e:crb:classes/eldritch-knight', [[1, 'Bonus combat feat']]), [1]);
  assert.deepEqual(feats('pf1e:acg:classes/brawler', [[2, 'Bonus Feats']]), [2, 5, 8, 11, 14, 17, 20]);
});

test('a class’s own features are read from its entries or its page', () => {
  assert.equal(featureNameKey('Challenge 1/day'), 'challenge');
  assert.equal(featureNameKey('2nd inspiring command'), 'inspiring command');
  assert.equal(featureNameKey('Blindsense 30 ft.'), 'blindsense');
  const page = {
    id: 'pf1e:uc:classes/samurai',
    data: { progression: { features: [{ level: 1, name: 'Challenge 1/day' }, { level: 4, name: 'Challenge 2/day' }, { level: 3, name: 'Weapon expertise' }, { level: 1, name: 'Order' }] } },
    body_html: '<h3>Class Features</h3><h4>Challenge</h4><p>Once per day, a samurai can challenge a foe.</p>'
      + '<h4>Order</h4><p>At 1st level, a samurai pledges himself to an order.</p><h5>Edicts</h5><p>Options to pick.</p>'
      + '<h3>Samurai Orders</h3><h4>Weapon Expertise</h4><p>Not this one.</p><h2>Archetypes</h2>',
  };
  const entries = [{ id: 'pf1e:uc:class-features/samurai/weapon-expertise', name: 'Weapon Expertise', body_html: '<p>At 3rd level, a samurai gains expertise.</p>' }];
  assert.deepEqual(classFeatureList(page, entries), [
    { name: 'Challenge', level: 1, text: 'Once per day, a samurai can challenge a foe.' },
    { name: 'Weapon Expertise', level: 3, text: 'At 3rd level, a samurai gains expertise.', id: entries[0].id },
    { name: 'Order', level: 1, text: 'At 1st level, a samurai pledges himself to an order.' },
  ]);
});

test('the sheet works out each class ability’s text, leaving out ones an archetype replaced', () => {
  const challenge = 'The samurai’s melee attacks deal extra damage equal to the samurai’s level. He can use this ability once per day at 1st level, plus one additional time per day for every three levels beyond 1st.';
  const fx = (text, name) => {
    const { lines, vals } = readFeature(text, name);
    return { lines, vals };
  };
  const samurai = cls('pf1e:uc:classes/samurai', 7, {
    features: [
      { name: 'Challenge', level: 1, fx: fx(challenge, 'Challenge') },
      { name: 'Mount', level: 1, fx: fx('A samurai gains a loyal steed.', 'Mount') },
      { name: 'Greater Resolve', level: 9, fx: fx('Not yet.', 'Greater Resolve') },
    ],
    archetypes: [{ id: 'a', name: 'Sword Saint', features: [{ name: 'Iaijutsu Strike', level: 1, replaces: ['mount'] }] }],
  });
  const s = sheet([samurai], { choices: { archetypes: { [samurai.id]: ['a'] } } });
  assert.deepEqual(s.classAbilities.map((f) => f.name), ['Challenge']);
  assert.match(s.classAbilities[0].text, /extra damage equal to 7\. He can use this ability 3 times per day/);
});
