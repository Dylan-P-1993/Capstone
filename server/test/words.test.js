import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aOrAn, andList, countOf, featLabel, minusSigns, tidyText } from '../../shared/pf1e/words.js';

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
