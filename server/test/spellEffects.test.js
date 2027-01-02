import { test } from 'node:test';
import assert from 'node:assert/strict';
import { castsSpells, castsSpontaneously, effectOfSpell, resolveEffect, spellListOf } from '../../shared/pf1e/magic.js';
import { computeCharacter } from '../../shared/pf1e/character.js';

const at = (id, cl) => resolveEffect(effectOfSpell(`pf1e:crb:spells/${id}`), cl, () => 0.5);

test('greater and mass spells are found under the spell they grow from', () => {
  assert.deepEqual(at('bulls-strength/mass', 7).lasting.bonuses, [{ stat: 'str', type: 'enhancement', value: 4 }]);
  assert.equal(at('magic-weapon/greater', 12).lasting.bonuses[0].value, 3);
  assert.equal(at('heroism/greater', 25).temp.amount, 20);
  assert.equal(effectOfSpell('pf1e:crb:spells/invisibility/mass'), null); // not the same as invisibility
  assert.equal(effectOfSpell('pf1e:ma:spells/magic-weapon/greater/mythic'), null);
});

test('enlarge person makes the sheet stronger, clumsier and easier to hit', () => {
  const base = { raceId: 'pf1e:crb:races/humans', racialBonus: 'str', abilities: { str: 14, dex: 14, con: 12, int: 10, wis: 10, cha: 10 },
    classes: [{ id: 'pf1e:crb:classes/fighter', name: 'Fighter', levels: 3, hitDie: 10 }], skills: {}, feats: [], items: [], choices: {} };
  const plain = computeCharacter(base);
  // Stored the way the server saves it: the size step goes with the effect.
  const lasting = at('enlarge-person', 1).lasting;
  const big = computeCharacter({ ...base, effects: [{ name: 'Enlarge person', ...lasting, ability: { sizeStep: lasting.sizeStep } }] });
  assert.equal(big.size, 'Large');
  assert.equal(big.abilities.str.score, plain.abilities.str.score + 2);
  assert.equal(big.abilities.dex.score, plain.abilities.dex.score - 2);
  assert.equal(big.ac.total, plain.ac.total - 2); // −1 size, −1 for Dex
});

test('protection from evil and resist energy are noted, since they only count sometimes', () => {
  assert.match(at('protection-from-evil', 1).lasting.note, /against evil creatures/);
  assert.match(at('resist-energy', 7).lasting.note, /Resist 20/);
});

test('the unchained summoner casts like a summoner, from its own list', () => {
  const id = 'pf1e:pu:classes/summoner-unchained';
  assert.equal(spellListOf(id), 'summoner-unchained');
  assert.ok(castsSpontaneously(id));
  assert.ok(castsSpells({ id, spellStat: 'cha' }));
});
