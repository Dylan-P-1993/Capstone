import { test } from 'node:test';
import assert from 'node:assert/strict';
import { companionBases, companionSheet, familiarGift, masterLevelFor, parseAttacks, cleanCompanionBuild, ANIMALS } from '../../shared/pf1e/companions.js';
import { computeCharacter } from '../../shared/pf1e/character.js';

const druid = (levels) => [{ id: 'pf1e:crb:classes/druid', name: 'Druid', levels }];

test('a wolf companion grows Large at 7th level, as the Core Rulebook table and its advancement say', () => {
  const young = companionSheet({ kind: 'animal', base: 'wolf', name: 'Fang' }, { classes: druid(1) });
  assert.equal(young.size, 'Medium');
  assert.equal(young.hd, 2);
  assert.equal(young.abilities.str, 13);
  assert.equal(young.attacks[0].text, 'bite +2 (1d6+1 plus trip)'); // BAB +1, Str +1; one attack adds 1-1/2 Str
  const grown = companionSheet({ kind: 'animal', base: 'wolf', name: 'Fang', increases: ['str'] }, { classes: druid(7) });
  assert.equal(grown.size, 'Large');
  assert.equal(grown.abilities.str, 24); // 13 + 8 advancement + 2 table + 1 increase
  assert.equal(grown.ac.total, 19); // 10 + Dex 2 + natural 8 − 1 size
  assert.equal(grown.hp.max, 51); // 6d8 at 4.5 each, plus Con +4 each
  assert.equal(grown.attacks[0].text, 'bite +10 (1d8+10 plus trip)');
  assert.deepEqual(grown.saves, { fortitude: 9, reflex: 7, will: 3 });
  assert.ok(grown.special.includes('devotion'));
});

test('a ranger’s companion is 3 levels behind, and levels from both classes stack', () => {
  assert.equal(masterLevelFor('animal', [{ id: 'pf1e:crb:classes/ranger', name: 'Ranger', levels: 6 }]).level, 3);
  assert.equal(masterLevelFor('animal', [...druid(2), { id: 'pf1e:crb:classes/ranger', name: 'Ranger', levels: 5 }]).level, 4);
  const none = companionSheet({ kind: 'animal', base: 'dog', name: 'Rex' }, { name: 'Bob', classes: [{ id: 'pf1e:crb:classes/fighter', levels: 5 }] });
  assert.match(none.warnings.join(' '), /no levels in a class that gives/);
});

test('companions warn about too many feats, skill ranks over their Hit Dice and missing ability increases', () => {
  const s = companionSheet({ kind: 'animal', base: 'dog', name: 'Rex', feats: ['Dodge', 'Toughness', 'Run'], skills: { Perception: 3, Diplomacy: 1 } }, { classes: druid(4) });
  assert.match(s.warnings.join(' '), /3 feats picked, but it has 2/);
  assert.match(s.warnings.join(' '), /Diplomacy/); // Int 2 animals can only learn animal skills
  assert.match(s.warnings.join(' '), /ability score increase/);
  assert.equal(s.ac.total - companionSheet({ kind: 'animal', base: 'dog', name: 'Rex' }, { classes: druid(4) }).ac.total, 1); // Dodge
});

test('a familiar uses half its master’s hit points, its master’s BAB and better saves, and the table’s armor and Int', () => {
  const master = { classes: [{ id: 'pf1e:crb:classes/wizard', name: 'Wizard', levels: 5 }], bab: 2, hpMax: 27, baseSaves: { fortitude: 1, reflex: 1, will: 4 }, skills: { Stealth: 5 } };
  const cat = companionSheet({ kind: 'familiar', base: 'cat', name: 'Tom' }, master);
  assert.equal(cat.hp.max, 13);
  assert.equal(cat.abilities.int, 8);
  assert.equal(cat.ac.total, 17); // 10 + Dex 2 + size 2 + natural 3
  assert.equal(cat.saves.will, 5); // master's +4 beats the cat's +0, plus Wis +1
  assert.equal(cat.attacks[0].text, '2 claws +6 (1d2-4)'); // BAB 2 + Dex 2 (Weapon Finesse) + size 2
  assert.ok(cat.special.includes('speak with master'));
});

test('a familiar’s gift goes on its master’s sheet', () => {
  const base = { raceId: 'pf1e:crb:races/humans', racialBonus: 'int', abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
    classes: [{ id: 'pf1e:crb:classes/wizard', name: 'Wizard', levels: 3, hitDie: 6 }], skills: { Stealth: 1 }, feats: [], items: [], choices: {} };
  const without = computeCharacter(base);
  const cat = computeCharacter({ ...base, companionGifts: [familiarGift({ kind: 'familiar', base: 'cat', name: 'Tom' })] });
  const toad = computeCharacter({ ...base, companionGifts: [familiarGift({ kind: 'familiar', base: 'toad', name: 'Wart' })] });
  const stealth = (s) => s.skills.find((k) => k.name === 'Stealth').total;
  assert.equal(stealth(cat) - stealth(without), 3);
  assert.equal(toad.hp.max - without.hp.max, 3);
  assert.ok(cat.situational.some((n) => /Alertness/.test(n.text)));
  assert.equal(familiarGift({ kind: 'animal', base: 'wolf' }), null);
});

test('an eidolon spends its evolution pool: a bite, more Strength, Large size', () => {
  const summoner = (levels) => ({ classes: [{ id: 'pf1e:apg:classes/summoner', name: 'Summoner', levels }] });
  const e = companionSheet({ kind: 'eidolon', base: 'biped', name: 'Zed', increases: ['str'],
    evolutions: [{ key: 'bite' }, { key: 'ability-increase', choice: 'str' }, { key: 'skilled', choice: 'Perception' }] }, summoner(5));
  assert.equal(e.abilities.str, 21); // 16 + 2 table + 2 evolution + 1 increase
  assert.deepEqual(e.pool, { size: 8, spent: 4 });
  assert.deepEqual(e.attacks.map((a) => a.text), ['2 claws +9 (1d4+5)', 'bite +9 (1d6+5)']);
  assert.equal(e.skills.find((s) => s.name === 'Perception').total, 8); // skilled +8
  assert.deepEqual(e.saves, { fortitude: 5, reflex: 3, will: 4 }); // biped: good Fort and Will
  const big = companionSheet({ kind: 'eidolon', base: 'quadruped', name: 'Brute', increases: ['str', 'con'], evolutions: [{ key: 'large' }] }, summoner(10));
  assert.equal(big.size, 'Large');
  assert.equal(big.attacks[0].damage.split('+')[0], '1d8'); // bite steps up from 1d6
  const over = companionSheet({ kind: 'eidolon', base: 'biped', name: 'Zed', evolutions: [{ key: 'large' }] }, summoner(1));
  assert.match(over.warnings.join(' '), /4 evolution points spent, but the pool has 3/);
  assert.match(over.warnings.join(' '), /8th level/);
});

test('natural attacks read from text, and every animal has scores and an advancement level', () => {
  assert.deepEqual(parseAttacks('bite (1d4 plus trip), 2 claws (1d3)').map((a) => [a.count, a.name, a.dice, a.rider]),
    [[1, 'bite', '1d4', 'trip'], [2, 'claws', '1d3', null]]);
  assert.equal(parseAttacks('bite (1d4), 2 hooves* (1d6)')[1].secondary, true);
  assert.ok(ANIMALS.length > 90);
  for (const a of ANIMALS) {
    assert.ok([4, 7, 9].includes(a.at), a.name);
    assert.ok(a.size && a.speed && a.scores.length === 6, a.name);
  }
});

test('a companion’s picks are checked before they’re saved', () => {
  const { build } = cleanCompanionBuild({ increases: ['str', 'luck'], feats: ['  Dodge ', ''], skills: { Perception: 2, Stealth: 0 },
    evolutions: [{ key: 'bite' }, { key: 'skilled', choice: 'Stealth' }], tricks: ['Come', 'Juggle'], classSkills: ['Fly'], subtype: 'Angel' });
  assert.deepEqual(build, { increases: ['str'], feats: ['Dodge'], skills: { Perception: 2 }, evolutions: [{ key: 'bite' }, { key: 'skilled', choice: 'Stealth' }],
    tricks: ['Come'], classSkills: ['Fly'], subtype: '', small: false, subtypePicks: {}, conditions: [], armor: null });
  assert.equal(cleanCompanionBuild({ subtype: 'angel' }).build.subtype, 'angel');
  assert.match(cleanCompanionBuild({ armor: { name: 'Studded leather barding', bonus: 3.5 } }).problem, /Armor bonus/);
  assert.match(cleanCompanionBuild({ skills: { Juggling: 1 } }).problem, /isn’t a skill/);
  assert.match(cleanCompanionBuild({ skills: { Perception: 1.5 } }).problem, /whole numbers/);
  assert.match(cleanCompanionBuild({ evolutions: [{ key: 'laser-eyes' }] }).problem, /evolution/);
});

test('every number on a companion’s sheet shows parts that add up to it', () => {
  const allMath = (o, out = []) => {
    if (!o || typeof o !== 'object') return out;
    if (Array.isArray(o.parts) && 'total' in o) out.push(o);
    for (const v of Object.values(o)) allMath(v, out);
    return out;
  };
  const wizard = { classes: [{ id: 'pf1e:crb:classes/wizard', name: 'Wizard', levels: 11 }], bab: 5, hpMax: 50, baseSaves: { fortitude: 3, reflex: 3, will: 7 }, skills: { Stealth: 5 } };
  const summoner = { classes: [{ id: 'pf1e:apg:classes/summoner', name: 'Summoner', levels: 5 }] };
  const sheets = [
    companionSheet({ kind: 'animal', base: 'wolf', name: 'Fang', increases: ['str'], feats: ['Dodge', 'Toughness', 'Weapon Focus (bite)'], skills: { Perception: 3 }, conditions: ['shaken'] }, { classes: druid(7) }),
    companionSheet({ kind: 'familiar', base: 'cat', name: 'Tom' }, wizard),
    companionSheet({ kind: 'eidolon', base: 'biped', name: 'Zed', increases: ['str'],
      evolutions: [{ key: 'bite' }, { key: 'ability-increase', choice: 'str' }, { key: 'skilled', choice: 'Perception' }], skills: { Perception: 2 } }, summoner),
  ];
  for (const c of sheets) {
    const found = allMath(c);
    assert.ok(found.length > 15, c.name);
    for (const mm of found) {
      assert.equal(mm.parts.reduce((n, [, v]) => n + v, 0), mm.total, JSON.stringify(mm));
      assert.ok(!mm.parts.some(([label]) => label === 'Other'), `${c.name}: ${JSON.stringify(mm)}`);
    }
    assert.equal(c.math.ac.total.total, c.ac.total);
    assert.equal(c.math.saves.will.total, c.saves.will);
    assert.equal(c.attacks[0].math.attack.total, c.attacks[0].bonus);
  }
  const [wolf, cat, zed] = sheets;
  assert.deepEqual(Object.fromEntries(zed.math.abilities.str.parts), { 'Base form (Biped)': 16, 'Eidolon table': 2, 'Ability increase': 2, 'Ability score increase': 1 });
  assert.equal(Object.fromEntries(wolf.math.ac.total.parts).Dodge, 1);
  assert.equal(cat.math.hp.total, 25);
  assert.deepEqual(cat.math.sr.parts, [['Its master’s level', 11], ['Familiar', 5]]);
});

test('a companion’s speeds, damage reduction and resistances show where they come from, and can be fixed by hand', () => {
  const summoner = (levels) => ({ classes: [{ id: 'pf1e:apg:classes/summoner', name: 'Summoner', levels }] });
  const e = companionSheet({ kind: 'eidolon', base: 'quadruped', name: 'Apg', evolutions: [{ key: 'climb' }, { key: 'climb' }, { key: 'limbs', choice: 'legs' },
    { key: 'flight' }, { key: 'flight-speed' }, { key: 'resistance', choice: 'fire' }, { key: 'damage-reduction', choice: 'evil' }] }, summoner(12));
  assert.equal(e.speed, '50 ft., climb 70 ft., fly 70 ft. (good)');
  assert.deepEqual(e.math.speeds.land.parts, [['Base form (Quadruped)', 40], ['Limbs (legs)', 10]]);
  assert.deepEqual(e.math.speeds.climb.parts, [['Climb: as fast as it walks', 50], ['Climb', 20]]);
  assert.deepEqual(e.math.speeds.fly.parts, [['Flight: as fast as it walks', 50], ['Faster flight', 20]]);
  assert.deepEqual(e.math.dr.evil.parts, [['Damage reduction', 5]]);
  assert.equal(e.math.resist.fire.total, 15);
  const stag = companionSheet({ kind: 'animal', base: 'wolf', name: 'Fang', focus: ['stag'] }, { classes: [{ id: 'pf1e:acg:classes/hunter', name: 'Hunter', levels: 5 }] });
  assert.deepEqual(stag.math.speeds.land.parts, [['Base (Wolf)', 50], ['Animal focus (stag)', 5]]);
  const fixed = companionSheet({ kind: 'eidolon', base: 'quadruped', name: 'Apg', evolutions: [{ key: 'climb' }, { key: 'resistance', choice: 'fire' }, { key: 'damage-reduction', choice: 'evil' }],
    fixes: { 'speed:land': { by: 10 }, 'speed:climb': { by: -10 }, 'dr:evil': { by: 5 }, 'resist:fire': { by: -5, why: 'Wrong level' } } }, summoner(12));
  assert.equal(fixed.speed, '50 ft., climb 30 ft.');
  assert.equal(fixed.defenses.dr, '10/evil');
  assert.equal(fixed.defenses.resist, 'fire 10');
  assert.deepEqual(fixed.math.resist.fire.parts.at(-1), ['Fixed by hand: Wrong level', -5]);
});

test('familiars from later books: a rabbit gives its master +4 initiative, an armadillo +1 natural armor', () => {
  const shaman = { classes: [{ id: 'pf1e:acg:classes/shaman', name: 'Shaman', levels: 6 }], bab: 4, hpMax: 49, baseSaves: { fortitude: 2, reflex: 2, will: 5 } };
  const bun = companionSheet({ kind: 'familiar', base: 'rabbit', name: 'Pet' }, shaman);
  assert.equal(bun.base.name, 'Rabbit');
  assert.equal(bun.speed, '50 ft.');
  assert.equal(bun.size, 'Tiny');
  assert.equal(bun.hp.max, 24);
  assert.deepEqual(familiarGift({ kind: 'familiar', base: 'rabbit', name: 'Pet' }).bonuses, [{ stat: 'initiative', type: 'untyped', value: 4 }]);
  assert.deepEqual(familiarGift({ kind: 'familiar', base: 'armadillo' }).bonuses, [{ stat: 'ac', type: 'natural', value: 1 }]);
  const human = { raceId: 'pf1e:crb:races/humans', racialBonus: 'wis', abilities: { str: 10, dex: 14, con: 12, int: 10, wis: 15, cha: 10 }, skills: {}, feats: [], items: [], choices: {},
    classes: [{ id: 'pf1e:crb:classes/fighter', name: 'Fighter', levels: 1, hitDie: 'd10', bab: 'full', saves: { fortitude: 'good' }, skillRanksPerLevel: 2 }] };
  const without = computeCharacter(human);
  const withRabbit = computeCharacter({ ...human, companionGifts: [familiarGift({ kind: 'familiar', base: 'rabbit', name: 'Pet' })] });
  assert.equal(withRabbit.initiative - without.initiative, 4);
  const options = companionBases('familiar');
  assert.ok(options.length > 70);
  assert.equal(options.find((o) => o.key === 'rabbit').book, 'Ultimate Wilderness');
  // Every familiar has scores, saves and a gift for its master.
  for (const o of options) {
    const c = companionSheet({ kind: 'familiar', base: o.key, name: o.name }, shaman);
    assert.ok(c.abilities.dex > 0 && Number.isFinite(c.saves.will), o.key);
    assert.ok(familiarGift({ kind: 'familiar', base: o.key }), o.key);
  }
});
