import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeCharacter } from '../../shared/pf1e/character.js';
import { WEAPONS } from '../../shared/pf1e/equipment.js';
import { cleanSpecial, abilitiesFor } from '../../shared/pf1e/specialAbilities.js';
import { cleanItem } from '../../shared/pf1e/homebrew.js';

const cls = (id, name) => ({ id: `pf1e:${id}`, name, levels: 3, hitDie: 10 });
const sheet = (items, klass = cls('crb:classes/fighter', 'Fighter')) => computeCharacter({
  raceId: 'pf1e:crb:races/humans', racialBonus: 'str', abilities: { str: 14, dex: 14, con: 12, int: 10, wis: 10, cha: 10 },
  classes: [klass], skills: { Stealth: 1 }, feats: [], items, choices: {},
});
const stealth = (s) => s.skills.find((k) => k.name === 'Stealth').total;
const weapon = (name, more = {}) => {
  const w = WEAPONS.find((x) => x.name === name);
  return { id: 1, name, category: 'weapon', damageDice: w.damageDice, crit: w.crit, ranged: w.ranged, twoHanded: w.twoHanded, equipped: true, ...more };
};

test('firearms are in the weapon list, and gunslingers are proficient with them', () => {
  const musket = WEAPONS.find((w) => w.name === 'Musket');
  assert.equal(musket.damageDice, '1d12');
  assert.deepEqual(musket.firearm, { range: 40, misfire: '1–2', capacity: 1 });
  const fighter = sheet([weapon('Pistol')]).attacks[0];
  assert.match(fighter.note, /not proficient/);
  assert.match(fighter.note, /touch AC within 20 ft\./);
  const gunslinger = sheet([weapon('Pistol')], cls('uc:classes/gunslinger', 'Gunslinger')).attacks[0];
  assert.doesNotMatch(gunslinger.note, /not proficient/);
  assert.match(gunslinger.note, /misfires on 1/);
});

test('flaming adds 1d6 fire, keen doubles the threat range, and burst notes the critical', () => {
  const a = sheet([weapon('Longsword', { enhancement: 1, special: ['flaming-burst', 'keen'] })]).attacks[0];
  assert.match(a.damage, /\+ 1d6 fire$/);
  assert.equal(a.crit, '17–20/×2');
  assert.ok(a.powers.some((p) => /adds fire on a critical/.test(p)));
});

test('armor abilities give Stealth, damage reduction, energy and spell resistance', () => {
  const s = sheet([{ id: 2, name: 'Chain shirt', category: 'armor', armorBonus: 4, maxDex: 4, armorCheck: -2, enhancement: 3, equipped: true,
    special: ['shadow', 'invulnerability', 'fire-resistance', 'spell-resistance-15'] }]);
  const plain = sheet([{ id: 2, name: 'Chain shirt', category: 'armor', armorBonus: 4, maxDex: 4, armorCheck: -2, enhancement: 3, equipped: true }]);
  assert.equal(stealth(s) - stealth(plain), 5);
  assert.match(s.defenses.dr, /5\/magic/);
  assert.match(s.defenses.resist, /fire 10/);
  assert.equal(s.defenses.spellResistance, 15);
});

test('special abilities need a +1 and can’t go past +10', () => {
  assert.equal(cleanSpecial(['flaming'], 'weapon', 0).problem, 'Special abilities need at least a +1 enhancement bonus.');
  assert.match(cleanSpecial(['vorpal', 'speed', 'holy'], 'weapon', 1).problem, /\+10/);
  assert.deepEqual(cleanSpecial(['shadow'], 'armor', 0).special, ['shadow']); // a fixed price needs no +1 room
  assert.ok(cleanSpecial(['keen'], 'armor', 1).problem);
  assert.ok(abilitiesFor('shield').some((a) => a.key === 'bashing'));
});

test('a homebrew cloak can give a bonus to one skill', () => {
  const made = cleanItem({ name: 'Cloak of shadows', category: 'gear', slot: 'shoulders', bonuses: [{ stat: 'skill:Stealth', type: 'competence', value: 5 }] });
  assert.ok(!made.problem, made.problem);
  const s = sheet([{ id: 3, ...made.item, equipped: true }]);
  assert.equal(stealth(s) - stealth(sheet([])), 5);
});

test('a bow counts its arrows', () => {
  const a = sheet([weapon('Longbow'), { id: 9, name: 'Arrows', category: 'gear', quantity: 18 }]).attacks[0];
  assert.deepEqual(a.ammo, { count: 18, itemId: 9, name: 'Arrows' });
  assert.equal(sheet([weapon('Longbow')]).attacks[0].ammo.count, 0);
  assert.equal(sheet([weapon('Longsword')]).attacks[0].ammo, undefined);
});
