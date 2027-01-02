// A shaman's spirit magic: each spirit's spells read from its text, found in the library, and counted once a day per level.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spiritMagicIn } from '../src/lib/classOptions.js';
import { spellKey } from '../src/lib/spiritMagic.js';
import { SPELL_LISTS } from '../src/db/spellLists.js';
import { readRuleBatches, CLASS_OPTIONS_FILE, EXTRA_FILES, RULES_FILE } from '../src/db/seedRules.js';
import { computeCharacter } from '../../shared/pf1e/character.js';

const SHAMAN = 'pf1e:acg:classes/shaman';

test('a spirit lists one spell a level, with limits and book initials read off', () => {
  const text = '<p><b>Spirit Magic Spells</b> tar pool UC (1st), elemental touch (cold only) (2nd), summon monster V (fire elementals only, 5th), mass icy prison (9th).</p><h2>Hexes</h2>';
  assert.deepEqual(spiritMagicIn(text), [
    { level: 1, name: 'tar pool' }, { level: 2, name: 'elemental touch', note: 'cold only' },
    { level: 5, name: 'summon monster V', note: 'fire elementals only' }, { level: 9, name: 'mass icy prison' },
  ]);
  assert.deepEqual(spiritMagicIn('<p>No list here.</p>'), []);
});

test('spells are found however their name is written', () => {
  assert.equal(spellKey('mass bull\'s strength'), spellKey('Bull’s Strength, Mass'));
  assert.equal(spellKey('repel metal and stone'), spellKey('Repel Metal or Stone'));
  assert.notEqual(spellKey('restoration'), spellKey('Restoration, Lesser'));
});

test('every spirit’s nine spells, and every spell added to a class list, are in the library', async () => {
  const entries = new Map();
  for (const file of [RULES_FILE, CLASS_OPTIONS_FILE, ...EXTRA_FILES()]) {
    for await (const batch of readRuleBatches(file)) for (const r of batch) if (r.kind === 'spell' || /shaman-spirits?\//.test(r.id)) entries.set(r.id, r);
  }
  const spells = [...entries.values()].filter((r) => r.kind === 'spell');
  const keys = new Set(spells.map((r) => spellKey(r.name)));
  const spirits = [...entries.values()].filter((r) => /class-features\/shaman-spirit\/|class-options\/shaman-spirits\//.test(r.id));
  assert.equal(spirits.length, 17);
  for (const s of spirits) {
    const list = spiritMagicIn(s.bodyHtml);
    assert.deepEqual(list.map((x) => x.level), [1, 2, 3, 4, 5, 6, 7, 8, 9], s.name);
    for (const x of list) assert.ok(keys.has(spellKey(x.name)), `${s.name}: ${x.name}`);
  }
  const names = new Set(spells.map((r) => r.name.toLowerCase()));
  const listed = [...Object.values(SPELL_LISTS.add).flatMap((levels) => Object.values(levels).flat()), ...Object.keys(SPELL_LISTS.set)];
  for (const n of listed) assert.ok(names.has(n.toLowerCase()), n);
  // The unchained summoner has its own list, with spells at every level of it.
  for (let i = 0; i <= 6; i++) assert.ok(SPELL_LISTS.add['summoner-unchained'][i].length > 5, `summoner-unchained ${i}`);
});

test('the sheet puts each spirit’s spells under their level, with the day’s one cast', () => {
  const shaman = { id: SHAMAN, name: 'Shaman', levels: 6, hitDie: 'd8', bab: '3/4', saves: {}, classSkills: [], spellStat: 'wis', spellsPerDay: { 1: ['3', '1', '—'], 6: ['4', '3', '3'] } };
  const spiritSpells = [{ classId: SHAMAN, level: 1, spellId: 'a', name: 'Color Spray', from: 'Heavens' }, { classId: SHAMAN, level: 1, spellId: 'b', name: 'Cause Fear', from: 'Bones' }, { classId: SHAMAN, level: 2, spellId: 'c', name: 'False Life', from: 'Bones' }];
  const sheet = computeCharacter({ raceId: 'pf1e:crb:races/humans', abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 16, cha: 10 }, classes: [shaman], spiritSpells, dailyUsed: { [`${SHAMAN}:spirit-magic-1`]: 1 } });
  const [zero, first, second] = sheet.spells[0].levels;
  assert.equal(zero.spirit, undefined);
  assert.deepEqual([first.spirit.left, first.spirit.max, first.spirit.spells.map((s) => s.name)], [0, 1, ['Color Spray', 'Cause Fear']]);
  assert.deepEqual([second.spirit.left, second.spirit.spells.map((s) => s.name)], [1, ['False Life']]);
});
