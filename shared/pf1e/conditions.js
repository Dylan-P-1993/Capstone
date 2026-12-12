// Core Rulebook conditions and how they change the sheet.
// `loseDexToAc` means the character loses their Dex bonus to AC.
// `zeroScores` lists ability scores that drop to 0, like Dex when helpless.
// Conditions that don't change any numbers just have a note.
export const CONDITIONS = {
  blinded:      { ac: -2, loseDexToAc: true, skills: { Str: -4, Dex: -4 }, note: 'Everything has total concealment; half speed.' },
  confused:     { note: 'Roll d% each round to see what you do.' },
  dazed:        { note: 'Can take no actions.' },
  dazzled:      { attack: -1, skillsNamed: { Perception: -1 }, note: 'Unable to see well.' },
  deafened:     { initiative: -4, skillsNamed: { Perception: -4 }, note: '20% spell failure on verbal spells.' },
  entangled:    { attack: -2, dex: -4, note: 'Half speed; can\'t run or charge.' },
  exhausted:    { str: -6, dex: -6, note: 'Half speed.' },
  fatigued:     { str: -2, dex: -2, note: 'Can\'t run or charge.' },
  'flat-footed':{ loseDexToAc: true, note: 'No attacks of opportunity.' },
  frightened:   { attack: -2, saves: -2, skills: { all: -2 }, abilityChecks: -2, note: 'Flees from the source of fear.' },
  grappled:     { attack: -2, dex: -4, note: 'Can\'t move or take actions that need two hands. The −2 doesn\'t apply to grapple checks.' },
  helpless:     { zeroScores: ['dex'], note: 'Melee attacks get +4; can be coup de grâced.' },
  nauseated:    { note: 'Only a single move action per turn.' },
  panicked:     { attack: -2, saves: -2, skills: { all: -2 }, abilityChecks: -2, note: 'Drops what it holds and flees.' },
  paralyzed:    { zeroScores: ['dex', 'str'], note: 'Helpless; can take purely mental actions.' },
  pinned:       { ac: -4, loseDexToAc: true, note: 'Tightly bound; very limited actions.' },
  prone:        { meleeAttack: -4, note: '+4 AC against ranged attacks, −4 AC against melee.' },
  shaken:       { attack: -2, saves: -2, skills: { all: -2 }, abilityChecks: -2 },
  sickened:     { attack: -2, damage: -2, saves: -2, skills: { all: -2 }, abilityChecks: -2 },
  staggered:    { note: 'Only a single move or standard action per turn.' },
  stunned:      { ac: -2, loseDexToAc: true, note: 'Drops everything held; can take no actions.' },
};

export const CONDITION_NAMES = Object.keys(CONDITIONS);

/** Adds up the modifiers of every active condition. Unknown names are ignored. */
export function sumConditions(names = []) {
  const t = {
    attack: 0, meleeAttack: 0, damage: 0, saves: 0, ac: 0, initiative: 0,
    str: 0, dex: 0, skillsAll: 0, skillsByAbility: {}, skillsNamed: {}, loseDexToAc: false, zeroScores: [],
  };
  for (const name of names) {
    const c = CONDITIONS[String(name).toLowerCase()];
    if (!c) continue;
    for (const k of ['attack', 'meleeAttack', 'damage', 'saves', 'ac', 'initiative', 'str', 'dex']) {
      t[k] += c[k] || 0;
    }
    if (c.loseDexToAc) t.loseDexToAc = true;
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
