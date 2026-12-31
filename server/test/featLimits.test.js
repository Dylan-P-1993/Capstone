import { test } from 'node:test';
import assert from 'node:assert/strict';
import { featLimitProblems } from '../../shared/pf1e/feats.js';
import { classChoices, classOptionProblems, pickedOptions, withFeatPicks } from '../../shared/pf1e/classOptions.js';
import { computeCharacter } from '../../shared/pf1e/character.js';
import { companionSheet } from '../../shared/pf1e/companions.js';

const SUMMONS = 'pf1e:um:feats/extra-summons';
const summoner = (levels) => [{ id: 'pf1e:apg:classes/summoner', levels }];

test('Extra Summons and Extra Evolution: once, then again at 5th, 10th, 15th and 20th summoner level', () => {
  assert.deepEqual(featLimitProblems([SUMMONS], summoner(1)), []);
  assert.deepEqual(featLimitProblems([SUMMONS, SUMMONS], summoner(4)), ['Extra Summons can be taken once here (once, then again at 5th, 10th, 15th and 20th summoner level), not 2.']);
  assert.deepEqual(featLimitProblems([SUMMONS, SUMMONS], summoner(5)), []);
  assert.equal(featLimitProblems(Array(3).fill('pf1e:um:feats/extra-evolution'), [{ id: 'pf1e:pu:classes/summoner-unchained', levels: 9 }]).length, 1);
});

test('Extra Grit, Panache and Inspiration repeat only with levels in their class', () => {
  const grit = ['pf1e:uc:feats/extra-grit', 'pf1e:uc:feats/extra-grit'];
  assert.match(featLimitProblems(grit, [{ id: 'pf1e:crb:classes/fighter', levels: 6 }])[0], /only with gunslinger levels/);
  assert.deepEqual(featLimitProblems(grit, [{ id: 'pf1e:uc:classes/gunslinger', levels: 1 }]), []);
  assert.equal(featLimitProblems(['pf1e:acg:feats/extra-panache', 'pf1e:acg:feats/extra-panache'], []).length, 1);
});

test('Extra Focus Power once per implement school, mythic Fleet no more than Fleet, Extra Wild Talent from kineticist 6', () => {
  const focus = Array(3).fill('pf1e:oa:feats/extra-focus-power');
  assert.equal(featLimitProblems(focus, [{ id: 'pf1e:oa:classes/occultist', levels: 2 }]).length, 0);
  assert.equal(featLimitProblems([...focus, focus[0]], [{ id: 'pf1e:oa:classes/occultist', levels: 5 }]).length, 1);
  assert.deepEqual(featLimitProblems(['pf1e:ma:feats/fleet/mythic'], []), ['Fleet (mythic) needs Fleet first.']);
  assert.equal(featLimitProblems(['pf1e:crb:feats/fleet', 'pf1e:ma:feats/fleet/mythic', 'pf1e:ma:feats/fleet/mythic'], []).length, 1);
  assert.deepEqual(featLimitProblems(['pf1e:crb:feats/fleet', 'pf1e:ma:feats/fleet/mythic'], []), []);
  assert.deepEqual(featLimitProblems(['pf1e:oa:feats/extra-wild-talent'], [{ id: 'pf1e:oa:classes/kineticist', levels: 5 }]), ['Extra Wild Talent needs kineticist level 6.']);
  assert.deepEqual(featLimitProblems(['pf1e:oa:feats/extra-wild-talent'], [{ id: 'pf1e:oa:classes/kineticist', levels: 6 }]), []);
});

const amp = (id, minLevel) => ({ id, name: id, ...(minLevel && { minLevel }), features: [{ name: id, level: 1, fx: { lines: [], vals: [] } }] });
const PSYCHIC = 'pf1e:oa:classes/psychic';
const psychic = (levels) => ({ id: PSYCHIC, name: 'Psychic', levels, optionGroups: [{ key: 'amplification', label: 'Phrenic amplifications', path: false,
  slots: [1, 3, 7, 11].map((level) => ({ level, feature: 'Phrenic amplification' })), options: [amp('focused-force'), amp('ongoing-defense'), amp('dual-amplification', 11)] }] });

test('Extra Amplification can’t be a major amplification', () => {
  const [p] = withFeatPicks([psychic(11)], ['pf1e:oa:feats/extra-amplification']);
  const slot = classChoices(p, {})[0].slots.at(-1);
  assert.equal(slot.feat, 'Extra Amplification');
  const choices = (picks) => ({ classOptions: { [PSYCHIC]: { amplification: picks } } });
  // Picked in a level slot it's fine; in the feat's slot it isn't.
  assert.deepEqual(classOptionProblems([p], choices(['focused-force', 'ongoing-defense', '', 'dual-amplification'])), []);
  assert.deepEqual(classOptionProblems([p], choices(['focused-force', '', '', 'ongoing-defense', 'dual-amplification'])),
    ['Psychic: dual-amplification can’t be picked with Extra Amplification, which can’t be a major amplification.']);
  assert.deepEqual(pickedOptions(p, choices(['', '', '', '', 'dual-amplification'])), []);
});

test('Extra Wild Talent: a talent at least 2 levels below the best, and only from kineticist 6', () => {
  const KIN = 'pf1e:oa:classes/kineticist';
  // Wild talents need twice their level in kineticist levels (level 1 talents need nothing).
  const kin = (levels) => ({ id: KIN, name: 'Kineticist', levels, optionGroups: [
    { key: 'infusion', label: 'Infusions', path: false, slots: [1, 3, 5].map((level) => ({ level, feature: 'Infusion' })), options: [amp('extended-range'), amp('wall', 6)] },
    { key: 'utility', label: 'Utility wild talents', path: false, slots: [2, 4].map((level) => ({ level, feature: 'Utility wild talent' })), options: [amp('basic-telekinesis'), amp('flight', 6), amp('greater-flight', 10)] }] });
  assert.equal(withFeatPicks([kin(5)], ['pf1e:oa:feats/extra-wild-talent'])[0].extraPicks, undefined);
  const [k8] = withFeatPicks([kin(8)], ['pf1e:oa:feats/extra-wild-talent']);
  const mixed = classChoices(k8, {}).find((g) => g.key === 'wildTalent');
  // At 8th the best talent is 4th level, so up to 2nd level (needing kineticist 4).
  assert.equal(mixed.slots[0].cap, 4);
  const problems = (pick) => classOptionProblems([k8], { classOptions: { [KIN]: { wildTalent: [pick] } } });
  assert.deepEqual(problems('basic-telekinesis'), []);
  assert.deepEqual(problems('flight'), ['Kineticist: flight can’t be picked with Extra Wild Talent, which must be at least 2 levels lower than the best wild talent you can use.']);
  const [k12] = withFeatPicks([kin(12)], ['pf1e:oa:feats/extra-wild-talent']);
  assert.deepEqual(classOptionProblems([k12], { classOptions: { [KIN]: { wildTalent: ['flight'] } } }), []);
});

test('Fleet stacks, and Extra Evolution adds to the eidolon’s pool', () => {
  const human = { raceId: 'pf1e:crb:races/humans', racialBonus: 'str', abilities: { str: 12, dex: 12, con: 12, int: 10, wis: 10, cha: 10 } };
  const fighter = [{ id: 'pf1e:crb:classes/fighter', name: 'Fighter', levels: 3, hitDie: 'd10', bab: 'full', saves: { fortitude: 'good' }, classSkills: [], skillRanksPerLevel: 2 }];
  const speed = (feats) => computeCharacter({ ...human, classes: fighter, feats }).speed;
  assert.equal(speed(['pf1e:crb:feats/fleet', 'pf1e:crb:feats/fleet']), speed([]) + 10);
  assert.equal(speed(['pf1e:crb:feats/fleet', 'pf1e:ma:feats/fleet/mythic']), speed([]) + 10);

  const master = { name: 'Ana', alignment: 'N', classes: [{ id: 'pf1e:apg:classes/summoner', name: 'Summoner', levels: 5 }], bab: 3, hpMax: 30, baseSaves: {}, skills: {} };
  const eidolon = { kind: 'eidolon', name: 'Ki', base: 'biped' };
  const plain = companionSheet(eidolon, master).pool.size;
  assert.equal(companionSheet(eidolon, { ...master, featIds: ['pf1e:um:feats/extra-evolution', 'pf1e:um:feats/extra-evolution'] }).pool.size, plain + 2);
});
