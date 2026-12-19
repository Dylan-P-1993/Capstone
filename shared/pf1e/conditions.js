// Core Rulebook conditions and how they change the sheet.
// `loseDexToAc` means the character loses their Dex bonus to AC. `halfSpeed` halves their speed.
// `zeroScores` lists ability scores that drop to 0, like Dex when helpless.
// `abilityChecks` changes ability checks, which include initiative (a Dexterity check).
// Every condition has a note, shown on the sheet as a reminder of what it does.
export const CONDITIONS = {
  blinded:      { ac: -2, loseDexToAc: true, halfSpeed: true, skills: { Str: -4, Dex: -4 }, note: 'Everything has total concealment (50% miss chance); half speed; −4 on most Str- and Dex-based skills and opposed Perception.' },
  confused:     { note: 'Roll d% at the start of each turn to see what you do; attacks anyone who attacked you.' },
  cowering:     { ac: -2, loseDexToAc: true, note: 'Frozen in fear; can take no actions.' },
  dazed:        { note: 'Can take no actions, but has no penalty to AC.' },
  dazzled:      { attack: -1, skillsNamed: { Perception: -1 }, note: '−1 on attack rolls and sight-based Perception.' },
  deafened:     { initiative: -4, skillsNamed: { Perception: -4 }, note: '20% chance to lose any spell with a verbal component; −4 on opposed Perception.' },
  disabled:     { note: 'At exactly 0 HP: a single move or standard action each turn; a standard action deals 1 damage to you.' },
  entangled:    { attack: -2, dex: -4, halfSpeed: true, note: 'Half speed; can’t run or charge; casting needs a concentration check (DC 15 + spell level).' },
  exhausted:    { str: -6, dex: -6, halfSpeed: true, note: 'Half speed; can’t run or charge. An hour of rest makes you fatigued instead.' },
  fascinated:   { skillsNamed: { Perception: -4 }, note: 'Stands or sits quietly, taking no actions; any obvious threat breaks it.' },
  fatigued:     { str: -2, dex: -2, note: 'Can’t run or charge. Anything that would fatigue you again makes you exhausted.' },
  'flat-footed':{ loseDexToAc: true, note: 'No Dex bonus to AC and no attacks of opportunity.' },
  frightened:   { attack: -2, saves: -2, skills: { all: -2 }, abilityChecks: -2, note: 'Flees from the source of fear as best it can; −2 on attacks, saves, skills and ability checks.' },
  grappled:     { attack: -2, dex: -4, note: 'Can’t move or take actions that need two hands; casting needs a concentration check. The −2 doesn’t apply to grapple checks.' },
  helpless:     { zeroScores: ['dex'], note: 'Dex 0; melee attacks against it get +4; can be coup de grâced.' },
  invisible:    { note: '+2 on attacks against sighted foes, and they lose their Dex bonus to AC against you.' },
  nauseated:    { note: 'Only a single move action each turn; can’t attack, cast spells or concentrate.' },
  panicked:     { attack: -2, saves: -2, skills: { all: -2 }, abilityChecks: -2, note: 'Drops what it holds and flees; cowers if cornered.' },
  paralyzed:    { zeroScores: ['dex', 'str'], note: 'Helpless; can take purely mental actions.' },
  petrified:    { zeroScores: ['dex'], note: 'Turned to stone and unconscious.' },
  pinned:       { ac: -4, loseDexToAc: true, note: 'Held tight: can’t move; very limited actions.' },
  prone:        { meleeAttack: -4, note: '−4 on melee attacks; +4 AC against ranged attacks, −4 AC against melee.' },
  shaken:       { attack: -2, saves: -2, skills: { all: -2 }, abilityChecks: -2, note: '−2 on attacks, saves, skills and ability checks. Shaken again makes you frightened.' },
  sickened:     { attack: -2, damage: -2, saves: -2, skills: { all: -2 }, abilityChecks: -2, note: '−2 on attacks, damage, saves, skills and ability checks.' },
  staggered:    { note: 'Only a single move or standard action each turn.' },
  stunned:      { ac: -2, loseDexToAc: true, note: 'Drops everything held; can take no actions.' },
  unconscious:  { zeroScores: ['dex'], note: 'Knocked out and helpless.' },
};

export const CONDITION_NAMES = Object.keys(CONDITIONS);

/** Adds up the modifiers of every active condition. Unknown names are ignored. */
export function sumConditions(names = []) {
  const t = {
    attack: 0, meleeAttack: 0, damage: 0, saves: 0, ac: 0, initiative: 0, abilityChecks: 0,
    str: 0, dex: 0, skillsAll: 0, skillsByAbility: {}, skillsNamed: {}, loseDexToAc: false, halfSpeed: false, zeroScores: [],
  };
  for (const name of names) {
    const c = CONDITIONS[String(name).toLowerCase()];
    if (!c) continue;
    for (const k of ['attack', 'meleeAttack', 'damage', 'saves', 'ac', 'initiative', 'abilityChecks', 'str', 'dex']) {
      t[k] += c[k] || 0;
    }
    if (c.loseDexToAc) t.loseDexToAc = true;
    if (c.halfSpeed) t.halfSpeed = true;
    t.zeroScores.push(...(c.zeroScores || []));
    for (const [ab, n] of Object.entries(c.skills || {})) {
      if (ab === 'all') t.skillsAll += n;
      else t.skillsByAbility[ab] = (t.skillsByAbility[ab] || 0) + n;
    }
    for (const [sk, n] of Object.entries(c.skillsNamed || {})) t.skillsNamed[sk] = (t.skillsNamed[sk] || 0) + n;
  }
  // Penalties from different conditions stack (shaken + sickened = −4 to attacks).
  return t;
}

// Fear gets worse when it's piled on: shaken twice is frightened, and fear on top of fear is panicked.
// Fatigue does too: fatigued again is exhausted.
const WORSE = {
  shaken: { shaken: 'frightened', frightened: 'panicked' },
  frightened: { shaken: 'panicked', frightened: 'panicked' },
  fatigued: { fatigued: 'exhausted' },
};
// What a worse condition already covers, so the lesser one is taken away.
const COVERS = { frightened: ['shaken'], panicked: ['shaken', 'frightened'], exhausted: ['fatigued'] };

/**
 * What adding a condition really does, given the ones already there:
 * { add, remove: [names], note }. add is null when something worse already covers it (panicked and shaken again).
 */
export function addingCondition(current, name) {
  const has = new Set(current);
  let add = name;
  for (const existing of current) {
    const worse = WORSE[existing]?.[name];
    if (worse) add = worse;
  }
  if ((add === 'shaken' || add === 'frightened') && has.has('panicked')) add = null;
  if (add === 'fatigued' && has.has('exhausted')) add = null;
  const remove = add ? (COVERS[add] || []).filter((n) => has.has(n)) : [];
  let note = null;
  if (!add) note = `Already ${[...has].find((n) => n === 'panicked' || n === 'exhausted')}, which is worse.`;
  else if (add !== name) note = `${name[0].toUpperCase() + name.slice(1)} on top of ${remove.join(' and ')} makes it ${add}.`;
  return { add, remove, note };
}

const signed = (n) => (n < 0 ? `−${-n}` : `+${n}`);

/** What a set of conditions does to the numbers, in a few words, like "−2 attack, −2 saves, AC −2, loses Dex to AC". */
export function describeConditions(names = []) {
  const t = sumConditions(names);
  const parts = [];
  if (t.attack) parts.push(`${signed(t.attack)} attack`);
  if (t.meleeAttack) parts.push(`${signed(t.meleeAttack)} melee`);
  if (t.damage) parts.push(`${signed(t.damage)} damage`);
  if (t.saves) parts.push(`${signed(t.saves)} saves`);
  if (t.skillsAll) parts.push(`${signed(t.skillsAll)} skills`);
  if (t.ac) parts.push(`AC ${signed(t.ac)}`);
  if (t.loseDexToAc) parts.push('loses Dex to AC');
  if (t.zeroScores.length) parts.push(`${[...new Set(t.zeroScores)].map((s) => s[0].toUpperCase() + s.slice(1)).join(' and ')} 0`);
  if (t.str) parts.push(`Str ${signed(t.str)}`);
  if (t.dex) parts.push(`Dex ${signed(t.dex)}`);
  if (t.halfSpeed) parts.push('half speed');
  return parts.join(', ');
}

/**
 * A monster's AC with its conditions: flat penalties, and its Dex bonus gone when it loses Dex to AC
 * (helpless and the like set Dex to 0, a −5 modifier). dexMod is its Dexterity modifier.
 */
export function monsterAc(ac, names = [], dexMod = 0) {
  const t = sumConditions(names);
  let total = ac + t.ac;
  if (t.zeroScores.includes('dex')) total -= dexMod + 5;
  else if (t.loseDexToAc) total -= Math.max(0, dexMod);
  else if (t.dex) total += Math.floor((dexMod * 2 + t.dex) / 2) - dexMod;
  return total;
}
