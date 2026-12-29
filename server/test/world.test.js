import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pageForPlayers } from '../../shared/world.js';
import { formatCoins, goldToCopper, copperToGold } from '../../shared/money.js';
import { cleanItem, cleanUse, cleanBonuses, coreUsable, coreEquipment, describeItem, usableOf } from '../../shared/pf1e/homebrew.js';

test('money reads and writes Pathfinder coins', () => {
  assert.equal(formatCoins(1250), '12 gp 5 sp');
  assert.equal(formatCoins(7), '7 cp');
  assert.equal(formatCoins(0), '0 gp');
  assert.equal(formatCoins(123456), '1,234 gp 5 sp 6 cp');
  assert.equal(goldToCopper('12.5'), 1250);
  assert.equal(goldToCopper('0.05 gp'), 5);
  assert.equal(goldToCopper('1,000'), 100000);
  assert.equal(goldToCopper('-3'), null);
  assert.equal(goldToCopper('1.234'), null);
  assert.equal(copperToGold(1250), '12.5');
});

test('players see only shown blocks and links to pages they can see', () => {
  const page = {
    id: 1, tabId: 2, title: 'Sandpoint', kind: 'town', visible: true, characterId: 9,
    blocks: [{ id: 1, heading: 'Overview', body: 'A town.', visible: true }, { id: 2, heading: 'Secrets', body: 'A cult.', visible: false }],
    links: [{ id: 5, label: 'lives in', outgoing: false, page: { id: 3, title: 'Ameiko', kind: 'npc', visible: true } },
      { id: 6, label: 'hides in', outgoing: false, page: { id: 4, title: 'Cultist', kind: 'npc', visible: false } }],
    shop: { items: [], sales: [{ id: 1 }] },
  };
  const seen = pageForPlayers(page, new Set([1, 3]));
  assert.deepEqual(seen.blocks.map((b) => b.heading), ['Overview']);
  assert.deepEqual(seen.links.map((l) => l.page.title), ['Ameiko']);
  assert.equal(seen.characterId, undefined);
  assert.equal(seen.shop.sales, undefined);
  assert.ok(!JSON.stringify(seen).includes('cult'));
});

test('a homebrew weapon gets sensible defaults and is checked', () => {
  const { item } = cleanItem({ name: ' Frost Brand ', category: 'weapon', damageDice: '1d10', enhancement: 2, ranged: false, twoHanded: true });
  assert.equal(item.name, 'Frost Brand');
  assert.equal(item.attackAbility, 'str');
  assert.equal(item.crit, '×2');
  assert.equal(describeItem(item), '1d10 ×2, +2, two-handed');
  assert.match(cleanItem({ name: 'Bad', category: 'weapon', damageDice: 'lots' }).problem, /1d8/);
  assert.match(cleanItem({ name: 'x', category: 'boat' }).problem, /kind/);
});

test('worn bonuses and uses are checked like core items', () => {
  assert.deepEqual(cleanBonuses([{ stat: 'ac', type: 'deflection', value: 1 }]).bonuses, [{ stat: 'ac', type: 'deflection', value: 1 }]);
  assert.ok(cleanBonuses([{ stat: 'ac', type: 'deflection', value: 40 }]).problem);
  assert.ok(cleanBonuses([{ stat: 'luckiness', type: 'luck', value: 1 }]).problem);
  assert.deepEqual(cleanUse({ verb: 'Drink', spell: 'cure-light-wounds', cl: 3 }).use, { verb: 'Drink', spell: 'cure-light-wounds', cl: 3 });
  assert.ok(cleanUse({ spell: 'wish', cl: 20 }).problem);
  const { item } = cleanItem({ name: 'Ring of the Wall', category: 'gear', bonuses: [{ stat: 'ac', type: 'deflection', value: 2 }] });
  assert.equal(describeItem(item), '+2 deflection AC while worn');
  const potion = cleanItem({ name: 'Swamp brew', category: 'gear', customUse: { verb: 'Drink', spell: 'cure-light-wounds', cl: 1 }, unknownName: 'Murky potion' }).item;
  assert.equal(usableOf(potion).spell, 'cure-light-wounds');
  assert.equal(potion.unknownName, 'Murky potion');
});

test('core items are described the same way as homebrew ones', () => {
  assert.equal(coreUsable('potion-clw').priceCp, 5000);
  assert.equal(coreUsable('nope'), null);
  const sword = coreEquipment('longsword');
  assert.equal(sword.category, 'weapon');
  assert.equal(sword.attackAbility, 'str');
  assert.equal(describeItem(coreEquipment('chain-shirt')), '+4 armor AC, max Dex 4, check −2');
});

test('deals: the bigger sale counts, personal discounts and haggling add on, up to 80% off', async () => {
  const { dealPrice, isDiscount, DISCOUNT_STEPS } = await import('../../shared/world.js');
  assert.deepEqual(dealPrice(1000), { priceCp: 1000, pct: 0, off: [] });
  assert.equal(dealPrice(1000, { item: 10, shop: 20 }).priceCp, 800);
  assert.deepEqual(dealPrice(1000, { item: 10, shop: 20 }).off.map((o) => o.label), ['Shop sale']);
  assert.equal(dealPrice(1000, { item: 25, customer: 10, haggle: 10 }).priceCp, 550);
  assert.equal(dealPrice(1000, { shop: 80, customer: 20 }).pct, 80);
  assert.equal(dealPrice(5, { item: 50 }).priceCp, 3);
  assert.equal(DISCOUNT_STEPS[0], 5);
  assert.equal(DISCOUNT_STEPS.at(-1), 80);
  assert.ok(isDiscount(0) && isDiscount(35) && !isDiscount(33) && !isDiscount(85) && !isDiscount(0, { zero: false }));
});
