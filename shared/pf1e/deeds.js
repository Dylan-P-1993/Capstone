// A swashbuckler's panache deeds (Advanced Class Guide) and a gunslinger's grit deeds (Ultimate Combat), so the sheet
// keeps track of them: deeds that work while at least 1 point is left go into the numbers by themselves, and deeds that
// spend points are actions that spend them. A button gives a point back for a critical hit or a killing blow.

const b = (stat, type, value) => ({ stat, type, value });

// [level, name, what it is]: keep (works with 1 point left), or spend (costs points: cost, and what it does).
const SWASH = [
  [1, 'Derring-do', { cost: 1, roll: 'explode', note: 'roll 1d6 and add it to an Acrobatics, Climb, Escape Artist, Fly, Ride or Swim check (another d6 on a 6)' }],
  [1, 'Dodging panache', { cost: 1, dodge: true, note: 'move 5 feet as an immediate action against a melee attack' }],
  [1, 'Opportune parry and riposte', { cost: 1, note: 'use an attack of opportunity to parry a melee attack: beat its attack roll and it misses (−2 for each size it’s larger); riposte as an immediate action' }],
  [3, 'Kip-up', { keep: 'stand up from prone as a move action without provoking (spend 1 to do it as a swift action)' }],
  [3, 'Menacing swordplay', { keep: 'after a hit with a light or one-handed piercing weapon, demoralize as a swift action' }],
  [3, 'Precise strike', { keep: 'precision damage', precise: true }],
  [3, 'Swashbuckler initiative', { keep: '+2 initiative; draw a light or one-handed piercing weapon with the roll if you have Quick Draw', initiative: 2 }],
  [7, 'Swashbuckler’s grace', { keep: 'no penalty for moving at full speed with Acrobatics through threatened squares' }],
  [7, 'Superior feint', { keep: 'a standard action miss on purpose leaves the foe without its Dex bonus to AC until your next turn' }],
  [7, 'Targeted strike', { cost: 1, note: 'a full-round attack at the arms (drop an item), head (confused 1 round), legs (prone), torso (staggered 1 round) or wings (DC 20 Fly or fall)' }],
  [11, 'Bleeding wound', { cost: 1, bleed: true }],
  [11, 'Evasive', { keep: 'evasion, uncanny dodge and improved uncanny dodge', saves: 'Evasion: no damage on a successful Reflex save for half' }],
  [11, 'Subtle blade', { keep: 'immune to disarm, steal and sunder against your light or one-handed piercing weapon' }],
  [15, 'Dizzying defense', { cost: 1, defend: true, note: 'fight defensively as a swift action: +4 dodge AC, −2 attack' }],
  [15, 'Perfect thrust', { keep: 'a full-round single attack against touch AC that ignores damage reduction' }],
  [15, 'Swashbuckler’s edge', { keep: 'take 10 on Acrobatics, Climb, Escape Artist, Fly, Ride and Swim even in danger' }],
  [19, 'Cheat death', { cost: 'all', note: 'when brought to 0 hit points or fewer, drop to 1 instead' }],
  [19, 'Deadly stab', { cost: 1, save: true, note: 'after a confirmed critical: the foe dies on a failed Fortitude save' }],
  [19, 'Stunning stab', { cost: 2, save: true, note: 'on a hit: stunned 1 round on a failed Fortitude save' }],
];
const GUN = [
  [1, 'Deadeye', { cost: 1, note: 'one point per range increment past the first: the shot is against touch AC' }],
  [1, 'Gunslinger’s dodge', { cost: 1, gunDodge: true, note: 'move 5 feet as an immediate action against a ranged attack: +2 AC against it, or drop prone for +4' }],
  [1, 'Quick clear', { cost: 1, note: 'clear a misfire’s broken condition as a move action (standard action with 1 point left)' }],
  [3, 'Gunslinger initiative', { keep: '+2 initiative; draw a firearm with the roll if you have Quick Draw', initiative: 2 }],
  [3, 'Pistol-whip', { cost: 1, note: 'a melee attack with the firearm: 1d6 (one-handed) or 1d10 (two-handed) bludgeoning, then a free trip' }],
  [3, 'Utility shot', { keep: 'blast a lock, scoot a small object, or stop bleeding with a shot' }],
  [7, 'Dead shot', { cost: 1, note: 'a full-round single shot: every attack roll that hits adds the firearm’s damage dice' }],
  [7, 'Startling shot', { keep: 'a standard action miss on purpose leaves the target flat-footed until its next turn' }],
  [7, 'Targeting', { cost: 1, note: 'a full-round shot at the arms (drop an item), head (confused 1 round), legs (prone), torso (threat on 19–20) or wings' }],
  [11, 'Bleeding wound', { cost: 1, bleed: true }],
  [11, 'Expert loading', { cost: 1, note: 'a broken gun that misfires doesn’t explode' }],
  [11, 'Lightning reload', { keep: 'reload a barrel as a swift action, without provoking' }],
  [15, 'Evasive', { keep: 'evasion, uncanny dodge and improved uncanny dodge', saves: 'Evasion: no damage on a successful Reflex save for half' }],
  [15, 'Menacing shot', { cost: 1, note: 'a shot into the air: creatures within 10 feet per level are shaken (Will negates)', save: true }],
  [15, 'Slinger’s luck', { cost: 1, note: 'reroll a saving throw or skill check (2 points: make a foe reroll an attack)' }],
  [19, 'Cheat death', { cost: 'all', note: 'when brought to 0 hit points or fewer, drop to 1 instead' }],
  [19, 'Death’s shot', { cost: 1, save: true, note: 'after a confirmed critical: the foe dies on a failed Fortitude save' }],
  [19, 'Stunning shot', { cost: 1, save: true, note: 'on a hit: stunned 1 round on a failed Fortitude save' }],
];
const CLASSES = { swashbuckler: { pool: 'Panache', deeds: SWASH, ab: 'dex' }, gunslinger: { pool: 'Grit', deeds: GUN, ab: 'wis' } };
const slug = (s) => s.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-');

/**
 * The deeds a character's classes give. classes: [{ id, name, levels }]; replacedFor(cls) -> [{ base }] the features
 * its archetypes replace; m: ability modifiers.
 * Returns [{ classId, className, level, pool, keep: [{ name, note, initiative, precise, saves }], actions }].
 */
export function deedsOf(classes, replacedFor, m) {
  return classes.flatMap((cls) => {
    const c = CLASSES[String(cls.id).split('/').pop()];
    if (!c) return [];
    const lv = cls.levels;
    const gone = replacedFor(cls).map((r) => r.base);
    const mine = c.deeds.filter(([at, name]) => at <= lv && !gone.includes(name.toLowerCase()));
    const dc = 10 + Math.floor(lv / 2) + m.dex;
    const keep = mine.filter(([, , d]) => d.keep).map(([, name, d]) => ({ name, note: d.keep, ...(d.initiative && { initiative: d.initiative }), ...(d.precise && { precise: lv }), ...(d.saves && { saves: d.saves }) }));
    const pool = c.pool;
    const actions = mine.filter(([, , d]) => d.cost).map(([, name, d]) => {
      const a = { key: `deed-${slug(name)}`, name, from: cls.name, classId: cls.id, daily: pool, cost: d.cost, instant: true, deed: true, note: d.note };
      if (d.roll) Object.assign(a, { roll: '1d6', explode: Math.max(1, m.dex) });
      if (d.dodge) a.note = `${d.note}: +${Math.max(0, m.cha)} dodge AC against that attack`;
      if (d.bleed) a.note = `on a hit: +${Math.max(0, m.dex)} bleed damage (2 points: 1 point of Str, Dex or Con bleed instead)`;
      if (d.save) a.note = `${d.note} (DC ${dc})`;
      if (d.defend) Object.assign(a, { instant: false, untilTurn: true, bonuses: [b('attack', 'untyped', -2), b('ac', 'dodge', 4)] });
      return a;
    });
    // Precise strike can be doubled for one attack as a swift action by spending a point.
    if (mine.some(([, name]) => name === 'Precise strike')) {
      actions.push({ key: 'deed-precise-strike-double', name: 'Precise strike, doubled', from: cls.name, classId: cls.id, daily: pool, cost: 1, instant: true, deed: true,
        note: `a swift action: +${lv} more precision damage on the next hit` });
    }
    // Panache or grit back: a confirmed critical or a killing blow (with a light or one-handed piercing weapon, or a firearm).
    actions.push({ key: `regain-${slug(pool)}`, name: `Regain ${pool.toLowerCase()}`, from: cls.name, classId: cls.id, daily: pool, regain: true, instant: true, deed: true,
      note: pool === 'Panache' ? 'after a confirmed critical hit or a killing blow with a light or one-handed piercing melee weapon' : 'after a confirmed critical hit or a killing blow with a firearm' });
    return [{ classId: cls.id, className: cls.name, level: lv, pool, keep, actions }];
  });
}

