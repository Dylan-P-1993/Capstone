import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aOrAn, andList, countOf, featLabel, minusSigns, talentStats, tidyText, timeLeft, zeroLevelName } from '../../shared/pf1e/words.js';

test('a or an goes by the first letter', () => {
  assert.equal(aOrAn('arcane school'), 'an');
  assert.equal(aOrAn('bloodline'), 'a');
  assert.equal(aOrAn('Elf'), 'an');
});

test('feat names come out the way the books write them', () => {
  assert.equal(featLabel('pf1e:crb:feats/skill-focus'), 'Skill Focus');
  assert.equal(featLabel('pf1e:crb:feats/spell-focus-of-the-arcane'), 'Spell Focus of the Arcane');
});

test('counts are singular for 1', () => {
  assert.equal(countOf(1, 'rounds'), '1 round');
  assert.equal(countOf(3, 'rounds'), '3 rounds');
  assert.equal(countOf(1, 'points of burn'), '1 point of burn');
  assert.equal(countOf(1, 'ki points'), '1 ki point');
  assert.equal(countOf(0, 'uses'), '0 uses');
});

test('names join with commas and "and"', () => {
  assert.equal(andList(['Ana']), 'Ana');
  assert.equal(andList(['Ana', 'Bo']), 'Ana and Bo');
  assert.equal(andList(['Ana', 'Bo', 'Cy']), 'Ana, Bo and Cy');
});

test('stat blocks get real minus signs, but ranges stay', () => {
  assert.equal(minusSigns('Fort +3, Ref +2, Will -1'), 'Fort +3, Ref +2, Will −1');
  assert.equal(minusSigns('short sword +2 (1d4/19-20)'), 'short sword +2 (1d4/19-20)');
});

test('text from HTML loses the spaces left before commas', () => {
  assert.equal(tidyText('dispel magic , fly , haste ( 2 )'), 'dispel magic, fly, haste (2)');
});

test('a wild talent stat line splits off its description', () => {
  const text = 'Element(s) fire; Type substance infusion; Level 1; Burn 1 Associated Blasts blue flame, fire, magma Saving Throw Reflex negates Your kinetic blast ignites your foes.';
  const r = talentStats(text);
  assert.deepEqual(r.stats, [['Element', 'fire'], ['Type', 'substance infusion'], ['Level', '1'], ['Burn', '1'], ['Blasts', 'blue flame, fire, magma'], ['Save', 'Reflex negates']]);
  assert.equal(text.slice(r.at), 'Your kinetic blast ignites your foes.');
  const util = 'Element(s) fire; Type utility (Su); Level 2; Burn — Prerequisite(s) burning infusion Over time, your burning infusion sears.';
  const u = talentStats(util);
  assert.deepEqual(u.stats.slice(3), [['Burn', '—'], ['Prerequisites', 'burning infusion']]);
  assert.equal(util.slice(u.at), 'Over time, your burning infusion sears.');
  const none = talentStats('Element(s) earth; Type form infusion; Level 6; Burn 4 Saving Throw none You infuse the ground.');
  assert.deepEqual(none.stats.at(-1), ['Save', 'none']);
  assert.equal(talentStats('At 1st level, a kineticist gains a blast.'), null);
});

test('0-level spells go by what each class calls them', () => {
  assert.equal(zeroLevelName('pf1e:crb:classes/cleric'), 'Orisons');
  assert.equal(zeroLevelName('pf1e:acg:classes/shaman'), 'Orisons');
  assert.equal(zeroLevelName('pf1e:oa:classes/psychic'), 'Knacks');
  assert.equal(zeroLevelName('pf1e:crb:classes/wizard'), 'Cantrips');
});

test('rounds left read as minutes and hours once they get long', () => {
  assert.equal(timeLeft(1), '1 round');
  assert.equal(timeLeft(9), '9 rounds');
  assert.equal(timeLeft(10), '1 minute');
  assert.equal(timeLeft(35), '4 minutes');
  assert.equal(timeLeft(2400), '4 hours');
  assert.equal(timeLeft(800), '1 hour 20 minutes');
});
