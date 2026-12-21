// Prices a magic item the Core Rulebook's way (Table: Estimating Magic Item Gold Piece Values), and works out what
// making it takes: the cost in materials, the caster level, the item creation feat, the Spellcraft DC and the days.

// What a bonus costs: bonus squared times this many gp, by what it adds to and its type.
const BONUS_RATE = {
  ability: { enhancement: 1000 },
  armor: { armor: 1000, enhancement: 1000 },
  ac: { deflection: 2000, natural: 2000, armor: 1000, shield: 1000, other: 2500 },
  saves: { resistance: 1000, other: 2000 },
  skill: { competence: 100, other: 100 },
  weapon: { enhancement: 2000, other: 2000 },
};
const ABILITIES = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
const SAVES = ['saves', 'fortitude', 'reflex', 'will'];

// How a spell in an item is used, and gp per spell level × caster level.
export const ACTIVATIONS = {
  scroll: { label: 'Scroll (spell completion, one use)', rate: 25, feat: 'Scribe Scroll', maxLevel: 9 },
  potion: { label: 'Potion or oil (one use)', rate: 50, feat: 'Brew Potion', maxLevel: 3 },
  wand: { label: 'Wand (50 charges)', rate: 750, feat: 'Craft Wand', maxLevel: 4 },
  command: { label: 'Command word', rate: 1800 },
  use: { label: 'Use-activated or continuous', rate: 2000 },
};
// A continuous spell's price by its duration (footnote 2 of the table).
export const DURATIONS = {
  none: { label: 'Not continuous', times: 1 },
  rounds: { label: 'Rounds', times: 4 },
  minutes: { label: '1 minute/level', times: 2 },
  tenMinutes: { label: '10 minutes/level', times: 1.5 },
  day: { label: '24 hours or more', times: 0.5 },
};

const gp = (n) => Math.round(n * 100) / 100;
const squared = (n) => n * n;

/** What one worn bonus costs: { label, gp } or null if the table has no line for it. */
export function bonusPrice(b) {
  const v = Math.abs(Number(b.value) || 0);
  if (!v) return null;
  const type = b.type || 'untyped';
  let rate = null;
  let what = '';
  if (ABILITIES.includes(b.stat)) { rate = type === 'enhancement' ? BONUS_RATE.ability.enhancement : null; what = `${b.stat.toUpperCase()} bonus`; }
  else if (b.stat === 'ac') { rate = BONUS_RATE.ac[type] ?? BONUS_RATE.ac.other; what = `AC bonus (${type})`; }
  else if (SAVES.includes(b.stat)) { rate = BONUS_RATE.saves[type] ?? BONUS_RATE.saves.other; what = `${b.stat === 'saves' ? 'Save' : b.stat[0].toUpperCase() + b.stat.slice(1)} bonus (${type})`; }
  else if (b.stat === 'skills' || b.stat === 'initiative' || b.stat.startsWith('skill:')) { rate = BONUS_RATE.skill.competence; what = `${b.stat === 'initiative' ? 'Initiative' : 'Skill'} bonus (${type})`; }
  else if (b.stat === 'attack' || b.stat === 'damage') { rate = BONUS_RATE.weapon.enhancement; what = `${b.stat === 'attack' ? 'Attack' : 'Damage'} bonus (${type})`; }
  if (rate == null) return null;
  return { label: `${what} +${v}`, gp: squared(v) * rate };
}

/** A spell in an item: { level, cl, activation, perDay?, duration?, charges?, componentGp? } -> { label, gp }. */
export function spellPrice(s) {
  const a = ACTIVATIONS[s.activation];
  if (!a) return null;
  const level = Number(s.level) === 0 ? 0.5 : Number(s.level);
  const cl = Math.max(1, Number(s.cl) || 1);
  let price = level * cl * a.rate;
  const notes = [];
  // Wands are priced for 50 charges; fewer charges cost less.
  if (s.activation === 'wand' && s.charges && s.charges < 50) { price *= s.charges / 50; notes.push(`${s.charges} charges`); }
  if ((s.activation === 'command' || s.activation === 'use') && s.perDay) {
    price /= 5 / Number(s.perDay);
    notes.push(`${s.perDay}/day`);
  }
  const dur = DURATIONS[s.duration] || DURATIONS.none;
  if (s.activation === 'use' && dur.times !== 1) { price *= dur.times; notes.push(`continuous, ${dur.label.toLowerCase()}`); }
  // A material component is paid for every use: 50 for a wand or a daily limit, 100 for unlimited use.
  const component = Number(s.componentGp) || 0;
  if (component) {
    const uses = s.activation === 'wand' ? (s.charges || 50) : ['scroll', 'potion'].includes(s.activation) ? 1 : s.perDay ? 50 : 100;
    price += component * uses;
    notes.push(`${component} gp component`);
  }
  const name = s.name ? `${s.name} ` : '';
  return { label: `${name}(level ${s.level}, CL ${cl}, ${a.label.toLowerCase()}${notes.length ? `; ${notes.join(', ')}` : ''})`, gp: gp(price) };
}

/** The lowest caster level for a spell level, as a wizard or cleric casts it. */
export const lowestCasterLevel = (level) => (Number(level) <= 0 ? 1 : Number(level) * 2 - 1);

/**
 * The price of a magic item and what making it takes.
 * item: { category: 'weapon'|'armor'|'shield'|'gear', basePrice (gp, the mundane item), enhancement, specialBonus (weapon or
 *   armor special abilities as a +N equivalent), bonuses: [{ stat, type, value }], spells: [...], spellResistance, slot,
 *   slotless, oddSlot, extraGp }
 * Returns { price, cost, casterLevel, feat, dc, days, lines: [{ label, gp }], notes }.
 */
export function priceItem(item) {
  const lines = [];
  const notes = [];
  const category = item.category || 'gear';
  let magic = 0;
  let mundane = 0;
  let cl = 0;

  if (category === 'weapon' || category === 'armor' || category === 'shield') {
    const base = Number(item.basePrice) || 0;
    const enh = Number(item.enhancement) || 0;
    const special = Number(item.specialBonus) || 0;
    const total = enh + special;
    if (base) { lines.push({ label: 'The item itself', gp: base }); mundane += base; }
    if (total > 0) {
      const mw = category === 'weapon' ? 300 : 150;
      lines.push({ label: 'Masterwork', gp: mw });
      mundane += mw;
      const rate = category === 'weapon' ? 2000 : 1000;
      const p = squared(Math.min(total, 10)) * rate;
      lines.push({ label: `${category === 'weapon' ? 'Weapon' : 'Armor'} bonus +${total}${special ? ` (+${enh} and +${special} in special abilities)` : ''}`, gp: p });
      magic += p;
      cl = Math.max(cl, 3 * total);
      if (total > 10) notes.push('A weapon or armor can’t go past +10 in all.');
      if (special && !enh) notes.push('Special abilities need at least a +1 enhancement bonus.');
    }
  }

  // Bonuses and spells: the most expensive one costs its full price, each other one 1.5 times its price.
  const parts = [];
  for (const b of item.bonuses || []) {
    const p = bonusPrice(b);
    if (p) { parts.push(p); cl = Math.max(cl, Math.max(5, 3 * Math.abs(b.value))); }
    else notes.push(`The table has no price for a ${b.type} bonus to ${b.stat}; price that part by comparing it with similar items.`);
  }
  for (const s of item.spells || []) {
    const p = spellPrice(s);
    if (!p) continue;
    parts.push(p);
    cl = Math.max(cl, Number(s.cl) || lowestCasterLevel(s.level));
    const a = ACTIVATIONS[s.activation];
    if (a.maxLevel != null && Number(s.level) > a.maxLevel) notes.push(`A ${s.activation} can hold spells up to level ${a.maxLevel}.`);
  }
  if (Number(item.spellResistance) >= 13) {
    parts.push({ label: `Spell resistance ${item.spellResistance}`, gp: (Number(item.spellResistance) - 12) * 10000 });
    cl = Math.max(cl, 15);
  }
  parts.sort((a, b) => b.gp - a.gp);
  parts.forEach((p, i) => {
    const price = i === 0 ? p.gp : p.gp * 1.5;
    lines.push({ label: i === 0 ? p.label : `${p.label} (another ability, ×1.5)`, gp: gp(price) });
    magic += price;
  });

  // Where it's worn: an item that takes no body slot costs double, an unusual slot half again as much.
  if (category === 'gear' && magic && item.slotless) {
    lines.push({ label: 'Takes no body slot (×2)', gp: gp(magic) });
    magic *= 2;
  } else if (category === 'gear' && magic && item.oddSlot) {
    lines.push({ label: 'Unusual slot for what it does (×1.5)', gp: gp(magic / 2) });
    magic *= 1.5;
  }
  const extra = Number(item.extraGp) || 0;
  if (extra) { lines.push({ label: 'Other costs', gp: extra }); mundane += extra; }

  const price = gp(magic + mundane);
  // Making it costs half the magic's price, plus the whole price of the item it's built on.
  const cost = gp(magic / 2 + mundane);
  const feat = craftFeat(item);
  const casterLevel = Math.max(1, Math.min(20, cl || 1));
  return {
    price, cost, casterLevel, feat,
    dc: 5 + casterLevel,
    // One day for every 1,000 gp of the magic's price, at least one.
    days: magic ? Math.max(1, Math.ceil(magic / 1000)) : 0,
    lines, notes,
  };
}

/** The item creation feat an item needs. */
export function craftFeat(item) {
  if (['weapon', 'armor', 'shield'].includes(item.category)) return 'Craft Magic Arms and Armor';
  const spells = item.spells || [];
  if (spells.length && spells.every((s) => s.activation === 'potion')) return 'Brew Potion';
  if (spells.length && spells.every((s) => s.activation === 'scroll')) return 'Scribe Scroll';
  if (spells.length && spells.every((s) => s.activation === 'wand')) return 'Craft Wand';
  if (item.slot === 'ring') return 'Forge Ring';
  return 'Craft Wondrous Item';
}

// The spell levels of the spells an item can cast on the sheet (see magic.js), as a wizard or cleric casts them.
export const SPELL_LEVELS = {
  'cure-light-wounds': 1, 'cure-moderate-wounds': 2, 'cure-serious-wounds': 3, 'cure-critical-wounds': 4, 'breath-of-life': 5,
  heal: 6, virtue: 0, 'false-life': 2, aid: 2, 'mage-armor': 1, shield: 1, 'shield-of-faith': 1, barkskin: 2, bless: 1,
  heroism: 3, 'good-hope': 3, prayer: 3, 'divine-favor': 1, haste: 3, rage: 3, resistance: 0, longstrider: 1,
  'expeditious-retreat': 1, 'remove-fear': 1, 'delay-poison': 2, stoneskin: 4, 'see-invisibility': 2, guidance: 0,
};
// Stoneskin needs 250 gp of diamond dust each time it's cast.
export const SPELL_COMPONENTS = { stoneskin: 250 };

// How the item form's "button says" word maps to how a spell item is priced.
export const ACTIVATION_FOR_VERB = { Drink: 'potion', Apply: 'potion', Read: 'scroll', 'Use a charge': 'wand', Use: 'command', Eat: 'potion' };
