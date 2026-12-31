import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeCharacter, shownMath } from '../../shared/pf1e/character.js';

const FIGHTER = { id: 'pf1e:crb:classes/fighter', name: 'Fighter', levels: 7, hitDie: 'd10', bab: 'full', saves: { fortitude: 'good' }, classSkills: ['Climb'], skillRanksPerLevel: 2, bonusFeatLevels: [1, 2, 4, 6] };
const WIZARD = { id: 'pf1e:crb:classes/wizard', name: 'Wizard', levels: 5, hitDie: 'd6', bab: '1/2', saves: { will: 'good' }, classSkills: [], skillRanksPerLevel: 2, spellStat: 'int',
  spellsPerDay: { 5: ['4', '3', '2', '1'] } };
const human = { raceId: 'pf1e:crb:races/humans', racialBonus: 'str', abilities: { str: 16, dex: 14, con: 14, int: 10, wis: 10, cha: 10 } };

// Every { total, parts } in a sheet, wherever it sits.
const allMath = (o, out = []) => {
  if (!o || typeof o !== 'object') return out;
  if (Array.isArray(o.parts) && 'total' in o) out.push(o);
  for (const v of Object.values(o)) allMath(v, out);
  return out;
};
const lines = (mm) => Object.fromEntries(mm.parts);

test('shownMath leaves out zeros and shows anything missing', () => {
  assert.deepEqual(shownMath(12, [['Base', 10], ['Dex', 2], ['Size', 0]]), { total: 12, parts: [['Base', 10], ['Dex', 2]] });
  assert.deepEqual(shownMath(5, [['Base', 3]], 'note', 'Floor'), { total: 5, parts: [['Base', 3], ['Floor', 2]], note: 'note' });
});

test('every number on a busy sheet adds up from its parts, with nothing left over', () => {
  const sheets = [
    computeCharacter({ ...human, classes: [FIGHTER], skills: { Climb: 7, Stealth: 3 }, feats: [{ id: 'pf1e:crb:feats/weapon-focus', choice: 'Longsword' }, 'pf1e:crb:feats/dodge', 'pf1e:crb:feats/iron-will'],
      items: [{ name: 'Longsword', category: 'weapon', damageDice: '1d8', crit: '19–20/×2', enhancement: 1, equipped: true },
        { name: 'Chainmail', category: 'armor', armorBonus: 6, maxDex: 2, armorCheck: -5, enhancement: 1, equipped: true },
        { name: 'Heavy wooden shield', category: 'shield', armorBonus: 2, armorCheck: -2, equipped: true }],
      effects: [{ name: 'Bless', bonuses: [{ stat: 'attack', type: 'morale', value: 1 }] }, { name: 'Heroism', bonuses: [{ stat: 'attack', type: 'morale', value: 2 }, { stat: 'saves', type: 'morale', value: 2 }] },
        { name: 'Ring of protection +1', bonuses: [{ stat: 'ac', type: 'deflection', value: 1 }] }],
      conditions: ['shaken', 'prone'], negativeLevels: 1 }),
    computeCharacter({ ...human, abilities: { ...human.abilities, int: 18 }, classes: [WIZARD], abilityDamage: { dex: 3 }, conditions: ['entangled'] }),
  ];
  const found = sheets.flatMap((s) => allMath(s));
  assert.ok(found.length > 60);
  for (const mm of found) {
    assert.equal(mm.parts.reduce((n, [, v]) => n + v, 0), mm.total);
    assert.ok(!mm.parts.some(([label]) => label === 'Other'), JSON.stringify(mm));
  }
});

test('AC, attack and save math name where each bonus comes from', () => {
  const s = computeCharacter({ ...human, classes: [FIGHTER], feats: [{ id: 'pf1e:crb:feats/weapon-focus', choice: 'Longsword' }],
    items: [{ name: 'Longsword', category: 'weapon', damageDice: '1d8', crit: '19–20/×2', equipped: true },
      { name: 'Chain shirt', category: 'armor', armorBonus: 4, maxDex: 4, armorCheck: -2, equipped: true }],
    effects: [{ name: 'Bless', bonuses: [{ stat: 'attack', type: 'morale', value: 1 }] }, { name: 'Heroism', bonuses: [{ stat: 'attack', type: 'morale', value: 2 }] }],
    conditions: ['shaken'] });
  assert.deepEqual(s.math.ac.total.parts, [['Base', 10], ['Chain shirt', 4], ['Dexterity', 2]]);
  const atk = lines(s.attacks[0].math.attack);
  assert.equal(atk['Base attack'], 7);
  assert.equal(atk['Strength modifier'], 4);
  assert.equal(atk['Weapon Focus'], 1);
  assert.equal(atk.Shaken, -2);
  // Morale bonuses don't stack, so only Heroism's counts.
  assert.equal(atk['Heroism (morale)'], 2);
  assert.equal(atk['Bless (morale)'], undefined);
  assert.equal(lines(s.math.saves.fortitude)['Fighter 7 (good save)'], 5);
  assert.match(s.abilities.str.math.note, /Modifier \+4/);
});

test('daily uses show what makes their most: class formulas, rules text and Extra feats', async () => {
  const { readFeature } = await import('../../shared/pf1e/featureEffects.js');
  const BARBARIAN = { id: 'pf1e:crb:classes/barbarian', name: 'Barbarian', levels: 5, hitDie: 'd12', bab: 'full', saves: { fortitude: 'good' }, classSkills: [], skillRanksPerLevel: 4 };
  const INQUISITOR = { id: 'pf1e:apg:classes/inquisitor', name: 'Inquisitor', levels: 7, hitDie: 'd8', bab: '3/4', saves: { fortitude: 'good', will: 'good' }, classSkills: [], skillRanksPerLevel: 6,
    features: [{ name: 'Judgment', level: 1, fx: readFeature('An inquisitor can pronounce judgment upon her foes as a swift action. She can use this ability once per day, plus one additional time per day for every three levels beyond 1st.') },
      { name: 'Bane', level: 5, fx: readFeature('She can use this ability for a number of rounds per day equal to her inquisitor level.') }] };
  const s = computeCharacter({ ...human, classes: [BARBARIAN, INQUISITOR], feats: ['pf1e:crb:feats/extra-rage', 'pf1e:crb:feats/extra-rage'] });
  const row = (name) => s.daily.find((d) => d.name === name).math;
  assert.deepEqual(row('Rage').parts, [['Base', 4], ['Constitution modifier', 2], ['2 a level after 1st', 8], ['Extra Rage ×2', 12]]);
  assert.equal(row('Rage').total, 26);
  assert.deepEqual(row('Judgment').parts, [['Base', 1], ['1 at 4th level and every 3 levels after', 2]]);
  assert.deepEqual(row('Bane').parts, [['Class level 7', 7]]);
  for (const d of s.daily) {
    assert.equal(d.math.total, d.max);
    assert.equal(d.math.parts.reduce((n, [, v]) => n + v, 0), d.max);
    assert.ok(!d.math.parts.some(([label]) => label === 'Other'), JSON.stringify(d));
  }
});

test('spell slots, load, languages, leftover picks and numbers in rules text show their math too', async () => {
  const { readFeature } = await import('../../shared/pf1e/featureEffects.js');
  const s = computeCharacter({ ...human, abilities: { ...human.abilities, int: 18 }, classes: [WIZARD], skills: { Linguistics: 2 },
    items: [{ name: 'Quarterstaff', category: 'weapon', damageDice: '1d6', pounds: 4 }, { name: 'Torch', category: 'gear', pounds: 1, quantity: 3 }] });
  const first = s.spells[0].levels.find((l) => l.level === 1);
  assert.deepEqual(first.slotsMath.parts, [['Wizard 5 table', 4], ['Bonus spells (Intelligence modifier +4)', 1]]);
  assert.equal(first.slotsMath.total, first.slots);
  assert.deepEqual(s.load.math.carried.parts, [['Quarterstaff', 4], ['Torch ×3', 3]]);
  assert.equal(s.load.math.heavy.total, s.load.heavy);
  assert.deepEqual(s.languages.math.parts, [['Intelligence modifier', 4], ['Linguistics ranks', 2]]);
  assert.equal(s.math.featsLeft.total, s.featSlots.available - s.featSlots.chosen);
  assert.equal(s.math.skillRanksLeft.total, s.skillRanks.available - s.skillRanks.spent);

  const INQUISITOR = { id: 'pf1e:apg:classes/inquisitor', name: 'Inquisitor', levels: 7, hitDie: 'd8', bab: '3/4', saves: { fortitude: 'good', will: 'good' }, classSkills: [], skillRanksPerLevel: 6,
    features: [{ name: 'Bane', level: 5, fx: readFeature('She can use this ability for a number of rounds per day equal to her inquisitor level.') }] };
  const inq = computeCharacter({ ...human, classes: [INQUISITOR] });
  const bane = inq.classAbilities.find((f) => f.name === 'Bane');
  assert.equal(bane.numbers.length, 1);
  const [n] = bane.numbers;
  assert.equal(bane.text.slice(n.at, n.at + n.len), '7');
  assert.deepEqual(n.math, { total: 7, parts: [['Class level 7', 7]] });
});

test('swim and climb speeds, damage reduction and resistances show where they come from', () => {
  const BARBARIAN = { id: 'pf1e:crb:classes/barbarian', name: 'Barbarian', levels: 7, hitDie: 'd12', bab: 'full', saves: { fortitude: 'good' }, classSkills: [], skillRanksPerLevel: 4 };
  const s = computeCharacter({ raceId: 'pf1e:arg:races/undines', abilities: { str: 14, dex: 14, con: 14, int: 10, wis: 10, cha: 10 }, classes: [BARBARIAN],
    effects: [{ name: 'Resist energy', bonuses: [{ stat: 'resist:fire', value: 10 }] }, { name: 'Ring of minor fire resistance', bonuses: [{ stat: 'resist:fire', value: 5 }] },
      { name: 'Stoneskin', bonuses: [{ stat: 'dr', type: 'adamantine', value: 10 }] }] });
  assert.deepEqual(s.math.otherSpeeds.swim, { total: 30, parts: [['Race (Undine)', 30]] });
  assert.deepEqual(s.math.dr['—'].parts, [['Barbarian', 1]]);
  assert.deepEqual(s.math.dr.adamantine.parts, [['Stoneskin', 10]]);
  assert.deepEqual(s.math.resist.fire.parts, [['Resist energy', 10]]);
  assert.match(s.math.resist.fire.note, /Ring of minor fire resistance 5/);
  // An undine's cold resistance comes from its race.
  assert.equal(s.math.resist.cold.parts[0][0], 'Race (Undine)');
});

test('each bonus of an active effect shows what it really adds, after bonuses of one type don’t add up', () => {
  const s = computeCharacter({ ...human, classes: [FIGHTER],
    items: [{ name: 'Belt of giant strength +4', category: 'wondrous', bonuses: [{ stat: 'str', type: 'enhancement', value: 4 }], equipped: true },
      { name: 'Chainmail', category: 'armor', armorBonus: 6, maxDex: 2, armorCheck: -5, equipped: true }],
    effects: [{ id: 1, name: 'Bull’s Strength', bonuses: [{ stat: 'str', type: 'enhancement', value: 4, cl: 5 }] },
      { id: 2, name: 'Shield of Faith', bonuses: [{ stat: 'ac', type: 'deflection', value: 3, cl: 6 }] },
      { id: 3, name: 'Mage Armor', bonuses: [{ stat: 'ac', type: 'armor', value: 4 }] },
      { id: 4, name: 'Haste', bonuses: [{ stat: 'ac', type: 'dodge', value: 1 }, { stat: 'extra-attack', type: 'untyped', value: 1 }] },
      { id: 5, name: 'Fire shield', bonuses: [{ stat: 'resist:cold', value: 20 }] }] });
  const fx = s.math.effects;
  // An effect comes first, so it wins a tie with the belt; the belt adds nothing to it then.
  assert.deepEqual(fx[1][0], { total: 4, parts: [['Bull’s Strength (enhancement)', 4]], note: 'The biggest enhancement bonus to it, so it counts. Cast at caster level 5.' });
  assert.equal(fx[2][0].total, 3);
  assert.deepEqual(fx[3][0].parts, [['Mage Armor (armor)', 4], ['Chainmail is as good or better', -4]]);
  assert.equal(fx[3][0].total, 0);
  assert.match(fx[4][0].note, /Dodge bonuses add up/);
  assert.equal(fx[4][1].total, 1);
  assert.equal(fx[5][0].total, 20);
  for (const list of Object.values(fx)) for (const mm of list) assert.equal(mm.parts.reduce((n, [, v]) => n + v, 0), mm.total);
});
