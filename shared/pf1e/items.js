import { SPELL_EFFECTS, describeBonuses } from './magic.js';

// Potions, wands and alchemical items the inventory knows how to use, with Core Rulebook prices in gold.
// spell: using it casts that spell at caster level cl (see magic.js). thrown: a splash weapon that rolls damage.
// charges: uses in a full wand or kit. note: what using it does when there's no number to change.
const potion = (name, spell, cl, price) => ({ name: `Potion of ${name}`, group: 'Potions', verb: 'Drink', spell, cl, price });
const wand = (name, spell, cl, price) => ({ name: `Wand of ${name}`, group: 'Wands', verb: 'Use a charge', spell, cl, price, charges: 50 });
const thrown = (name, price, dice, kind, note) => ({ name, group: 'Alchemical', verb: 'Throw', price, thrown: { dice, kind }, note });

export const USABLE_ITEMS = {
  'potion-clw': potion('cure light wounds', 'cure-light-wounds', 1, 50),
  'potion-cmw': potion('cure moderate wounds', 'cure-moderate-wounds', 3, 300),
  'potion-csw': potion('cure serious wounds', 'cure-serious-wounds', 5, 750),
  'potion-aid': potion('aid', 'aid', 3, 300),
  'potion-mage-armor': potion('mage armor', 'mage-armor', 1, 50),
  'potion-shield-of-faith': potion('shield of faith', 'shield-of-faith', 1, 50),
  'potion-barkskin': potion('barkskin', 'barkskin', 3, 300),
  'potion-bulls-strength': potion('bull’s strength', 'bulls-strength', 3, 300),
  'potion-cats-grace': potion('cat’s grace', 'cats-grace', 3, 300),
  'potion-bears-endurance': potion('bear’s endurance', 'bears-endurance', 3, 300),
  'potion-heroism': potion('heroism', 'heroism', 5, 750),
  'potion-haste': potion('haste', 'haste', 5, 750),
  'potion-rage': potion('rage', 'rage', 5, 750),
  'potion-resistance': potion('resistance', 'resistance', 1, 25),
  'potion-virtue': potion('virtue', 'virtue', 1, 25),
  'wand-clw': wand('cure light wounds', 'cure-light-wounds', 1, 750),
  'wand-cmw': wand('cure moderate wounds', 'cure-moderate-wounds', 3, 4500),
  'wand-mage-armor': wand('mage armor', 'mage-armor', 1, 750),
  'alchemists-fire': thrown('Alchemist’s fire', 20, '1d6', 'fire', 'It burns for 1d6 more next round unless put out.'),
  acid: thrown('Acid', 10, '1d6', 'acid'),
  'holy-water': thrown('Holy water', 25, '2d4', 'holy', 'Only harms undead and evil outsiders.'),
  'tanglefoot-bag': thrown('Tanglefoot bag', 50, null, null, 'The target is entangled. On a failed DC 15 Reflex save it’s also stuck to the floor.'),
  thunderstone: thrown('Thunderstone', 30, null, null, 'Everyone within 10 ft. makes a DC 15 Fortitude save or is deafened for 1 hour.'),
  antitoxin: { name: 'Antitoxin', group: 'Alchemical', verb: 'Drink', price: 50, lasting: { note: '+5 on Fortitude saves against poison', duration: '1 hour' } },
  antiplague: { name: 'Antiplague', group: 'Alchemical', verb: 'Drink', price: 50, lasting: { note: '+5 on Fortitude saves against disease', duration: '1 hour' } },
  'healers-kit': { name: 'Healer’s kit', group: 'Kits', verb: 'Use', price: 50, charges: 10, note: '+2 on one Heal check.' },
};

/** The usable items in their groups, in the order a drop-down shows them. */
export const USABLE_GROUPS = ['Potions', 'Wands', 'Alchemical', 'Kits'].map((group) => ({
  group,
  items: Object.entries(USABLE_ITEMS).filter(([, i]) => i.group === group).map(([id, i]) => ({ id, ...i })),
}));

/**
 * What a usable item does, in a few words, like "Heals 1d8+1" or "+4 enhancement STR for 3 minutes".
 * Takes a core item's id, or a homebrew item's use ({ verb, spell, cl } and so on).
 */
export function whatItDoes(useIdOrUse) {
  const item = typeof useIdOrUse === 'string' ? USABLE_ITEMS[useIdOrUse] : useIdOrUse;
  if (!item) return '';
  if (item.spell) {
    const e = SPELL_EFFECTS[item.spell];
    const amount = ({ dice, cap = 0, perLevel = 1, flat }) => {
      if (flat) return String(flat);
      const bonus = Math.min(cap, item.cl * perLevel);
      return dice ? `${dice}${bonus ? `+${bonus}` : ''}` : String(bonus);
    };
    const parts = [];
    if (e.heal) parts.push(`Heals ${amount(e.heal)}`);
    if (e.temp) parts.push(`${amount(e.temp)} temporary HP`);
    if (e.bonuses) parts.push(describeBonuses(e.bonuses(item.cl)));
    if (e.note) parts.push(typeof e.note === 'function' ? e.note(item.cl) : e.note);
    const lasts = e.duration && (e.bonuses || e.note) ? ` for ${e.duration(item.cl)}` : '';
    return `${parts.join('; ')}${lasts}`;
  }
  if (item.thrown) return [item.thrown.dice && `${item.thrown.dice} ${item.thrown.kind} damage`, item.note].filter(Boolean).join('. ');
  if (item.lasting) return `${item.lasting.note} for ${item.lasting.duration}`;
  return item.note || '';
}
