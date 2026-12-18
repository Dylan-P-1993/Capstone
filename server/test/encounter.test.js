import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encounterDifficulty, encounterCr, averagePartyLevel } from '../../shared/pf1e/encounter.js';
import { roundsIn } from '../../shared/pf1e/magic.js';
import { spellTableFromHtml } from '../../shared/pf1e/spellTable.js';

test('adds up monster XP into a CR', () => {
  assert.equal(encounterCr(135 * 4), '1');
  assert.equal(encounterCr(1600 + 1200), '6');
  assert.equal(encounterCr(10), null);
});

test('party level goes down for small parties and up for big ones', () => {
  assert.equal(averagePartyLevel([3, 3, 3, 3]), 3);
  assert.equal(averagePartyLevel([3, 3]), 2);
  assert.equal(averagePartyLevel([3, 3, 3, 3, 3, 3]), 4);
});

test('names how hard a fight is against the party level', () => {
  assert.equal(encounterDifficulty([800], [3, 3, 3, 3]).difficulty, 'Average');
  assert.equal(encounterDifficulty([1600], [3, 3, 3, 3]).difficulty, 'Hard');
  assert.equal(encounterDifficulty([135], [5, 5, 5, 5]).difficulty, 'Very easy');
  assert.equal(encounterDifficulty([1600], []).difficulty, null);
});

test('turns durations into rounds of 6 seconds', () => {
  assert.equal(roundsIn('1 minute'), 10);
  assert.equal(roundsIn('3 rounds'), 3);
  assert.equal(roundsIn('2 hours'), 1200);
  assert.equal(roundsIn('until discharged'), null);
});

test('reads a spells-per-day table from a class page', () => {
  const head = '<tr><th>Level</th><th>BAB</th><th>Special</th><th>1st</th><th>2nd</th><th>3rd</th><th>4th</th></tr>';
  const rows = Array.from({ length: 20 }, (_, i) => `<tr><td>${i + 1}${['st', 'nd', 'rd'][i] || 'th'}</td><td>+0</td><td>&nbsp;</td><td>${i + 1}</td><td>&mdash;</td><td>—</td><td>—</td></tr>`);
  const t = spellTableFromHtml(`<table><caption>Spells per Day</caption>${head}${rows.join('')}</table>`);
  assert.deepEqual(t[1], ['1', '—', '—', '—']);
  assert.deepEqual(t[20], ['20', '—', '—', '—']);
  assert.equal(spellTableFromHtml('<p>No table</p>'), null);
});

test('XP for a CR, and the fights that suit a party level', async () => {
  const { xpForCr, difficultyTable } = await import('../../shared/pf1e/encounter.js');
  assert.equal(xpForCr('1/2'), 200);
  assert.equal(xpForCr('30'), 9830400);
  assert.equal(xpForCr('nonsense'), 0);
  assert.deepEqual(difficultyTable(4).map((d) => `${d.difficulty} ${d.cr} ${d.xp}`),
    ['Easy 3 800', 'Average 4 1200', 'Challenging 5 1600', 'Hard 6 2400', 'Epic 7 3200']);
  assert.equal(difficultyTable(1)[0].cr, '1/2');
});
