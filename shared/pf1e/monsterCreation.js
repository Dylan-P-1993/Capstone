// Making a monster the Bestiary's way (Monster Creation, Bestiary pages 290-293): the targets for its CR, Hit Dice by
// type, base scores by size, BAB, saves, feats and skill ranks by Hit Dice and type, then a check of how close the
// finished creature comes to its CR's targets.

export const CRS = ['1/2', ...Array.from({ length: 20 }, (_, i) => String(i + 1))];

// Table: Monster Statistics by CR. [hp, ac, high attack, low attack, damage high, damage low, primary DC, secondary DC, good save, poor save]
const BY_CR = {
  '1/2': [10, 11, 1, 0, 4, 3, 11, 8, 3, 0], 1: [15, 12, 2, 1, 7, 5, 12, 9, 4, 1], 2: [20, 14, 4, 3, 10, 7, 13, 9, 5, 1],
  3: [30, 15, 6, 4, 13, 9, 14, 10, 6, 2], 4: [40, 17, 8, 6, 16, 12, 15, 10, 7, 3], 5: [55, 18, 10, 7, 20, 15, 15, 11, 8, 4],
  6: [70, 19, 12, 8, 25, 18, 16, 11, 9, 5], 7: [85, 20, 13, 10, 30, 22, 17, 12, 10, 6], 8: [100, 21, 15, 11, 35, 26, 18, 12, 11, 7],
  9: [115, 23, 17, 12, 40, 30, 18, 13, 12, 8], 10: [130, 24, 18, 13, 45, 33, 19, 13, 13, 9], 11: [145, 25, 19, 14, 50, 37, 20, 14, 14, 10],
  12: [160, 27, 21, 15, 55, 41, 21, 15, 15, 11], 13: [180, 28, 22, 16, 60, 45, 21, 15, 16, 12], 14: [200, 29, 23, 17, 65, 48, 22, 16, 17, 12],
  15: [220, 30, 24, 18, 70, 52, 23, 16, 18, 13], 16: [240, 31, 26, 19, 80, 60, 24, 17, 19, 14], 17: [270, 32, 27, 20, 90, 67, 24, 18, 20, 15],
  18: [300, 33, 28, 21, 100, 75, 25, 18, 20, 16], 19: [330, 34, 29, 22, 110, 82, 26, 19, 21, 16], 20: [370, 36, 30, 23, 120, 90, 27, 20, 22, 17],
};

/** The targets for a CR: { hp, ac, highAttack, lowAttack, damageHigh, damageLow, primaryDc, secondaryDc, goodSave, poorSave }. */
export function targetsFor(cr) {
  const t = BY_CR[cr];
  if (!t) return null;
  const [hp, ac, highAttack, lowAttack, damageHigh, damageLow, primaryDc, secondaryDc, goodSave, poorSave] = t;
  return { hp, ac, highAttack, lowAttack, damageHigh, damageLow, primaryDc, secondaryDc, goodSave, poorSave };
}

// Table: Creature Statistics by Type, and the Hit Dice each type has at each CR (Table: Creature Hit Dice).
const HD_A = [1, 2, 3, 4, 5, 7, 9, 10, 12, 14, 15, 16, 17, 19, 20, 22, 24, 26, 28, 30, 34];
const HD_B = [1, 2, 3, 4, 5, 6, 8, 9, 10, 12, 13, 14, 16, 18, 19, 20, 21, 23, 25, 28, 31];
export const TYPES = {
  aberration: { die: 8, bab: 'medium', good: ['will'], ranks: 4, hd: HD_A },
  animal: { die: 8, bab: 'medium', good: ['fortitude', 'reflex'], ranks: 2, hd: HD_A },
  construct: { die: 10, bab: 'fast', good: [], ranks: 2, hd: HD_B, noCon: true },
  dragon: { die: 12, bab: 'fast', good: ['fortitude', 'reflex', 'will'], ranks: 6, hd: [1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 13, 14, 16, 17, 18, 19, 21, 23, 25, 29] },
  fey: { die: 6, bab: 'slow', good: ['reflex', 'will'], ranks: 6, hd: [2, 3, 4, 5, 6, 8, 10, 12, 13, 15, 17, 18, 20, 22, 23, 25, 26, 28, 31, 33, 37] },
  humanoid: { die: 8, bab: 'medium', good: [], pickGood: 1, ranks: 2, hd: HD_A },
  'magical beast': { die: 10, bab: 'fast', good: ['fortitude', 'reflex'], ranks: 2, hd: HD_B },
  'monstrous humanoid': { die: 10, bab: 'fast', good: ['reflex', 'will'], ranks: 4, hd: HD_B },
  ooze: { die: 8, bab: 'medium', good: [], ranks: 2, hd: HD_A },
  outsider: { die: 10, bab: 'fast', good: [], pickGood: 2, ranks: 6, hd: HD_B },
  plant: { die: 8, bab: 'medium', good: ['fortitude'], ranks: 2, hd: HD_A },
  undead: { die: 8, bab: 'medium', good: ['will'], ranks: 4, hd: HD_A, noCon: true },
  vermin: { die: 8, bab: 'medium', good: ['fortitude'], ranks: 2, hd: [...HD_A.slice(0, 20), 32] },
};

// Table: Size, with the size modifiers every creature uses (attack and AC, CMB and CMD, Fly, Stealth) and space and reach.
export const SIZES = {
  Fine: { maxCr: 2, str: 1, dex: 18, con: 8, mod: 8, special: -8, fly: 8, stealth: 16, space: '1/2 ft.', reach: 0 },
  Diminutive: { maxCr: 4, str: 1, dex: 16, con: 8, mod: 4, special: -4, fly: 6, stealth: 12, space: '1 ft.', reach: 0 },
  Tiny: { maxCr: 6, str: 2, dex: 14, con: 8, mod: 2, special: -2, fly: 4, stealth: 8, space: '2-1/2 ft.', reach: 0 },
  Small: { str: 6, dex: 12, con: 8, mod: 1, special: -1, fly: 2, stealth: 4, space: '5 ft.', reach: 5 },
  Medium: { str: 10, dex: 10, con: 10, mod: 0, special: 0, fly: 0, stealth: 0, space: '5 ft.', reach: 5 },
  Large: { minCr: 2, str: 18, dex: 8, con: 14, mod: -1, special: 1, fly: -2, stealth: -4, space: '10 ft.', reach: 10 },
  Huge: { minCr: 4, str: 26, dex: 6, con: 18, mod: -2, special: 2, fly: -4, stealth: -8, space: '15 ft.', reach: 15 },
  Gargantuan: { minCr: 6, str: 34, dex: 6, con: 22, mod: -4, special: 4, fly: -6, stealth: -12, space: '20 ft.', reach: 20 },
  Colossal: { minCr: 8, str: 42, dex: 6, con: 26, mod: -8, special: 8, fly: -8, stealth: -16, space: '30 ft.', reach: 30 },
};

// Table: XP and GP Values by CR (XP, then treasure at the medium pace).
const XP = { '1/8': 50, '1/6': 65, '1/4': 100, '1/3': 135, '1/2': 200, 1: 400, 2: 600, 3: 800, 4: 1200, 5: 1600, 6: 2400, 7: 3200,
  8: 4800, 9: 6400, 10: 9600, 11: 12800, 12: 19200, 13: 25600, 14: 38400, 15: 51200, 16: 76800, 17: 102400, 18: 153600,
  19: 204800, 20: 307200 };
const TREASURE = { '1/2': 130, 1: 260, 2: 550, 3: 800, 4: 1150, 5: 1550, 6: 2000, 7: 2600, 8: 3350, 9: 4250, 10: 5450, 11: 7000,
  12: 9000, 13: 11600, 14: 15000, 15: 19500, 16: 25000, 17: 32000, 18: 41000, 19: 53000, 20: 67000 };
export const xpFor = (cr) => XP[cr] ?? null;

const mod = (score) => (score == null ? 0 : Math.floor((score - 10) / 2));
const DIE_AVG = { 4: 2.5, 6: 3.5, 8: 4.5, 10: 5.5, 12: 6.5, 20: 10.5 };
const signed = (n) => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`);

/** Table: Statistics Summary: BAB, good and poor saves and feats for a number of Hit Dice. */
export function byHitDice(hd, bab = 'medium') {
  return {
    bab: bab === 'fast' ? hd : bab === 'slow' ? Math.floor(hd / 2) : Math.floor((hd * 3) / 4),
    good: 2 + Math.floor(hd / 2),
    poor: Math.floor(hd / 3),
    feats: 1 + Math.floor((hd - 1) / 2),
  };
}

/** The average of dice like "2d6+4" (rounding down, as the Bestiary does). */
export function averageDamage(dice) {
  const m = /^(\d+)d(\d+)\s*([+−-]\s*\d+)?$/.exec(String(dice || '').trim());
  if (!m) return Number(dice) || 0;
  return Math.floor(Number(m[1]) * (DIE_AVG[m[2]] ?? (Number(m[2]) + 1) / 2)) + (m[3] ? Number(m[3].replace(/[−\s]/g, (c) => (c === '−' ? '-' : ''))) : 0);
}

/** A starting point for a creature of a CR, type and size, straight from the tables. */
export function suggestCreature({ cr = '1', type = 'animal', size = 'Medium', role = 'combat' } = {}) {
  const t = TYPES[type] || TYPES.animal;
  const s = SIZES[size] || SIZES.Medium;
  const i = CRS.indexOf(String(cr));
  const hd = t.hd[Math.max(0, i)];
  const caster = role === 'caster';
  return {
    cr: String(cr), type, size, hd, role,
    abilities: { str: s.str, dex: s.dex, con: t.noCon ? null : s.con, int: type === 'animal' || type === 'vermin' ? 2 : 10, wis: 10, cha: caster ? 16 : 10 },
    goodSaves: t.good.length ? [...t.good] : t.pickGood === 2 ? ['fortitude', 'reflex'] : t.pickGood === 1 ? ['fortitude'] : [],
    naturalArmor: 0, armor: 0, deflection: 0,
    attacks: [{ name: type === 'humanoid' ? 'Longsword' : 'Bite', count: 1, dice: '1d8', ability: 'str', natural: type !== 'humanoid' }],
    speed: '30 ft.',
  };
}

/**
 * Works out a creature's statistics from what the GM picked, and how they compare with the CR's targets.
 * c: { name, cr, type, size, hd, abilities { str..cha, con null for no Con }, goodSaves [..], naturalArmor, armor, deflection,
 *      attacks [{ name, count, dice, ability, bonus }], role }
 */
export function buildCreature(c) {
  const t = TYPES[c.type] || TYPES.animal;
  const s = SIZES[c.size] || SIZES.Medium;
  const hd = Math.max(1, Math.min(40, Number(c.hd) || 1));
  const a = c.abilities || {};
  const m = Object.fromEntries(['str', 'dex', 'con', 'int', 'wis', 'cha'].map((k) => [k, mod(a[k])]));
  // Undead use Charisma for hit points and Fortitude; constructs get bonus hit points by size.
  const hpMod = c.type === 'undead' ? m.cha : t.noCon ? 0 : m.con;
  const constructHp = c.type === 'construct' ? { Small: 10, Medium: 20, Large: 30, Huge: 40, Gargantuan: 60, Colossal: 80 }[c.size] || 0 : 0;
  const hp = Math.max(1, Math.floor(hd * (t.die + 1) / 2) + hd * hpMod + constructHp);
  const sum = byHitDice(hd, t.bab);
  const good = new Set(c.goodSaves || []);
  const save = (name, ab) => (good.has(name) ? sum.good : sum.poor) + ab;
  const saves = { fortitude: save('fortitude', c.type === 'undead' ? m.cha : m.con), reflex: save('reflex', m.dex), will: save('will', m.wis) };
  const ac = 10 + m.dex + s.mod + (Number(c.naturalArmor) || 0) + (Number(c.armor) || 0) + (Number(c.deflection) || 0);
  const touch = 10 + m.dex + s.mod + (Number(c.deflection) || 0);
  const flat = ac - Math.max(0, m.dex);
  // Tiny and smaller creatures use Dex for CMB.
  const cmb = sum.bab + (['Fine', 'Diminutive', 'Tiny'].includes(c.size) ? m.dex : m.str) + s.special;
  const cmd = 10 + sum.bab + m.str + m.dex + s.special;
  const attacks = (c.attacks || []).filter((x) => x?.name).map((x) => {
    const ab = x.ability === 'dex' ? m.dex : m.str;
    const bonus = sum.bab + ab + s.mod + (Number(x.bonus) || 0);
    // A single natural attack adds 1-1/2 times Strength to damage; secondary ones add half.
    const dmgMod = x.ability === 'dex' ? 0 : x.secondary ? Math.floor(m.str / 2) : (x.natural && (c.attacks || []).length === 1 && (x.count || 1) === 1) ? Math.floor(m.str * 1.5) : m.str;
    const toHit = bonus - (x.secondary ? 5 : 0);
    const diceText = `${x.dice}${dmgMod ? signed(dmgMod).replace('−', '-') : ''}`;
    const count = Math.max(1, Number(x.count) || 1);
    return { name: x.name, count, toHit, dice: diceText, average: averageDamage(diceText) * count, natural: Boolean(x.natural), secondary: Boolean(x.secondary) };
  });
  const damage = attacks.reduce((n, x) => n + x.average, 0);
  const bestAttack = attacks.reduce((n, x) => Math.max(n, x.toHit), -Infinity);
  const primaryAbility = Math.max(m.con, m.cha, m.int, m.wis);
  const dc = 10 + Math.floor(hd / 2) + primaryAbility;
  const intOk = a.int != null && a.int > 0;
  const ranks = intOk ? hd * Math.max(1, t.ranks + m.int) : 0;
  const feats = intOk ? sum.feats : 0;
  const init = m.dex;

  const target = targetsFor(c.cr);
  const checks = target ? compare({ hp, ac, attack: bestAttack, damage, saves, dc, role: c.role }, target, good) : [];
  return {
    hd, hp, hpDice: `${hd}d${t.die}${hd * hpMod + constructHp ? signed(hd * hpMod + constructHp).replace('−', '-') : ''}`,
    ac, touch, flat, bab: sum.bab, cmb, cmd, init, saves, attacks, damage, dc, ranks, feats, mods: m,
    xp: xpFor(c.cr), treasureGp: TREASURE[c.cr] ?? null, space: s.space, reach: s.reach,
    sizeNote: (s.minCr && crNumber(c.cr) < s.minCr) || (s.maxCr && crNumber(c.cr) > s.maxCr)
      ? `A ${c.size.toLowerCase()} creature usually has a CR ${s.minCr ? `of at least ${s.minCr}` : `of ${s.maxCr} or less`}.` : null,
    target, checks,
  };
}

const crNumber = (cr) => (cr === '1/2' ? 0.5 : Number(cr));

/** How each number compares with the CR's target: [{ what, value, target, verdict: 'low'|'ok'|'high', advice }]. */
function compare(v, t, good) {
  const out = [];
  const near = (what, value, target, spread, advice) => {
    const verdict = value < target - spread ? 'low' : value > target + spread ? 'high' : 'ok';
    out.push({ what, value, target, verdict, advice: verdict === 'ok' ? '' : advice[verdict] });
  };
  near('Hit points', v.hp, t.hp, Math.max(3, Math.round(t.hp * 0.15)), {
    low: 'Add Hit Dice or Constitution, or give it a higher AC or resistances to make up for it.',
    high: 'Fewer Hit Dice or a lower Constitution, or let it be easier to hit.' });
  near('Armor Class', v.ac, t.ac, 2, { low: 'Add natural armor, or more hit points to make up for it.', high: 'Less natural armor, or fewer hit points.' });
  if (v.attack > -Infinity) {
    const target = v.role === 'caster' ? t.lowAttack : t.highAttack;
    near(v.role === 'caster' ? 'Attack (low, for a caster)' : 'Attack (high)', v.attack, target, 2, {
      low: 'Raise Strength or Dexterity, or have it deal more damage instead.', high: 'Lower Strength or Dexterity, or have it deal less damage.' });
    near('Damage if every attack hits', v.damage, v.role === 'caster' ? t.damageLow : t.damageHigh, Math.max(2, Math.round(t.damageHigh * 0.2)), {
      low: 'Bigger dice, more attacks or more Strength.', high: 'Smaller dice or fewer attacks, or a lower attack bonus to make up for it.' });
  }
  for (const [name, value] of Object.entries(v.saves)) {
    near(`${name[0].toUpperCase()}${name.slice(1)} save (${good.has(name) ? 'good' : 'poor'})`, value, good.has(name) ? t.goodSave : t.poorSave, 2, {
      low: 'A higher ability score for this save, or make it a good save.', high: 'A lower ability score, or make it a poor save.' });
  }
  near(v.role === 'caster' ? 'Ability DC (primary)' : 'Ability DC (secondary)', v.dc, v.role === 'caster' ? t.primaryDc : t.secondaryDc, 1, {
    low: 'Raise the ability its powers use (usually Constitution or Charisma).', high: 'Lower that ability, or keep its powers weaker.' });
  return out;
}

/** The creature as a rules-library monster: { data, bodyHtml }, so the bestiary, encounters and fight tracker use it as is. */
export function creatureEntry(c, built = buildCreature(c)) {
  const a = c.abilities || {};
  const score = (k) => (a[k] == null ? '—' : String(a[k]));
  const melee = built.attacks.filter((x) => !x.ranged).map((x) => `${x.count > 1 ? `${x.count} ` : ''}${x.name.toLowerCase()}${x.count > 1 ? 's' : ''} ${signed(x.toHit)} (${x.dice})`).join(', ');
  const stats = {
    xp: String(built.xp ?? ''), init: signed(built.init), senses: c.senses || '', speed: c.speed || '30 ft.',
    melee, ranged: c.ranged || '', space: built.space, reach: `${built.reach} ft.`,
    fortitude: signed(built.saves.fortitude), reflex: signed(built.saves.reflex), will: signed(built.saves.will),
    str: score('str'), dex: score('dex'), con: score('con'), int: score('int'), wis: score('wis'), cha: score('cha'),
    bab: signed(built.bab), cmb: signed(built.cmb), cmd: String(built.cmd),
    feats: c.feats || '', skills: c.skills || '', languages: c.languages || '', sq: c.qualities || '',
    defensive: c.defenses || '', special: c.specialAttacks || '',
  };
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  const line = (label, value) => (value ? `<b>${label}</b> ${esc(value)}` : '');
  const body = [
    `<p>${esc(c.description || '')}</p>`,
    `<h3>${esc(c.name)} — CR ${esc(c.cr)}</h3>`,
    `<p>${[line('XP', stats.xp), esc(`${c.alignment || 'N'} ${c.size} ${c.type}${c.subtypes ? ` (${c.subtypes})` : ''}`)].filter(Boolean).join('<br>')}<br>`
      + `${[line('Init', stats.init), line('Senses', stats.senses)].filter(Boolean).join('; ')}</p>`,
    '<h4>Defense</h4>',
    `<p>${line('AC', `${built.ac}, touch ${built.touch}, flat-footed ${built.flat}`)}<br>${line('hp', `${built.hp} (${built.hpDice})`)}<br>`
      + `${line('Fort', stats.fortitude)}, ${line('Ref', stats.reflex)}, ${line('Will', stats.will)}${stats.defensive ? `<br>${line('Defensive Abilities', stats.defensive)}` : ''}</p>`,
    '<h4>Offense</h4>',
    `<p>${line('Speed', stats.speed)}${melee ? `<br>${line('Melee', melee)}` : ''}${stats.ranged ? `<br>${line('Ranged', stats.ranged)}` : ''}<br>`
      + `${line('Space', stats.space)}; ${line('Reach', stats.reach)}${stats.special ? `<br>${line('Special Attacks', stats.special)}` : ''}</p>`,
    '<h4>Statistics</h4>',
    `<p>${['str', 'dex', 'con', 'int', 'wis', 'cha'].map((k) => line(k[0].toUpperCase() + k.slice(1), stats[k])).join(', ')}<br>`
      + `${line('Base Atk', stats.bab)}; ${line('CMB', stats.cmb)}; ${line('CMD', stats.cmd)}`
      + `${stats.feats ? `<br>${line('Feats', stats.feats)}` : ''}${stats.skills ? `<br>${line('Skills', stats.skills)}` : ''}`
      + `${stats.languages ? `<br>${line('Languages', stats.languages)}` : ''}${stats.sq ? `<br>${line('SQ', stats.sq)}` : ''}</p>`,
    c.abilitiesText ? `<h4>Special Abilities</h4><p>${esc(c.abilitiesText).replace(/\n+/g, '</p><p>')}</p>` : '',
  ].filter(Boolean).join('\n');
  return {
    data: {
      cr: c.cr, size: c.size, type: c.type, subtypes: c.subtypes || '', alignment: c.alignment || 'N',
      hp: `${built.hp} (${built.hpDice})`, ac: `${built.ac}, touch ${built.touch}, flat-footed ${built.flat}`, stats,
      homebrew: { ...c, built: undefined },
    },
    bodyHtml: body,
  };
}

const ALIGNMENTS = ['LG', 'NG', 'CG', 'LN', 'N', 'CN', 'LE', 'NE', 'CE'];
const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** Checks a creature the GM made. Returns { creature } or { problem }. */
export function cleanCreature(raw) {
  const r = raw || {};
  const name = text(r.name, 100);
  if (!name) return { problem: 'Give the creature a name.' };
  if (!CRS.includes(String(r.cr))) return { problem: 'Pick a CR from 1/2 to 20.' };
  if (!TYPES[r.type]) return { problem: 'Pick a creature type.' };
  if (!SIZES[r.size]) return { problem: 'Pick a size.' };
  const hd = Number(r.hd);
  if (!Number.isInteger(hd) || hd < 1 || hd > 40) return { problem: 'Hit Dice must be from 1 to 40.' };
  const abilities = {};
  for (const k of ['str', 'dex', 'con', 'int', 'wis', 'cha']) {
    const v = r.abilities?.[k];
    if (v === null || v === '' || v === undefined) {
      if (k === 'str' || k === 'dex' || k === 'wis' || k === 'cha') return { problem: `${k.toUpperCase()} needs a score.` };
      abilities[k] = null;
      continue;
    }
    if (!Number.isInteger(Number(v)) || Number(v) < 0 || Number(v) > 60) return { problem: `${k.toUpperCase()} must be from 0 to 60.` };
    abilities[k] = Number(v);
  }
  const small = (v, lo, hi, what) => {
    const n = Number(v ?? 0);
    if (!Number.isInteger(n) || n < lo || n > hi) throw new Error(`${what} must be from ${lo} to ${hi}.`);
    return n;
  };
  try {
    const attacks = (Array.isArray(r.attacks) ? r.attacks : []).slice(0, 8).filter((x) => text(x?.name, 40)).map((x) => {
      const dice = String(x.dice ?? '').trim();
      if (!/^\d{1,2}d\d{1,2}$/.test(dice)) throw new Error('Attack damage should look like 1d8.');
      return { name: text(x.name, 40), count: small(x.count || 1, 1, 10, 'Number of attacks'), dice, ability: x.ability === 'dex' ? 'dex' : 'str',
        bonus: small(x.bonus, -10, 20, 'An attack’s extra bonus'), natural: Boolean(x.natural), secondary: Boolean(x.secondary) };
    });
    return {
      creature: {
        name, cr: String(r.cr), type: r.type, size: r.size, hd, abilities, role: r.role === 'caster' ? 'caster' : 'combat',
        alignment: ALIGNMENTS.includes(r.alignment) ? r.alignment : 'N', subtypes: text(r.subtypes, 60),
        goodSaves: ['fortitude', 'reflex', 'will'].filter((s) => (r.goodSaves || []).includes(s)),
        naturalArmor: small(r.naturalArmor, 0, 40, 'Natural armor'), armor: small(r.armor, 0, 20, 'Armor'), deflection: small(r.deflection, 0, 10, 'Deflection'),
        attacks, speed: text(r.speed, 80) || '30 ft.', senses: text(r.senses, 120), ranged: text(r.ranged, 160),
        feats: text(r.feats, 400), skills: text(r.skills, 400), languages: text(r.languages, 160), qualities: text(r.qualities, 200),
        defenses: text(r.defenses, 200), specialAttacks: text(r.specialAttacks, 200), abilitiesText: text(r.abilitiesText, 4000),
        description: text(r.description, 2000),
      },
    };
  } catch (e) {
    return { problem: e.message };
  }
}
