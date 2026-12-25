// What a barbarian's (or skald's) rage powers do while raging, so the sheet keeps track of them like a game would.
// Powers that are always on in a rage go into the rage itself: bonuses, natural attacks, senses, speeds, immunities,
// and notes worked into rolls ("+5 on saves against spells"). Powers used once per rage, for some rounds, or as a
// stance become their own actions, which only start while raging and end with the rage.
// Each power comes in as { name, text } with its numbers already worked out for the class level (featureAt).

const b = (stat, type, value) => ({ stat, type, value });
const key = (name) => String(name).toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const first = (re, text, fallback = 0) => { const m = re.exec(text); return m ? Number(m[1]) : fallback; };
const sentence = (text) => (String(text).match(/^[^.]*\./) || [String(text)])[0].trim();
const ENERGIES = ['acid', 'cold', 'electricity', 'fire', 'sonic'];
// A resistance to an energy type the player picks, which isn't stored, so it stays a note.
const PICKED = /chosen (?:energy|type)|energy type (?:is )?chosen|choose an energy|type chosen|chosen when/i;

// Natural attacks a power gives: [name, count, Medium damage].
const ATTACKS = {
  'animal-fury': ['bite', 1, '1d4'],
  'atavism-totem-lesser': ['bite', 1, '1d4'],
  'beast-totem-lesser': ['claw', 2, '1d6'],
  'abyssal-blood-lesser': ['claw', 2, '1d6'],
  'draconic-blood-lesser': ['claw', 2, '1d6'],
  'fiend-totem-lesser': ['gore', 1, '1d8'],
};
// Powers that make a bite hit as one size larger (1d4 becomes 1d6), or a die type bigger.
const BIGGER_BITE = ['greater-animal-fury', 'tyrant-totem-lesser', 'hive-totem-toxicity'];
const SENSES = { 'low-light-vision': 'low-light vision', scent: 'scent', 'night-vision': 'darkvision 60 ft.', 'moon-totem-lesser': 'darkvision 30 ft.' };
const IMMUNE = { 'fearless-rage': 'the shaken and frightened conditions', 'internal-fortitude': 'the sickened and nauseated conditions', 'unrestrained-rage': 'paralysis' };

/**
 * powers: [{ name, text }] picked and reached. x: { lv (class level), m (ability modifiers), land (base land speed),
 * needs (the rage's action key, like 'rage') }.
 * Returns { bonuses, dice, grants: { attacks, senses, speeds, situational }, actions, others } where others are the
 * names of powers with nothing to track (they're read from the class features).
 */
export function ragePowerEffects(powers, x) {
  const names = new Set(powers.map((p) => key(p.name)));
  const bonuses = [];
  const dice = [];
  const grants = { attacks: [], senses: [], speeds: [], situational: [], from: 'Rage powers' };
  const actions = [];
  const others = [];
  const note = (target, text, from) => grants.situational.push([target, text, from]);
  const action = (p, a) => actions.push({ key: `rp-${key(p.name)}`, name: p.name, needs: [x.needs], from: 'Rage power', ...a });
  // "This bonus increases by 1 for each chaos totem rage power she has": the others of the family picked.
  const totemCount = (p) => {
    const m = /increases by \+?1 for each (?:additional )?([a-z ]+?) (?:rage )?power/i.exec(p.text);
    if (!m) return 0;
    const family = m[1].replace(/ rage$/, '').toLowerCase();
    return Math.max(0, powers.filter((q) => q.name.toLowerCase().includes(family)).length - 1);
  };

  for (const p of powers) {
    const k = key(p.name);
    const t = p.text;
    const n = first(/[+]?(\d+)\s*(?:[a-z]+ ){0,2}bonus/i, t);
    // Natural attacks.
    if (ATTACKS[k]) {
      const [name, count, die] = ATTACKS[k];
      if (name === 'bite' && grants.attacks.some((a) => a.name === 'bite')) continue;
      grants.attacks.push({ name, count, damage: die, plus: [], secondary: false, from: p.name });
      continue;
    }
    // Spirit wisps attack with the barbarian's base attack and Charisma.
    if (k === 'spirit-totem-lesser') {
      grants.attacks.push({ name: 'spirit slam', count: 1, damage: '1d4', plus: [], hitWith: 'cha', note: 'spirit wisps, negative energy, against an adjacent living foe', from: p.name });
      continue;
    }
    // Bigger bites and claws are applied once all the attacks are in, below.
    if (BIGGER_BITE.includes(k) || k === 'beast-totem-greater') continue;
    if (SENSES[k]) { grants.senses.push(SENSES[k]); continue; }
    if (IMMUNE[k]) { note('saves', `Immune to ${IMMUNE[k]}`, p.name); continue; }
    switch (k) {
      case 'superstition': note('saves', `+${n} on saves against spells, spell-like abilities and supernatural abilities`, p.name); continue;
      case 'beast-totem': bonuses.push(b('ac', 'natural', n)); continue;
      case 'increased-damage-reduction': bonuses.push(b('dr+', '—', first(/increases by (\d+)/i, t, 1))); continue;
      case 'raging-climber': case 'raging-swimmer': {
        const mode = k === 'raging-climber' ? 'climb' : 'swim';
        if (!names.has(`bestial-${k.split('-')[1]}`)) grants.speeds.push(`${mode} ${Math.floor(x.land / 2 / 5) * 5} ft.`);
        bonuses.push(b(`skill:${mode === 'climb' ? 'Climb' : 'Swim'}`, 'enhancement', first(/\+(\d+) enhancement/i, t, x.lv)));
        continue;
      }
      case 'bestial-climber': grants.speeds.push(`climb ${x.land} ft.`); continue;
      case 'bestial-swimmer': grants.speeds.push(`swim ${x.land} ft.`); continue;
      case 'raging-leaper': note('skills', `+${first(/\+(\d+) bonus on Acrobatics/i, t, x.lv)} Acrobatics to jump, always with a running start`, p.name); continue;
      case 'raging-flyer': bonuses.push(b('skill:Fly', 'enhancement', x.lv)); continue;
      case 'greater-elemental-blood': case 'elemental-blood-greater': grants.speeds.push('burrow 30 ft.'); continue;
      case 'earth-totem': grants.speeds.push('burrow 20 ft. (sand, loose soil or gravel)'); continue;
      case 'dragon-totem': {
        const more = 1 + Math.max(0, totemCount(p));
        bonuses.push(b('skill:Perception', 'untyped', more));
        note('saves', `+${more} on saves against fear, paralysis and sleep effects`, p.name);
        continue;
      }
      case 'swift-foot': bonuses.push(b('speed', 'untyped', 5)); continue;
      case 'chaos-totem': bonuses.push(b('skill:Escape Artist', 'untyped', n)); continue;
      case 'draconic-blood': bonuses.push(b('ac', 'natural', first(/\+(\d+) natural armor/i, t, 1))); note('other', 'Resistance 5 to the energy type picked for draconic blood', p.name); continue;
      case 'infernal-blood-greater': note('saves', `+${n} on saves against enchantment and fear effects`, p.name); continue;
      case 'abyssal-bloodrage': {
        // The bloodrage's Strength bonus goes up (+2, +4 at 16th, +6 at 20th) and its AC penalty becomes −4.
        const more = [...t.matchAll(/increases by (\d+)/gi)].map((m) => Number(m[1])).at(-1) || 2;
        bonuses.push(b('str', 'untyped', more), b('ac', 'untyped', -2));
        continue;
      }
      case 'calm-stance': action(p, { stance: true, undoRage: true, note: 'no rage bonuses or penalties except the temporary hit points' }); continue;
      case 'reckless-abandon': {
        // Core Rulebook: −1 AC for +1 attack, both growing by 1 at 4th level and every 4 levels after.
        const r = 1 + Math.floor(x.lv / 4);
        action(p, { key: 'rp-reckless-abandon', bonuses: [b('attack', 'untyped', r), b('ac', 'untyped', -r)], note: 'until you stop it' });
        continue;
      }
      case 'abyssal-blood':
        action(p, { daily: 'Abyssal Blood', sizeStep: 1, bonuses: [b('str', 'size', 2), b('dex', 'size', -2)], note: 'one size larger, as enlarge person, for the rest of the rage' });
        continue;
      case 'moment-of-clarity':
        action(p, { oncePer: x.needs, rounds: 1, undoRage: true, note: 'no rage bonuses or penalties for 1 round' });
        continue;
      case 'renewed-vigor':
        action(p, { daily: 'Renewed Vigor', instant: true, heal: `${first(/heals (\d+)d8/i, t, 1)}d8+${Math.max(0, x.m.con)}`, note: 'heals that much as a standard action' });
        continue;
      default:
    }
    // Stances (Pathfinder Unchained): one at a time, for the rest of the rage.
    if (/\bstance rage power\b/i.test(t)) {
      const st = [];
      if (k === 'accurate-stance') st.push(b('attack:melee', 'competence', n));
      if (k === 'powerful-stance') st.push(b('damage:melee', 'competence', n));
      if (k === 'reckless-stance') { st.push(b('attack', 'untyped', n)); st.push(b('ac', 'untyped', -first(/\+?(\d+) penalty to AC/i, t, 2))); }
      if (k === 'strength-stance') { st.push(b('cmb', 'competence', n)); st.push(b('cmd', 'competence', n)); }
      if (k === 'guarded-stance') st.push(b('ac', 'dodge', n));
      action(p, { stance: true, bonuses: st, note: st.length ? undefined : sentence(t.replace(/^[^.]*\.\s*/, '')) });
      continue;
    }
    // Core guarded stance and rolling dodge: a dodge bonus for rounds equal to the Constitution modifier.
    if (k === 'guarded-stance' || k === 'rolling-dodge') {
      const vs = k === 'rolling-dodge' ? 'ranged' : 'melee';
      action(p, { rounds: Math.max(1, x.m.con), situational: [['ac', `+${n} dodge to AC against ${vs} attacks`, p.name]], note: `+${n} dodge to AC against ${vs} attacks` });
      continue;
    }
    // Once per rage: a button that spends the use (and lasts a round if the power says so).
    if (/once per rage/i.test(t)) {
      const round = /for 1 round|until the start of (?:her|his) next turn/i.test(t);
      const lesserElemental = k === 'elemental-rage-lesser';
      action(p, { oncePer: x.needs, ...(round ? { rounds: 1 } : { instant: true }), ...(lesserElemental && { dice: '1d6 energy' }), note: sentence(t) });
      continue;
    }
    // Always on: extra energy damage on melee attacks.
    if (k === 'elemental-rage') { dice.push('1d6 energy'); continue; }
    const linnorm = /^linnorm-death-curse/.test(k) && /additional 1 point of (\w+) (?:energy )?damage/i.exec(t);
    if (linnorm) { dice.push(`1 ${linnorm[1].replace('negative', 'negative energy')}`); continue; }
    // Always on: resistances and damage reduction ("resistance 5 to acid and cold", "fire resistance 10", "DR/lawful equal to 6").
    const res = /resistance (\d+) (?:to|against) ((?:acid|cold|electricity|fire|sonic)(?:,? (?:and )?(?:acid|cold|electricity|fire|sonic))*)/i.exec(t)
      || /((?:acid|cold|electricity|fire|sonic)) resistance (\d+)/i.exec(t);
    const drAlign = /DR\/(\w+) equal to (\d+)/i.exec(t);
    if (drAlign) bonuses.push(b('dr', drAlign[1], Number(drAlign[2])));
    if (res && !PICKED.test(t)) {
      // "At 16th level, these resistances increase to 10."
      const amount = Number((/resistances? increases? to (\d+)/i.exec(t) || [])[1] || (/^\d/.test(res[1]) ? res[1] : res[2]));
      const kinds = (/^\d/.test(res[1]) ? res[2] : res[1]).toLowerCase();
      for (const e of ENERGIES) if (kinds.includes(e)) bonuses.push(b(`resist:${e}`, 'untyped', amount));
    }
    // Always on: a bonus on saves against something ("+2 on saving throws against acid damage, death effects...").
    const save = /\+(\d+) (?:[a-z]+ )?bonus on (?:all )?(?:saving throws|(Fortitude|Reflex|Will) saves) (?:against|made to resist) ([^.]+)/i.exec(t);
    if (save) {
      const more = Number(save[1]) + totemCount(p);
      note('saves', `+${more} on ${save[2] ? `${save[2]} ` : ''}saves against ${save[3].replace(/^the effects of /, '')}`, p.name);
    }
    // A skill bonus some of the time: "+6 bonus on Perception checks to pinpoint the location of an unseen creature".
    const skill = /\+(\d+) (?:[a-z]+ )?bonus on ([A-Z][a-z]+(?: [A-Z][a-z]+)?) checks (to|when|against|made to) ([^.]+)/.exec(t);
    if (skill) note('skills', `+${skill[1]} ${skill[2]} ${skill[3] === 'made to' ? 'to' : skill[3]} ${skill[4]}`, p.name);
    const acVs = /\+(\d+) (deflection|insight|dodge) bonus to (?:AC|Armor Class) against ([^.]+?)(?: and an? \+|\.|$)/i.exec(t);
    if (acVs) note('ac', `+${Number(acVs[1]) + totemCount(p)} ${acVs[2]} to AC against ${acVs[3]}`, p.name);
    if (drAlign || (res && !PICKED.test(t)) || save || acVs || skill) continue;
    if (readPlain(p, t)) continue;
    others.push(p.name);
  }

  // Bloodline powers and others said in plain words: natural attacks, immunities, speeds, senses, reach, more DR, and
  // choices made when the rage starts (a bigger size, a spell's effect).
  function readPlain(p, t) {
    const plain = t.replace(/\s*\([^)]*\)/g, '');
    let hit = false;
    const nat = /\b(two|a|an) (claw|bite|gore|slam|tail slap|talon)s? attacks?\b/i.exec(plain);
    if (nat && !/\b(?:bite attack with|with (?:your|her|his) bite)\b/i.test(plain)) {
      const dice = [...plain.matchAll(/\b(?:deals?|dealing|increases? to) (\d+d\d+)/gi)].map((m) => m[1]);
      grants.attacks.push({ name: nat[2].toLowerCase(), count: nat[1].toLowerCase() === 'two' ? 2 : 1, damage: dice.at(-1) || '1d6', plus: [], secondary: false, from: p.name });
      hit = true;
    }
    const imm = /\b(?:become|are|is) immune to ([^.]+)/i.exec(plain);
    if (imm && !/effects of black blood/i.test(imm[1])) { note('saves', `Immune to ${imm[1].replace(/,?\s+and to /, ', ')}`, p.name); hit = true; }
    for (const m of plain.matchAll(/\b(swim|climb|fly|burrow) speed of (\d+) feet/gi)) {
      const more = new RegExp(`${m[1]} speed increases to (\\d+) feet`, 'i').exec(plain);
      grants.speeds.push(`${m[1].toLowerCase()} ${more ? more[1] : m[2]} ft.`);
      hit = true;
    }
    for (const m of plain.matchAll(/\b(darkvision|blindsense|blindsight|tremorsense)(?: with a range of| to a range of| out to)? (\d+) feet(?! in water)(?!\s*(?:when |while )?(?:in|under) ?water)/gi)) {
      grants.senses.push(`${m[1].toLowerCase()} ${m[2]} ft.`);
      hit = true;
    }
    const reach = /\breach increases by (\d+) feet/i.exec(plain);
    if (reach) { note('other', `Reach +${reach[1]} ft.`, p.name); hit = true; }
    const dr = /\bdamage reduction increases by (\d+)/i.exec(plain);
    if (dr) { bonuses.push(b('dr+', '—', Number(dr[1]))); hit = true; }
    if (/when entering a (?:blood)?rage,? you can choose/i.test(plain)) {
      const big = /one size category larger/i.test(plain);
      action(p, { ...(big && { sizeStep: 1, bonuses: [b('str', 'size', 2), b('dex', 'size', -2)] }), note: sentence(plain.replace(/^At \d+\w* level,\s*/i, '')) });
      hit = true;
    }
    return hit;
  }

  // A bite one size larger, and a greater beast totem's 1d8 claws that crit at ×3.
  const bite = grants.attacks.find((a) => a.name === 'bite');
  if (bite && BIGGER_BITE.some((k) => names.has(k))) bite.damage = '1d6';
  const claws = grants.attacks.find((a) => a.name === 'claw' && key(a.from) === 'beast-totem-lesser');
  if (claws && names.has('beast-totem-greater')) { claws.damage = '1d8'; claws.crit = '×3'; claws.plus = ['pounce']; }
  const wisps = grants.attacks.find((a) => a.name === 'spirit slam');
  if (wisps && names.has('spirit-totem-greater')) { wisps.damage = '1d6'; wisps.note = 'spirit wisps, negative energy, against a living foe up to 15 feet away'; }
  if (names.has('beast-totem-greater')) note('other', 'Pounce: a full attack at the end of a charge', 'Greater Beast Totem');
  return { bonuses, dice, grants, actions, others };
}
