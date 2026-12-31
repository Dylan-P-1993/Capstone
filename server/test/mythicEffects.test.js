import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkBuild, classFromEntry } from '../../shared/pf1e/build.js';
import { mythicEffects, timesAllowed } from '../../shared/pf1e/mythic.js';

const FIGHTER = classFromEntry({
  id: 'fighter', name: 'Fighter',
  data: { hitDie: 'd10', skillRanksPerLevel: 2, progression: { babProgression: 'full', saves: { fortitude: 'good' } } },
});
const MH = 'pf1e:ma:rules/mythic-heroes';
const G = `${MH}/guardian/guardian-features`;
const U = `${MH}/mythic-heroes/universal-path-abilities`;
const CALL = `${G}/guardians-call/sudden-block`;
const ARMOR_MASTER = `${G}/1st-tier-guardian-path-abilities/armor-master`;
const ARMORED_MIGHT = `${G}/1st-tier-guardian-path-abilities/armored-might`;
const IMPERVIOUS = `${G}/3rd-tier-guardian-path-abilities/impervious-body`;
const ENHANCED = `${U}/3rd-tier-universal-path-abilities/enhanced-ability`;
const FEARLESS = `${U}/3rd-tier-universal-path-abilities/fearless`;

// A 6th-level human fighter at 4th tier, in a +2 breastplate (medium armor) or a chain shirt (light).
const breastplate = { name: 'Breastplate', category: 'armor', armorBonus: 6, enhancement: 2, maxDex: 3, armorCheck: -4, weight: 'medium', equipped: true };
const shirt = { name: 'Chain shirt', category: 'armor', armorBonus: 4, maxDex: 4, armorCheck: -2, weight: 'light', equipped: true };
const sheet = (abilities, items = [breastplate], picks = {}, dex = 18) => checkBuild({
  name: 'Bastion', raceId: 'pf1e:crb:races/humans', racialBonus: 'con',
  abilities: { str: 14, dex, con: 14, int: 10, wis: 10, cha: 10 },
  classes: [{ id: 'fighter', levels: 6 }], skills: {}, feats: [], items,
  choices: { mythic: { path: 'guardian', tierLevels: [1, 2, 3, 4], feature: CALL, abilities, boosts: ['str', 'con'], picks } },
}, { fighter: FIGHTER }).sheet;

test('Armored Might makes armor half again as good, up to half the tier', () => {
  const plain = sheet([FEARLESS, ARMOR_MASTER, IMPERVIOUS, ENHANCED]);
  const might = sheet([ARMORED_MIGHT, ARMOR_MASTER, IMPERVIOUS, ENHANCED]);
  assert.equal(might.ac.total - plain.ac.total, 2); // +8 breastplate: half is 4, capped at 2 by tier 4
});

test('Armor Master takes away light armor’s check penalty and max Dex, and medium armor’s the second time', () => {
  const none = sheet([FEARLESS, ARMORED_MIGHT, IMPERVIOUS, ENHANCED], [shirt]);
  const once = sheet([ARMOR_MASTER, ARMORED_MIGHT, IMPERVIOUS, ENHANCED], [shirt]);
  assert.equal(none.armorCheck, -2);
  assert.equal(once.armorCheck, 0);
  // Dex 22 (+6) is held to +4 by the shirt, until Armor Master lifts the cap.
  const nimble = (abilities) => sheet(abilities, [shirt], {}, 22);
  assert.equal(nimble([ARMOR_MASTER, ARMORED_MIGHT, IMPERVIOUS, ENHANCED]).ac.total - nimble([FEARLESS, ARMORED_MIGHT, IMPERVIOUS, ENHANCED]).ac.total, 2);
  const medium = sheet([ARMOR_MASTER, ARMORED_MIGHT, IMPERVIOUS, ENHANCED]);
  assert.equal(medium.armorCheck, -3); // one pick only covers light armor; the +2 breastplate is masterwork, so −4 + 1
  const twice = sheet([ARMOR_MASTER, ARMOR_MASTER, IMPERVIOUS, ENHANCED]);
  assert.equal(twice.armorCheck, 0);
});

test('Impervious Body gives DR 5/epic, Fearless an immunity, and Enhanced Ability +2 to the score picked', () => {
  const s = sheet([ARMOR_MASTER, FEARLESS, IMPERVIOUS, ENHANCED], [breastplate], { 3: 'dex' });
  assert.equal(s.defenses.dr, '5/epic');
  assert.ok(s.situational.some((n) => /Immune to non-mythic fear/.test(n.text)));
  assert.equal(s.abilities.dex.score, 20);
  const unpicked = sheet([ARMOR_MASTER, FEARLESS, IMPERVIOUS, ENHANCED]);
  assert.ok(unpicked.warnings.some((w) => /Enhanced ability: pick/.test(w)), unpicked.warnings.join(' | '));
});

test('some path abilities can be taken more than once, and the build allows it', () => {
  assert.equal(timesAllowed(ARMOR_MASTER), 3);
  assert.equal(timesAllowed(FEARLESS), 1);
  const ok = checkBuild({
    name: 'Bastion', raceId: 'pf1e:crb:races/humans', racialBonus: 'con', abilities: { str: 14, dex: 14, con: 14, int: 10, wis: 10, cha: 10 },
    classes: [{ id: 'fighter', levels: 6 }], skills: {}, feats: [], items: [],
    choices: { mythic: { path: 'guardian', tierLevels: [1, 2], feature: CALL, abilities: [ARMOR_MASTER, ARMOR_MASTER], boosts: ['str'] } },
  }, { fighter: FIGHTER });
  assert.ok(!ok.problems.some((p) => /Mythic/.test(p)), ok.problems.join(' | '));
  assert.deepEqual(mythicEffects(null).effects, []);
});

test('extra picks of Impervious Body need 6th and 9th tier, and Enhanced Ability raises a different score each time', () => {
  const build = (abilities, picks = {}) => checkBuild({
    name: 'Bastion', raceId: 'pf1e:crb:races/humans', racialBonus: 'con', abilities: { str: 14, dex: 14, con: 14, int: 10, wis: 10, cha: 10 },
    classes: [{ id: 'fighter', levels: 6 }], skills: {}, feats: [], items: [],
    choices: { mythic: { path: 'guardian', tierLevels: [1, 2, 3, 4], feature: CALL, abilities, boosts: ['str', 'con'], picks } },
  }, { fighter: FIGHTER });
  assert.ok(build([ARMOR_MASTER, FEARLESS, IMPERVIOUS, IMPERVIOUS]).problems.some((p) => /second time needs tier 6/.test(p)));
  const twice = build([ARMOR_MASTER, FEARLESS, ENHANCED, ENHANCED], { 2: 'str', 3: 'str' });
  assert.ok(twice.sheet.warnings.some((w) => /different score/.test(w)), twice.sheet.warnings.join(' | '));
});
