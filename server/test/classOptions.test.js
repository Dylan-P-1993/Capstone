import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeCharacter } from '../../shared/pf1e/character.js';
import { classChoices, classOptionProblems, missingChoices, optionFeatures, pickedOptions, withFeatPicks } from '../../shared/pf1e/classOptions.js';
import { checkBuild } from '../../shared/pf1e/build.js';
import { RACES } from '../../shared/pf1e/races.js';
import { classOptionGroups, htmlTree } from '../src/lib/classOptions.js';

const SORCERER = 'pf1e:crb:classes/sorcerer';
const ORACLE = 'pf1e:apg:classes/oracle';
const CLERIC = 'pf1e:crb:classes/cleric';
const ROGUE = 'pf1e:crb:classes/rogue';

// A sorcerer page with one bloodline written in it, and one filed as its own entry.
const sorcererPage = {
  id: SORCERER,
  body_html: `<h3>Class Features</h3><h4>Bloodline</h4><p>Pick one.</p><h3>Sorcerer Bloodlines</h3>
    <h4>Draconic</h4><p>At some point in your family's history, a dragon interbred with your bloodline.</p>
    <h5>Class Skill</h5><p>Perception.</p><h5>Bonus Spells</h5><p><i>mage armor</i> (3rd).</p>
    <h5>Bloodline Powers</h5><p>The power of dragons flows through you.</p>
    <h6>Claws</h6><p>Starting at 1st level, you can grow claws as a free action.</p>
    <h6>Dragon Resistances</h6><p>At 3rd level, you gain resist energy 5 and a +1 bonus to natural armor.</p>
    <h3>Sorcerer Spells</h3><p>The list.</p>`,
  data: { progression: { features: [{ name: 'Bloodline power', level: 1 }] } },
};
const aquatic = {
  id: 'pf1e:apg:rules/core-classes/sorcerer/bloodlines/aquatic', name: 'Aquatic',
  body_html: `<p>Your family traces its heritage back to the ocean depths.</p><h3>Class Skill</h3><p>Swim.</p>
    <h3>Bloodline Powers</h3><p>Your talents awaken.</p>
    <p class="see-entry"><a data-entry-id="pf1e:apg:rules/core-classes/sorcerer/bloodlines/aquatic/bloodline-powers/aquatic-adaptation">Aquatic Adaptation</a></p>`,
};
const adaptation = {
  id: 'pf1e:apg:rules/core-classes/sorcerer/bloodlines/aquatic/bloodline-powers/aquatic-adaptation', name: 'Aquatic Adaptation',
  body_html: '<p>At 3rd level, you gain a swim speed of 30 feet.</p>',
};
const sorcererGroups = () => classOptionGroups(sorcererPage, new Map([[SORCERER, sorcererPage]]),
  new Map([aquatic, adaptation].map((e) => [e.id, e])));

test('rules pages read as a tree of headings, and linked entries become part of it', () => {
  const tree = htmlTree(aquatic.body_html, (id) => (id === adaptation.id ? adaptation : null));
  const powers = tree.children.find((c) => c.name === 'Bloodline Powers');
  assert.equal(powers.children[0].name, 'Aquatic Adaptation');
  assert.match(powers.children[0].html, /swim speed/);
});

test('a bloodline is read from the class page and from its own entry, each feature at its level', () => {
  const [g] = sorcererGroups();
  assert.equal(g.key, 'bloodline');
  assert.deepEqual(g.slots.map((s) => s.level), [1]);
  assert.deepEqual(g.options.map((o) => o.name), ['Draconic', 'Aquatic']);
  const draconic = g.options[0];
  assert.equal(draconic.id, `${SORCERER}#draconic`);
  assert.match(draconic.summary, /dragon interbred/);
  assert.deepEqual(draconic.features.map((f) => [f.name, f.level]), [['Class Skill', 1], ['Bonus Spells', 1], ['Claws', 1], ['Dragon Resistances', 3]]);
  // A class skill section that only lists the skill still adds it.
  assert.deepEqual(draconic.features[0].fx.classSkills.add, ['Perception']);
  assert.deepEqual(g.options[1].features.map((f) => [f.name, f.level]), [['Class Skill', 1], ['Aquatic Adaptation', 3]]);
});

test('a mystery carries its revelations, picked as a sub-choice', () => {
  const page = {
    id: ORACLE,
    body_html: `<h3>Mysteries</h3><h4>Battle</h4><h5>Class Skills</h5><p>An oracle with the battle mystery adds Intimidate and Ride to her list of class skills.</p>
      <h5>Revelations</h5><p>Choose from these.</p><h6>Battlecry</h6><p>As a standard action you inspire allies.</p>
      <h6>Iron Skin</h6><p>Once per day your skin hardens. You must be at least 11th level to select this revelation.</p>
      <h5>Final Revelation</h5><p>Upon reaching 20th level, you become an avatar of battle.</p>`,
    data: { progression: { features: [{ name: 'Mystery', level: 1 }, ...[1, 3, 7].map((level) => ({ name: 'Revelation', level }))] } },
  };
  const [mystery] = classOptionGroups(page, new Map([[ORACLE, page]]), new Map());
  const battle = mystery.options[0];
  assert.deepEqual(battle.features.map((f) => [f.name, f.level]), [['Class Skills', 1], ['Final Revelation', 20]]);
  assert.deepEqual(battle.sub.revelation.map((o) => [o.name, o.minLevel]), [['Battlecry', null], ['Iron Skin', 11]]);
  assert.deepEqual(mystery.sub.slots.map((s) => s.level), [1, 3, 7]);

  // The revelation choice shows once a mystery is picked, with that mystery's revelations.
  const cls = { id: ORACLE, name: 'Oracle', levels: 3, optionGroups: [mystery] };
  assert.deepEqual(classChoices(cls, {}).map((g) => g.key), ['mystery']);
  const choices = { classOptions: { [ORACLE]: { mystery: [battle.id], revelation: [battle.sub.revelation[0].id] } } };
  const groups = classChoices(cls, choices);
  assert.deepEqual(groups.map((g) => [g.key, g.slots.length]), [['mystery', 1], ['revelation', 2]]);
  assert.deepEqual(optionFeatures(cls, choices).map((f) => [f.name, f.from]), [['Class Skills', 'Battle'], ['Battlecry', 'Revelations']]);
  assert.deepEqual(missingChoices(cls, choices), ['Oracle: choose 1 more revelation.']);
});

test('a subdomain is its domain with one power swapped', () => {
  const page = {
    id: CLERIC,
    body_html: `<h4>Domains</h4><h5>Good Domain</h5><h6>Granted Powers</h6><p>You are infused with goodness.</p>
      <h6>Touch of Good</h6><p>You can touch a creature as a standard action.</p><h6>Holy Lance</h6><p>At 8th level, you can give a weapon the holy property.</p>
      <h6>Domain Spells</h6><p>1st—protection from evil.</p>`,
    data: { progression: { features: [{ name: 'Domains', level: 1 }] } },
  };
  const sub = {
    id: 'pf1e:apg:rules/core-classes/cleric/subdomains/agathion-subdomain', name: 'Agathion Subdomain',
    body_html: `<h3>Associated Domain</h3><p>Good.</p><h3>Replacement Power</h3><p>The following granted power replaces the holy lance power of the Good domain.</p>
      <p class="see-entry"><a data-entry-id="pf1e:apg:rules/core-classes/cleric/subdomains/agathion-subdomain/replacement-power/protective-aura">Protective Aura</a></p>
      <h3>Replacement Domain Spells</h3><p>1st—shield of faith.</p>`,
  };
  const aura = { id: `${sub.id}/replacement-power/protective-aura`, name: 'Protective Aura', body_html: '<p>At 8th level, you can emit a protective aura.</p>' };
  const [g] = classOptionGroups(page, new Map([[CLERIC, page]]), new Map([sub, aura].map((e) => [e.id, e])));
  assert.deepEqual(g.slots.map((s) => s.level), [1, 1]);
  const agathion = g.options.find((o) => o.name === 'Agathion Subdomain');
  assert.deepEqual(agathion.features.map((f) => f.name), ['Granted Powers', 'Touch of Good', 'Protective Aura', 'Domain Spells', 'Replacement Domain Spells']);
  assert.match(agathion.summary, /Good Domain, with Protective Aura in place of holy lance/);
});

// Rogue talents: one at every even level, some only from 10th level.
const rogue = (levels) => ({
  id: ROGUE, name: 'Rogue', levels, hitDie: 'd8', bab: '3/4', saves: { reflex: 'good' }, classSkills: [], skillRanksPerLevel: 8,
  optionGroups: [{
    key: 'talent', label: 'Rogue talents', path: false, slots: [2, 4, 6, 8, 10].map((level) => ({ level, feature: 'Rogue talent' })),
    options: [
      { id: 'talent/combat-trick', name: 'Combat Trick', features: [{ name: 'Combat Trick', level: 1, fx: { lines: [{ text: 'A rogue that selects this talent gains a bonus combat feat.' }], vals: [], bonusFeats: [{ at: 1 }] } }] },
      { id: 'talent/fast-stealth', name: 'Fast Stealth', features: [{ name: 'Fast Stealth', level: 1, fx: { lines: [{ text: 'You can move at full speed using Stealth.' }], vals: [] } }] },
      { id: 'talent/crippling-strike', name: 'Crippling Strike', minLevel: 10, features: [{ name: 'Crippling Strike', level: 1, fx: { lines: [{ text: 'Your sneak attacks deal Strength damage.' }], vals: [] } }] },
    ],
  }],
});

test('talents fill one slot each at the levels they come, and some need a level first', () => {
  const r4 = rogue(4);
  assert.deepEqual(classChoices(r4, {})[0].slots.map((s) => s.level), [2, 4]);
  const choices = { classOptions: { [ROGUE]: { talent: ['talent/combat-trick', 'talent/fast-stealth'] } } };
  assert.deepEqual(pickedOptions(r4, choices).map((p) => [p.option.name, p.level]), [['Combat Trick', 2], ['Fast Stealth', 4]]);
  assert.deepEqual(optionFeatures(r4, choices).map((f) => [f.name, f.level, f.from]), [['Combat Trick', 2, 'Rogue talents'], ['Fast Stealth', 4, 'Rogue talents']]);
  assert.deepEqual(missingChoices(r4, choices), []);
  assert.deepEqual(missingChoices(rogue(6), choices), ['Rogue: choose 1 more rogue talent.']);

  assert.deepEqual(classOptionProblems([r4], { classOptions: { [ROGUE]: { talent: ['talent/nope'] } } }), ['Rogue: one of the rogue talents isn’t an option for this class.']);
  assert.deepEqual(classOptionProblems([r4], { classOptions: { [ROGUE]: { talent: ['talent/fast-stealth', 'talent/fast-stealth'] } } }), ['Rogue: each of the rogue talents can only be picked once.']);
  assert.deepEqual(classOptionProblems([r4], { classOptions: { [ROGUE]: { talent: ['talent/crippling-strike'] } } }), ['Rogue: Crippling Strike needs level 10.']);
  assert.deepEqual(classOptionProblems([rogue(10)], { classOptions: { [ROGUE]: { talent: ['talent/crippling-strike'] } } }), []);
  // Picks for a class the character no longer has, and classes whose options haven't loaded, are left alone.
  assert.deepEqual(classOptionProblems([{ ...r4, optionGroups: undefined }], { classOptions: { [ROGUE]: { talent: ['talent/nope'] } } }), []);
  assert.deepEqual(classOptionProblems([r4], { classOptions: 'bad' }), ['The class choices aren’t valid.']);
});

test('Extra Hex and other Extra feats add a pick each time they are taken', () => {
  const WITCH = 'pf1e:apg:classes/witch';
  const witch = {
    id: WITCH, name: 'Witch', levels: 1, hitDie: 'd6', bab: '1/2', saves: { will: 'good' }, classSkills: [], skillRanksPerLevel: 2,
    optionGroups: [{ key: 'hex', label: 'Hexes', path: false, slots: [1, 2, 4].map((level) => ({ level, feature: 'Hex' })),
      options: ['evil-eye', 'slumber', 'cackle'].map((n) => ({ id: `hex/${n}`, name: n, features: [{ name: n, level: 1, fx: { lines: [], vals: [] } }] })) }],
  };
  const EXTRA_HEX = 'pf1e:apg:feats/extra-hex';
  const [one] = withFeatPicks([witch], [EXTRA_HEX]);
  assert.deepEqual(classChoices(one, {})[0].slots, [{ level: 1, feature: 'Hex' }, { level: 1, feat: 'Extra Hex' }]);
  const [two] = withFeatPicks([witch], [{ id: EXTRA_HEX, choice: '' }, { id: EXTRA_HEX, choice: '' }]);
  assert.equal(classChoices(two, {})[0].slots.length, 3);
  const choices = { classOptions: { [WITCH]: { hex: ['hex/evil-eye', 'hex/slumber'] } } };
  assert.deepEqual(pickedOptions(one, choices).map((p) => p.option.name), ['evil-eye', 'slumber']);
  assert.deepEqual(missingChoices(one, {}), ['Witch: choose 2 more hexes.']);
  // A feat for another class's choice adds nothing.
  assert.equal(withFeatPicks([witch], ['pf1e:apg:feats/extra-rage-power'])[0].extraPicks, undefined);

  // On the sheet: the second hex counts, and an unfilled one is asked for.
  const human = { raceId: 'pf1e:crb:races/humans', racialBonus: 'int', abilities: { str: 10, dex: 14, con: 12, int: 16, wis: 12, cha: 10 } };
  const sheet = computeCharacter({ ...human, classes: [witch], feats: [EXTRA_HEX], choices: { classOptions: { [WITCH]: { hex: ['hex/evil-eye'] } } } });
  assert.ok(sheet.warnings.includes('Witch: choose 1 more hex.'));
  const full = computeCharacter({ ...human, classes: [witch], feats: [EXTRA_HEX], choices });
  assert.ok(!full.warnings.some((w) => /hex/i.test(w)));

  // Builds may list Extra Hex twice, but not a feat taken only once.
  const build = { name: 'Hag', ...human, classes: [{ id: WITCH, levels: 1 }], skills: {}, items: [], choices: {} };
  const byId = { [WITCH]: witch };
  const races = { 'pf1e:crb:races/humans': { id: 'pf1e:crb:races/humans', ...RACES['pf1e:crb:races/humans'] } };
  const once = /only be chosen once/;
  assert.ok(!checkBuild({ ...build, feats: [EXTRA_HEX, EXTRA_HEX] }, byId, races).problems.some((p) => once.test(p)));
  assert.ok(checkBuild({ ...build, feats: ['pf1e:crb:feats/dodge', 'pf1e:crb:feats/dodge'] }, byId, races).problems.some((p) => once.test(p)));
  const picked = checkBuild({ ...build, feats: [EXTRA_HEX], choices: { classOptions: { [WITCH]: { hex: ['hex/evil-eye', 'hex/evil-eye'] } } } }, byId, races);
  assert.ok(picked.problems.includes('Witch: each of the hexes can only be picked once.'));
});

test('picked options change the sheet: class skills, bonus feats and the abilities list', () => {
  const [g] = sorcererGroups();
  const human = { raceId: 'pf1e:crb:races/humans', racialBonus: 'cha', abilities: { str: 10, dex: 14, con: 12, int: 10, wis: 12, cha: 16 } };
  const sorc = { id: SORCERER, name: 'Sorcerer', levels: 3, hitDie: 'd6', bab: '1/2', saves: { will: 'good' }, classSkills: [], skillRanksPerLevel: 2, optionGroups: [g] };
  const perception = (s) => s.skills.find((k) => k.name === 'Perception').total;
  const none = computeCharacter({ ...human, classes: [sorc], skills: { Perception: 1 } });
  const picked = computeCharacter({ ...human, classes: [sorc], skills: { Perception: 1 }, choices: { classOptions: { [SORCERER]: { bloodline: [`${SORCERER}#draconic`] } } } });
  // Perception becomes a class skill: +3 with a rank in it.
  assert.equal(perception(picked), perception(none) + 3);
  assert.ok(none.warnings.includes('Sorcerer: choose a bloodline.'));
  assert.ok(!picked.warnings.some((w) => /bloodline/.test(w)));
  const abilities = picked.archetypeFeatures.filter((f) => f.choice).map((f) => [f.name, f.archetype, f.level]);
  assert.deepEqual(abilities, [['Class Skill', 'Draconic', 1], ['Bonus Spells', 'Draconic', 1], ['Claws', 'Draconic', 1], ['Dragon Resistances', 'Draconic', 3]]);

  // A talent that gives a bonus feat adds a feat slot.
  const plain = computeCharacter({ ...human, classes: [rogue(4)] });
  const trick = computeCharacter({ ...human, classes: [rogue(4)], choices: { classOptions: { [ROGUE]: { talent: ['talent/combat-trick'] } } } });
  assert.equal(trick.featSlots.available, plain.featSlots.available + 1);
});

test('an archetype that replaces the bloodline takes the choice away, and builds check the picks', () => {
  const [g] = sorcererGroups();
  const archetype = { id: 'arch', name: 'Wildblooded', features: [{ name: 'Mutated bloodline', level: 1, replaces: ['bloodline'] }] };
  const sorc = { id: SORCERER, name: 'Sorcerer', levels: 3, hitDie: 'd6', bab: '1/2', saves: { will: 'good' }, classSkills: [], skillRanksPerLevel: 2, optionGroups: [g], archetypes: [archetype] };
  assert.equal(classChoices(sorc, {}).length, 1);
  assert.equal(classChoices(sorc, { archetypes: { [SORCERER]: ['arch'] } }).length, 0);

  const build = {
    name: 'Ash', raceId: 'pf1e:crb:races/humans', racialBonus: 'cha', abilities: { str: 10, dex: 14, con: 12, int: 10, wis: 12, cha: 16 },
    classes: [{ id: SORCERER, levels: 3 }], skills: {}, feats: [], items: [],
    choices: { classOptions: { [SORCERER]: { bloodline: ['nope'] } } },
  };
  const byId = { [SORCERER]: { ...sorc, archetypes: [] } };
  const races = { 'pf1e:crb:races/humans': { id: 'pf1e:crb:races/humans', ...RACES['pf1e:crb:races/humans'] } };
  assert.ok(checkBuild(build, byId, races).problems.includes('Sorcerer: one of the bloodline isn’t an option for this class.'));
  const ok = checkBuild({ ...build, choices: { classOptions: { [SORCERER]: { bloodline: [`${SORCERER}#draconic`] } } } }, byId, races);
  assert.deepEqual(ok.problems.filter((p) => /Sorcerer/.test(p)), []);
  assert.deepEqual(ok.input.choices.classOptions, { [SORCERER]: { bloodline: [`${SORCERER}#draconic`] } });
});

test('bloodrager bloodlines and warpriest blessings are added to the rules library, with a license notice for each book', async () => {
  const { readRuleBatches, CLASS_OPTIONS_FILE } = await import('../src/db/seedRules.js');
  const { readFileSync } = await import('node:fs');
  const section15 = JSON.parse(readFileSync(new URL('../data/pf1e-section15.json', import.meta.url), 'utf8'));
  const rows = [];
  for await (const batch of readRuleBatches(CLASS_OPTIONS_FILE)) rows.push(...batch);
  const bloodlines = rows.filter((r) => r.subtype === 'bloodrager_bloodline');
  const blessings = rows.filter((r) => r.subtype === 'warpriest_blessing');
  assert.equal(bloodlines.length, 24);
  assert.equal(blessings.length, 47);
  assert.ok(rows.every((r) => section15[r.source.book]), 'every book has its Section 15 notice');
  // Setting names are taken out: the Godclaw blessing is the Five Laws, and gods aren't listed.
  assert.ok(blessings.some((r) => r.name === 'Five Laws') && !rows.some((r) => /Godclaw|Deities/.test(r.name + r.bodyHtml)));
  // Each sits under its list, which links to it.
  const list = rows.find((r) => r.id === 'pf1e:extra:class-options/bloodrager-bloodlines');
  assert.ok(bloodlines.every((r) => r.parentId === list.id && list.bodyHtml.includes(r.id)));

  // Read as options: every power at its level, the usual levels where the text doesn't say.
  const page = { id: 'pf1e:acg:classes/bloodrager', body_html: '', data: { progression: { features: [] } } };
  const entries = new Map(rows.map((r) => [r.id, { id: r.id, name: r.name, body_html: r.bodyHtml }]));
  const [g] = classOptionGroups(page, new Map([[page.id, page]]), entries);
  const phoenix = g.options.find((o) => o.name === 'Phoenix');
  assert.deepEqual(phoenix.features.slice(2).map((f) => f.level), [1, 4, 8, 12, 16, 20]);
  // Bloodline powers work while bloodraging, so nothing is added to the sheet.
  assert.ok(g.options.every((o) => o.features.every((f) => !f.fx.stats?.length)));
  const war = { id: 'pf1e:acg:classes/warpriest', body_html: '', data: { progression: { features: [] } } };
  const [b] = classOptionGroups(war, new Map([[war.id, war]]), entries);
  assert.deepEqual(b.slots.map((s) => s.level), [1, 1]);
  assert.deepEqual(b.options.find((o) => o.name === 'War').features.map((f) => [f.name, f.level]), [['War Mind (minor)', 1], ['Battle Lust (major)', 10]]);
  assert.deepEqual(b.options.find((o) => o.name === 'Cooperation (Community)').features.map((f) => f.name), ['Team Effort (minor)', 'Fight as One (major)']);
});

test('every class option from the other books is added and can be picked', async () => {
  const { readRuleBatches, RULES_FILE, CLASS_OPTIONS_FILE } = await import('../src/db/seedRules.js');
  const { classOptionsFor } = await import('../src/lib/classOptions.js');
  const { readFileSync } = await import('node:fs');
  const section15 = JSON.parse(readFileSync(new URL('../data/pf1e-section15.json', import.meta.url), 'utf8'));
  const rows = [];
  for (const file of [RULES_FILE, CLASS_OPTIONS_FILE]) {
    for await (const batch of readRuleBatches(file)) rows.push(...batch.map((r) => ({ id: r.id, name: r.name, body_html: r.bodyHtml, data: r.data, source: r.source })));
  }
  const extra = rows.filter((r) => r.id.startsWith('pf1e:extra:class-options/'));
  assert.ok(extra.length > 1600, `${extra.length} entries`);
  assert.ok(extra.every((r) => section15[r.source.book]), 'every book has its Section 15 notice');
  const byId = new Map(rows.map((r) => [r.id, r]));
  const db = { query: async (sql, [arg]) => (/LIKE ANY/.test(sql)
    ? { rows: rows.filter((r) => arg.some((p) => r.id.startsWith(p.replace(/%$/, '').replace(/\\(.)/g, '$1')))) }
    : { rows: arg.map((id) => byId.get(id)).filter(Boolean) }) };
  const ids = ['pf1e:crb:classes/sorcerer', 'pf1e:crb:classes/cleric', 'pf1e:apg:classes/oracle', 'pf1e:crb:classes/rogue', 'pf1e:apg:classes/witch', 'pf1e:crb:classes/ranger'];
  const all = await classOptionsFor(db, ids);
  const group = (cls, key) => all[ids.find((id) => id.endsWith(`/${cls}`))].find((g) => g.key === key);
  // As many as Archives of Nethys lists.
  assert.ok(group('sorcerer', 'bloodline').options.length >= 51);
  assert.ok(group('oracle', 'mystery').options.length >= 34 && group('oracle', 'curse').options.length >= 41);
  assert.ok(group('rogue', 'talent').options.length >= 212 && group('witch', 'hex').options.length >= 104);
  assert.ok(group('ranger', 'combatStyle').options.some((o) => o.name === 'Faithful (god of battle)'));
  // A subdomain from another book swaps its domain's power.
  const saurian = group('cleric', 'domain').options.find((o) => o.name === 'Saurian Subdomain');
  assert.ok(saurian.features.some((f) => f.name === 'Dinosaur Companion') && !saurian.features.some((f) => f.name === 'Serpent Companion'));
  // Major and grand hexes from other books wait for their levels.
  assert.ok(group('witch', 'hex').options.filter((o) => o.id.includes('witch-hexes-level-10/')).every((o) => o.minLevel === 10));
  // A new mystery's revelations are picked with it, and setting names are gone.
  const fiveLaws = group('oracle', 'mystery').options.find((o) => o.name === 'Five Laws');
  assert.ok(fiveLaws.sub.revelation.some((r) => r.name === 'Boon of Valor'));
});

test('every extra rules file has a license notice, a book and a unique id for each entry', async () => {
  const { readRuleBatches, EXTRA_FILES, CLASS_OPTIONS_FILE, ARCHETYPES_FILE } = await import('../src/db/seedRules.js');
  const { readFileSync } = await import('node:fs');
  const section15 = JSON.parse(readFileSync(new URL('../data/pf1e-section15.json', import.meta.url), 'utf8'));
  const ids = new Set();
  const kinds = {};
  // The fixes file corrects main rulebook entries, which keep the main library's own attribution.
  for (const file of [...EXTRA_FILES().filter((f) => !f.endsWith('pf1e-extra-fixes.ndjson.gz')), CLASS_OPTIONS_FILE]) {
    for await (const batch of readRuleBatches(file)) {
      for (const r of batch) {
        assert.ok(r.source?.book && r.license?.attribution && r.name, r.id);
        assert.ok(section15[r.source.book], `${r.source.book} needs a Section 15 notice`);
        assert.ok(!ids.has(r.id), `${r.id} twice`);
        ids.add(r.id);
        kinds[r.kind] = (kinds[r.kind] || 0) + 1;
      }
    }
  }
  assert.ok(kinds.feat > 2000 && kinds.spell > 1000, JSON.stringify(kinds));
  // Archetypes keep their own ids too.
  for await (const batch of readRuleBatches(ARCHETYPES_FILE)) for (const r of batch) assert.ok(!ids.has(r.id), r.id);
});

test('added prestige classes load like the library’s own, with their skills, hit die and progressions', async () => {
  const { readRuleBatches, EXTRA_FILES } = await import('../src/db/seedRules.js');
  const { classFromEntry } = await import('../../shared/pf1e/build.js');
  const file = EXTRA_FILES().find((f) => f.endsWith('pf1e-extra-classes.ndjson.gz'));
  const classes = [];
  for await (const batch of readRuleBatches(file)) classes.push(...batch.filter((r) => r.kind === 'class'));
  assert.ok(classes.length >= 90);
  for (const c of classes) {
    const k = classFromEntry({ id: c.id, name: c.name, data: c.data });
    assert.ok(k.hitDie && k.bab && k.saves && k.prestige, c.name);
    assert.ok(k.classSkills.length > 0 && k.skillRanksPerLevel > 0, `${c.name}: ${k.classSkills.length} skills, ${k.skillRanksPerLevel} ranks`);
  }
  const grave = classes.find((c) => c.name === 'Agent of the Grave');
  assert.equal(grave.data.progression.babProgression, '1/2');
  assert.deepEqual(grave.data.progression.saves, { fortitude: 'good', reflex: 'poor', will: 'good' });
  assert.ok(grave.data.classSkills.includes('Knowledge (arcana)'));
});

test('no setting names: the setting’s places, gods and people are said plainly everywhere', async () => {
  const { readRuleBatches, EXTRA_FILES, CLASS_OPTIONS_FILE, ARCHETYPES_FILE, RULES_FILE } = await import('../src/db/seedRules.js');
  const NAMES = ['Golarion', 'Absalom', 'Varisia', 'Sandpoint', 'Cheliax', 'Katapesh', 'Pharasma', 'Sarenrae', 'Iomedae', 'Rovagug', 'Baba Yaga', 'Ezren', 'Valeros',
    'Kalistrade', 'Xin-Shalast', 'Deskari', 'Baphomet', 'Kortash Khain', 'Riddleport', 'Pathfinder Society', 'Hellknight', 'Sczarni', 'Pharast', 'Uskwood'];
  const RE = new RegExp(`(?<![A-Za-z])(${NAMES.join('|')})(?![a-z])`);
  // A source line names its book as the license needs, even when the title names a place.
  const textOf = (r) => `${r.name} ${r.summary || ''} ${r.bodyHtml.replace(/<p class="source">[\s\S]*?<\/p>/g, ' ').replace(/<[^>]+>/g, ' ')} ${JSON.stringify(r.data || {})}`;
  const fixed = new Set();
  for (const file of [...EXTRA_FILES(), CLASS_OPTIONS_FILE, ARCHETYPES_FILE]) {
    for await (const batch of readRuleBatches(file)) {
      for (const r of batch) {
        if (file.endsWith('pf1e-extra-fixes.ndjson.gz')) fixed.add(r.id);
        assert.ok(!RE.test(textOf(r)), `${r.id}: ${RE.exec(textOf(r))?.[1]}`);
      }
    }
  }
  // Main rulebook entries that name the setting are replaced by a fixed copy.
  for await (const batch of readRuleBatches(RULES_FILE)) {
    for (const r of batch) if (RE.test(textOf(r))) assert.ok(fixed.has(r.id), `${r.id} names ${RE.exec(textOf(r))[1]} and has no fix`);
  }
});

test('every removed entry is gone from the data files', async () => {
  const { readRuleBatches, EXTRA_FILES, REMOVED_FILE } = await import('../src/db/seedRules.js');
  const { readFileSync } = await import('node:fs');
  const removed = new Set(JSON.parse(readFileSync(REMOVED_FILE, 'utf8')));
  assert.ok(removed.has('pf1e:extra:monsters/baba-yaga'));
  for (const file of EXTRA_FILES()) for await (const batch of readRuleBatches(file)) for (const r of batch) assert.ok(!removed.has(r.id), r.id);
});

test('main entries whose numbers were lost ("X times per day") are replaced with the book’s text', async () => {
  const { readRuleBatches, EXTRA_FILES } = await import('../src/db/seedRules.js');
  const fixes = new Map();
  for await (const batch of readRuleBatches(EXTRA_FILES().find((f) => f.endsWith('pf1e-extra-fixes.ndjson.gz')))) for (const r of batch) fixes.set(r.id, r);
  const text = (id) => fixes.get(id)?.bodyHtml.replace(/<[^>]+>/g, ' ') || '';
  assert.match(text('pf1e:acg:feats/winters-strike'), /number of times per day equal to your Wisdom modifier/);
  assert.match(text('pf1e:acg:class-features/swashbuckler/charmed-life'), /Three times per day/);
  const X = /(?<![\w-])X(?![\w-])/;
  assert.ok([...fixes.values()].filter((r) => X.test(r.bodyHtml.replace(/<[^>]+>/g, ' '))).length < 10);
});

test('a shaman’s spirit hexes follow the spirits picked', async () => {
  const { classChoices } = await import('../../shared/pf1e/classOptions.js');
  const spirit = (id, hexes) => ({ id, name: id, features: [], hexes });
  const hex = (name) => ({ id: name, name, features: [] });
  const cls = { id: 'pf1e:acg:classes/shaman', name: 'Shaman', levels: 6, optionGroups: [
    { key: 'spirit', label: 'Spirit', path: true, slots: [{ level: 1 }], options: [spirit('battle', ['Battle Ward (Su)']), spirit('flame', ['Fire Nimbus (Su)'])] },
    { key: 'wanderingSpirit', label: 'Wandering spirit', path: true, slots: [{ level: 4 }], options: [spirit('battle', ['Battle Ward (Su)']), spirit('flame', ['Fire Nimbus (Su)'])] },
    { key: 'hex', label: 'Hexes', slots: [{ level: 2 }], limit: { groups: ['spirit'], field: 'hexes' }, options: [hex('Evil Eye'), hex('Battle Ward'), hex('Fire Nimbus')] },
    { key: 'wanderingHex', label: 'Wandering hexes', slots: [{ level: 6 }], limit: { groups: ['spirit', 'wanderingSpirit'], field: 'hexes', only: true }, options: [hex('Evil Eye'), hex('Battle Ward'), hex('Fire Nimbus')] },
  ] };
  const names = (key, picks) => classChoices(cls, { classOptions: { [cls.id]: picks } }).find((g) => g.key === key).options.map((o) => o.name);
  assert.deepEqual(names('hex', { spirit: ['battle'] }), ['Evil Eye', 'Battle Ward']);
  assert.deepEqual(names('wanderingHex', { spirit: ['battle'], wanderingSpirit: ['flame'] }), ['Battle Ward', 'Fire Nimbus']);
});

test('hunter animal foci and shifter aspects read with their numbers', async () => {
  const { readRuleBatches, EXTRA_FILES } = await import('../src/db/seedRules.js');
  const fixes = new Map();
  for await (const batch of readRuleBatches(EXTRA_FILES().find((f) => f.endsWith('pf1e-extra-fixes.ndjson.gz')))) for (const r of batch) fixes.set(r.id, r.bodyHtml.replace(/<[^>]+>/g, ' '));
  assert.match(fixes.get('pf1e:acg:class-features/hunter-animal-focus/bat'), /darkvision to a range of 60 feet/);
  assert.match(fixes.get('pf1e:uw:class-features/shifter-aspect/minor-aspect-of-the-bull'), /\+2 enhancement bonus to your Strength/);
  assert.match(fixes.get('pf1e:acg:class-features/shaman/touch-of-flame'), /3 \+ her Charisma modifier/);
  assert.match(fixes.get('pf1e:pu:abilities/unchained-rage-power/accurate-stance'), /\+1 competence bonus on melee attack rolls/);
  assert.match(fixes.get('pf1e:ha:abilities/lich-corruption/bleak-aura-gift'), /1 point of negative energy damage for every 2 manifestation levels/);
  // Character-sheet stubs ("Acrobatics: X/day") are taken out; the real rules are elsewhere in the library.
  const removed = JSON.parse((await import('node:fs')).readFileSync(new URL('../data/pf1e-removed.json', import.meta.url), 'utf8'));
  assert.ok(removed.includes('pf1e:pu:abilities/certainty/acrobatics') && removed.includes('pf1e:uw:abilities/favored-class-bonus-output/movement-bonus'));
});

test('a shaman’s hexes come at 2nd, 4th and 8th level; an unsworn shaman’s wandering spirits at 2nd and 6th, and minor spirit hexes', () => {
  const hexes = [{ id: 'h/ward', name: 'Ward', features: [{ name: 'Ward', fx: {} }] }, { id: 'h/evil-eye', name: 'Evil Eye', features: [{ name: 'Evil Eye', fx: {} }] }];
  const spirit = { id: 's/heavens', name: 'Heavens', hexes: ['Starburn'], features: [{ name: 'Stardust', level: 4, part: 'spirit', fx: {} }, { name: 'Void Adaptation', level: 12, part: 'greater', fx: {} }] };
  const bones = { ...spirit, id: 's/bones', name: 'Bones' };
  const slots = (levels, feature) => levels.map((level) => ({ level, feature }));
  const shaman = (archetypes = []) => ({
    id: 'pf1e:acg:classes/shaman', name: 'Shaman', levels: 6,
    archetypes: [{ id: 'pf1e:acg:archetypes/shaman/unsworn-shaman', name: 'Unsworn Shaman', features: [{ name: 'Minor Spirit', replaces: ['spirit'] }, { name: 'Wandering Spirit', replaces: ['wandering hex'] }] }],
    optionGroups: [
      { key: 'spirit', label: 'Spirit', path: true, slots: slots([1], 'spirit'), options: [spirit, bones] },
      { key: 'wanderingSpirit', label: 'Wandering spirit', path: true, slots: slots([4], 'wandering spirit'), options: [spirit, bones] },
      { key: 'hex', label: 'Hexes', path: false, slots: slots([2, 4, 8, 10], 'Hexes'), options: hexes },
      { key: 'wanderingHex', label: 'Wandering hexes', path: false, slots: slots([6, 14], 'wandering hex'), options: hexes },
      { key: 'minorSpirit', label: 'Minor spirit hexes', path: false, archetype: 'unsworn-shaman', slots: slots([1, 4, 8], 'minor spirit'), options: hexes },
    ],
    ...(archetypes.length && { picked: archetypes }),
  });
  const plain = classChoices(shaman(), {});
  assert.deepEqual(plain.map((g) => `${g.key}:${g.slots.map((s) => s.level)}`), ['spirit:1', 'wanderingSpirit:4', 'hex:2,4', 'wanderingHex:6']);
  const choices = { archetypes: { 'pf1e:acg:classes/shaman': ['pf1e:acg:archetypes/shaman/unsworn-shaman'] },
    classOptions: { 'pf1e:acg:classes/shaman': { wanderingSpirit: ['s/heavens', 's/bones'], minorSpirit: ['h/ward', 'h/evil-eye'] } } };
  const unsworn = classChoices(shaman(), choices);
  assert.deepEqual(unsworn.map((g) => `${g.key}:${g.slots.map((s) => s.level)}`), ['wanderingSpirit:2,6', 'hex:2,4', 'minorSpirit:1,4']);
  // The first wandering spirit's ability comes 2 levels early, the second's 2 levels late.
  const feats = optionFeatures(shaman(), choices).filter((f) => f.name === 'Stardust');
  assert.deepEqual(feats.map((f) => `${f.from} ${f.level}`), ['Heavens 2', 'Bones 6']);
  assert.deepEqual(missingChoices(shaman(), choices), ['Shaman: choose 2 more hexes.']);
});
