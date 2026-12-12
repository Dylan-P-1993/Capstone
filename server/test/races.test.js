import { test } from 'node:test';
import assert from 'node:assert/strict';
import { raceFromEntry, singularRace, applyRace } from '../../shared/pf1e/races.js';
import { computeCharacter } from '../../shared/pf1e/character.js';

// Shaped like the racial traits section of an Advanced Race Guide entry.
const CATFOLK_HTML = '<p>Intro.</p><h3>Catfolk Racial Traits</h3>'
  + '<h4>+2 Dexterity, +2 Charisma, -2 Wisdom</h4><p>Agile, but often lack common sense.</p>'
  + '<h4>Medium</h4><p>Catfolk are Medium creatures.</p>'
  + '<h4>Normal Speed</h4><p>Catfolk have a base speed of 30 feet.</p>'
  + '<h4>Natural Hunter</h4><p>Catfolk receive a +2 racial bonus on Perception, Stealth, and Survival checks.</p>'
  + '<h4>Sprinter</h4><p>They gain a +2 racial bonus on Acrobatics checks made to jump.</p>'
  + '<h3>Alternate Racial Traits</h3><h4>+4 Strength</h4><p>Not a real trait.</p>';

const GOBLIN_HTML = '<h3>Goblin Racial Traits</h3>'
  + '<h4>+4 Dexterity, &ndash;2 Strength, &ndash;2 Charisma</h4><p>Fast but weak.</p>'
  + '<h4>Small</h4><p>Goblins are Small creatures.</p>'
  + '<h4>Fortunate</h4><p>They gain a +2 racial bonus on all saving throws.</p>';

test('reads ability changes, size, speed and simple skill bonuses', () => {
  const race = raceFromEntry({ name: 'Catfolk', body_html: CATFOLK_HTML });
  assert.deepEqual(race.abilities, { dex: 2, cha: 2, wis: -2 });
  assert.equal(race.size, 'Medium');
  assert.equal(race.speed, 30);
  assert.deepEqual(race.skills, { Perception: 2, Stealth: 2, Survival: 2 });
});

test('skips bonuses with conditions and anything after the racial traits', () => {
  const race = raceFromEntry({ name: 'Catfolk', body_html: CATFOLK_HTML });
  assert.equal(race.skills.Acrobatics, undefined);
  assert.equal(race.abilities.str, undefined);
});

test('dash codes, Small size, save bonuses and a missing speed', () => {
  const race = raceFromEntry({ name: 'Goblins', body_html: GOBLIN_HTML });
  assert.equal(race.name, 'Goblin');
  assert.deepEqual(race.abilities, { dex: 4, str: -2, cha: -2 });
  assert.equal(race.size, 'Small');
  assert.equal(race.speed, 20);
  assert.deepEqual(race.saves, { fortitude: 2, reflex: 2, will: 2 });
});

test('an entry without racial traits gives nothing', () => {
  assert.equal(raceFromEntry({ name: 'Allip', body_html: '<p>A monster.</p>' }), null);
});

test('race names', () => {
  assert.equal(singularRace('Tengus'), 'Tengu');
  assert.equal(singularRace('Gillmen'), 'Gillman');
  assert.equal(singularRace('Catfolk'), 'Catfolk');
  assert.equal(singularRace('Strix'), 'Strix');
});

test('the character math uses a race passed in', () => {
  const goblin = raceFromEntry({ name: 'Goblins', body_html: GOBLIN_HTML });
  assert.deepEqual(applyRace(goblin, { str: 10, dex: 14, cha: 10 }), { str: 8, dex: 18, cha: 8 });
  const sheet = computeCharacter({
    raceId: 'pf1e:arg:races/goblins',
    race: goblin,
    abilities: { str: 10, dex: 14, con: 12, int: 10, wis: 10, cha: 10 },
    classes: [{ name: 'Rogue', levels: 1, hitDie: 'd8', bab: '3/4', saves: { reflex: 'good' }, skillRanksPerLevel: 8 }],
  });
  assert.equal(sheet.race, 'Goblin');
  assert.equal(sheet.ac.total, 10 + 4 + 1); // Dex 18 and Small size
  assert.equal(sheet.saves.reflex, 2 + 4 + 2); // good save, Dex, Fortunate
  assert.equal(sheet.speed, 20);
});
