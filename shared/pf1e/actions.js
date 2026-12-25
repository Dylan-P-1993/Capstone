// Abilities a character switches on in play, like rage, smite evil or Power Attack. Starting one puts an effect on the
// sheet that changes the numbers, spends its daily use (each round for rage and the like), and ends the way the rules say.
// Each action: { key, name, from, bonuses, note, daily (name of the daily use it spends), perRound, rounds (how long it
// lasts, or null until stopped), untilTurn (ends at the start of your next turn), tempHp, dice (extra weapon damage),
// afterEnd ({ condition, rounds } or { condition, times } for times the rounds it lasted), blockedBy (conditions),
// target (needs a target named), options (a pick, each with its own bonuses and note), party (allies can share it) }.

import { wildShapeForms, shifterForms } from './forms.js';
import { ragePowerEffects } from './ragePowers.js';
import { aspectOptions } from './animalFocus.js';

const b = (stat, type, value) => ({ stat, type, value });
const SKILL_NAMES = ['Bluff', 'Knowledge', 'Perception', 'Sense Motive', 'Survival'];
const skillsUp = (type, n) => SKILL_NAMES.map((s) => b(`skill:${s}`, type, n));
const NO_CONCENTRATION = 'no Cha-, Dex- or Int-based skills except Acrobatics, Fly, Intimidate and Ride; no spells or anything that needs concentration';
// The alignment opposite a character's, for DR: good or evil first, then law or chaos; none for true neutral.
const opposite = (al = '') => ({ G: 'evil', E: 'good' }[al[1]] || { L: 'chaotic', C: 'lawful' }[al[0]] || null);
const sneak = (dice) => ({ key: 'sneak-attack', name: 'Sneak attack', dice: `${dice}d6`, note: 'precision damage against a flat-footed or flanked foe' });

// Class abilities by class (the last part of its id) and feature name, so an archetype that replaces the feature takes it
// away. Each is [the level it comes at, what it is at the class's level with the character's numbers].
const CLASS_ACTIONS = {
  barbarian: {
    rage: [1, (lv) => {
      const n = lv >= 20 ? 8 : lv >= 11 ? 6 : 4;
      return {
        key: 'rage', name: 'Rage', daily: 'Rage', perRound: true, blockedBy: ['fatigued', 'exhausted'],
        bonuses: [b('str', 'morale', n), b('con', 'morale', n), b('will', 'morale', n / 2), b('ac', 'untyped', -2)],
        note: NO_CONCENTRATION,
        // Tireless rage (17th level): no fatigue afterward.
        ...(lv < 17 && { afterEnd: { condition: 'fatigued', times: 2 } }),
      };
    }],
  },
  'barbarian-unchained': {
    rage: [1, (lv, x) => {
      const n = lv >= 20 ? 4 : lv >= 11 ? 3 : 2;
      return {
        key: 'rage', name: 'Rage', daily: 'Rage', perRound: true, blockedBy: ['fatigued', 'exhausted'], tempHp: n * x.hd,
        bonuses: [b('attack:melee', 'morale', n), b('damage:melee', 'morale', n), b('will', 'morale', n), b('ac', 'untyped', -2)],
        note: `${NO_CONCENTRATION}; thrown weapons get the damage bonus too`,
        ...(lv < 17 && { afterEnd: { condition: 'fatigued', rounds: 10 } }),
      };
    }],
  },
  bloodrager: {
    bloodrage: [1, (lv) => {
      const n = lv >= 20 ? 8 : lv >= 11 ? 6 : 4;
      return {
        key: 'bloodrage', name: 'Bloodrage', daily: 'Bloodrage', perRound: true, blockedBy: ['fatigued', 'exhausted'],
        bonuses: [b('str', 'morale', n), b('con', 'morale', n), b('will', 'morale', n / 2), b('ac', 'untyped', -2)],
        note: NO_CONCENTRATION,
        ...(lv < 17 && { afterEnd: { condition: 'fatigued', times: 2 } }),
      };
    }],
  },
  skald: {
    'raging song': [1, (lv) => {
      const sc = lv >= 16 ? 6 : lv >= 8 ? 4 : 2;
      const will = 1 + Math.floor(lv / 4);
      return {
        key: 'inspired-rage', name: 'Inspired rage', daily: 'Raging Song', perRound: true, party: true,
        bonuses: [b('str', 'morale', sc), b('con', 'morale', sc), b('will', 'morale', will), b('ac', 'untyped', -1)],
        note: 'allies who accept it can’t use Cha-, Dex- or Int-based skills except Acrobatics, Fly, Intimidate and Ride, or concentrate; no fatigue afterward',
      };
    }],
  },
  bard: {
    'inspire courage': [1, (lv) => {
      const n = lv >= 17 ? 4 : lv >= 11 ? 3 : lv >= 5 ? 2 : 1;
      return {
        key: 'inspire-courage', name: 'Inspire courage', daily: 'Bardic Performance', perRound: true, party: true,
        bonuses: [b('attack', 'competence', n), b('damage', 'competence', n)],
        note: `+${n} competence on saves against charm and fear; allies must hear the bard`,
      };
    }],
  },
  paladin: {
    'smite evil': [1, (lv, x) => ({
      key: 'smite', name: 'Smite evil', daily: 'Smite Evil', target: true,
      bonuses: [b('attack', 'untyped', Math.max(0, x.m.cha)), b('damage', 'untyped', lv)],
      note: `+${Math.max(0, x.m.cha)} deflection to AC against the target; double damage on the first hit against an evil outsider, dragon or undead; bypasses its DR`,
    })],
  },
  antipaladin: {
    'smite good': [1, (lv, x) => ({
      key: 'smite', name: 'Smite good', daily: 'Smite Good', target: true,
      bonuses: [b('attack', 'untyped', Math.max(0, x.m.cha)), b('damage', 'untyped', lv)],
      note: `+${Math.max(0, x.m.cha)} deflection to AC against the target; double damage on the first hit against a good outsider, dragon or paladin; bypasses its DR`,
    })],
  },
  cavalier: {
    challenge: [1, (lv) => ({
      key: 'challenge', name: 'Challenge', daily: 'Challenge', target: true,
      bonuses: [b('damage:melee', 'untyped', lv), b('ac', 'untyped', -2)],
      note: 'the damage is only against the target; the −2 AC is against everyone else; lasts until the target falls or the fight ends',
    })],
  },
  samurai: {
    challenge: [1, (lv) => ({
      key: 'challenge', name: 'Challenge', daily: 'Challenge', target: true,
      bonuses: [b('damage:melee', 'untyped', lv), b('ac', 'untyped', -2)],
      note: 'the damage is only against the target; the −2 AC is against everyone else; lasts until the target falls or the fight ends',
    })],
  },
  slayer: {
    'studied target': [1, (lv) => {
      const n = 1 + Math.floor(lv / 5);
      return {
        key: 'studied-target', name: 'Studied target', target: true, most: n,
        bonuses: [b('attack', 'untyped', n), b('damage', 'untyped', n), ...skillsUp('untyped', n)],
        note: `only against the target (Bluff, Knowledge, Perception, Sense Motive and Survival checks about it); up to ${n} targets at once`,
      };
    }],
    'sneak attack': [3, (lv) => sneak(Math.floor(lv / 3))],
  },
  investigator: {
    'studied combat': [4, (lv, x) => ({
      key: 'studied-combat', name: 'Studied combat', target: true, rounds: Math.max(1, x.m.int),
      bonuses: [b('attack:melee', 'insight', Math.floor(lv / 2)), b('damage', 'untyped', Math.floor(lv / 2))],
      dice: `${Math.floor((lv - 2) / 2)}d6`,
      note: `only against the target; the ${Math.floor((lv - 2) / 2)}d6 is studied strike, which ends the study when used; a target can’t be studied again for 24 hours without spending inspiration`,
    })],
  },
  ranger: {
    'favored enemy': [1, (lv) => ({
      key: 'favored-enemy', name: 'Favored enemy', target: true,
      options: Array.from({ length: 1 + Math.floor(lv / 5) }, (_, i) => 2 + 2 * i).map((n) => ({
        value: String(n), label: `+${n}`, bonuses: [b('attack', 'untyped', n), b('damage', 'untyped', n), ...skillsUp('untyped', n)],
      })),
      note: 'against creatures of the chosen type: attack, damage, and Bluff, Knowledge, Perception, Sense Motive and Survival',
    })],
  },
  inquisitor: {
    judgment: [1, (lv, x) => {
      const three = 1 + Math.floor(lv / 3);
      const five = 1 + Math.floor(lv / 5);
      return {
        key: 'judgment', name: 'Judgment', daily: 'Judgment',
        options: [
          { value: 'destruction', label: `Destruction (+${three} damage)`, bonuses: [b('damage', 'sacred', three)] },
          { value: 'healing', label: `Healing (fast healing ${three})`, note: `fast healing ${three}` },
          { value: 'justice', label: `Justice (+${five} attack)`, bonuses: [b('attack', 'sacred', five)], ...(lv >= 10 && { note: 'doubled to confirm critical hits' }) },
          { value: 'piercing', label: `Piercing (+${three} concentration)`, note: `+${three} on concentration checks and caster level checks against spell resistance` },
          { value: 'protection', label: `Protection (+${five} AC)`, bonuses: [b('ac', 'sacred', five)], ...(lv >= 10 && { note: 'doubled against critical confirmations' }) },
          { value: 'purity', label: `Purity (+${five} saves)`, bonuses: [b('saves', 'sacred', five)], ...(lv >= 10 && { note: 'doubled against curses, diseases and poisons' }) },
          { value: 'resiliency', label: `Resiliency (DR ${five})`, bonuses: [b('dr', (lv >= 10 && opposite(x.alignment)) || 'magic', five)] },
          ...['acid', 'cold', 'electricity', 'fire', 'sonic'].map((e) => ({
            value: `resistance-${e}`, label: `Resistance (${e} ${2 * three})`, bonuses: [b(`resist:${e}`, 'sacred', 2 * three)],
          })),
          { value: 'smiting', label: 'Smiting', note: `weapons count as magic${lv >= 6 ? ', and as the inquisitor’s alignment' : ''}${lv >= 10 ? ', and as adamantine' : ''} to get past DR` },
        ],
        note: 'lasts until the fight ends',
      };
    }],
    bane: [5, (lv) => ({
      key: 'bane', name: 'Bane', daily: 'Bane', perRound: true, target: true,
      bonuses: [b('attack', 'enhancement', 2), b('damage', 'enhancement', 2)], dice: lv >= 12 ? '4d6' : '2d6',
      note: 'one weapon, against the chosen creature type',
    })],
  },
  alchemist: {
    mutagen: [1, (lv) => ({
      key: 'mutagen', name: 'Mutagen', rounds: 100 * lv,
      options: [['str', 'int'], ['dex', 'wis'], ['con', 'cha']].map(([up, down]) => ({
        value: up, label: `${up.toUpperCase()} +4, ${down.toUpperCase()} −2`,
        bonuses: [b(up, 'alchemical', 4), b(down, 'untyped', -2), b('ac', 'natural', 2)],
      })),
      note: '+2 natural armor',
    })],
  },
  magus: {
    'arcane pool': [1, (lv) => {
      const n = Math.min(5, 1 + Math.floor((lv - 1) / 4));
      return {
        key: 'arcane-pool', name: 'Arcane pool weapon', daily: 'Arcane Pool', rounds: 10,
        bonuses: [b('attack', 'enhancement', n), b('damage', 'enhancement', n)],
        note: `+${n} enhancement to one weapon for 1 minute (stacks with its own, up to +5)`,
      };
    }],
  },
  // Wild shape: pick a form and the creature; it sets the druid's size and gives the form's bonuses, natural attacks,
  // speeds and senses for 1 hour per druid level. Archetypes that change it ("functions at her druid level – 2") lower it.
  druid: {
    'wild shape': [4, (lv) => ({
      key: 'wild-shape', name: 'Wild shape', daily: lv >= 20 ? null : 'Wild Shape', rounds: 600 * lv, options: wildShapeForms(lv),
      note: 'gear melds into the form; no speaking, and no spells without Natural Spell',
    }), (text) => {
      const minus = /druid level\s*[–−-]\s*(\d+)/i.exec(text || '');
      const at = /(?:gains this ability at|^at) (\d+)(?:st|nd|rd|th) level/i.exec(text || '');
      return minus ? { minus: Number(minus[1]), at: at ? Number(at[1]) : 4 } : null;
    }],
  },
  shifter: {
    'wild shape': [4, () => ({
      key: 'wild-shape', name: 'Wild shape', daily: 'Wild Shape', rounds: 600, options: shifterForms(),
      note: 'each hour spends one; the aspect’s major form abilities apply',
    })],
  },
  // Animal focus: an aspect for a minute at a time out of the hunter's minutes a day; two at once from 8th level.
  hunter: {
    'animal focus': [1, (lv) => ({
      key: 'animal-focus', name: 'Animal focus', daily: 'Animal Focus', rounds: 10, options: aspectOptions(lv),
      ...(lv >= 8 && { most: 2, sharedUse: true }),
      note: `each start is 1 minute (10 rounds)${lv >= 8 ? '; a second aspect at the same time costs nothing more' : ''}; the companion’s aspect is set on its page`,
    })],
  },
  rogue: { 'sneak attack': [1, (lv) => sneak(Math.ceil(lv / 2))] },
  'rogue-unchained': { 'sneak attack': [1, (lv) => sneak(Math.ceil(lv / 2))] },
  ninja: { 'sneak attack': [1, (lv) => sneak(Math.ceil(lv / 2))] },
  'arcane-trickster': { 'sneak attack': [2, (lv) => sneak(Math.floor(lv / 2))] },
  assassin: { 'sneak attack': [1, (lv) => sneak(Math.ceil(lv / 2))] },
  'master-spy': { 'sneak attack': [1, (lv) => sneak(1 + Math.floor((lv - 1) / 3))] },
};

/**
 * The actions a character's classes give, keyed so they don't repeat (two classes' sneak attack add up their dice).
 * classes: [{ id, name, levels }]; replacedFor(cls) gives what its archetypes replace ([{ base }]).
 * x: { m (ability modifiers), hd, alignment, land (base land speed), archText (cls, feature) -> the text of an archetype's
 * feature by that name, ragePowers (cls) -> [{ name, text }] the class's rage powers picked }
 * A rage (or a skald's inspired rage) carries its rage powers: their bonuses, attacks and senses, and their own actions
 * (once per rage, stances), which only start while it's on.
 */
export function classActions(classes, replacedFor, x) {
  const out = [];
  for (const cls of classes) {
    const slug = String(cls.id).split('/').pop();
    const replaced = replacedFor(cls);
    for (const [feature, [at, fn, changed]] of Object.entries(CLASS_ACTIONS[slug] || {})) {
      // An archetype that only changes the feature (a druid's wild shape at her level – 2) keeps it, at a lower level.
      const text = replaced.some((r) => r.base === feature) ? x.archText?.(cls, feature) : null;
      const change = text != null && changed ? changed(text) : null;
      const lv = change ? cls.levels - change.minus : cls.levels;
      if (cls.levels < (change ? change.at : at) || lv < 1 || (replaced.some((r) => r.base === feature) && !change)) continue;
      const a = { ...fn(lv, x), from: cls.name, classId: cls.id };
      // Rage powers go with a rage; a bloodrager's bloodline powers with a bloodrage.
      const powers = ['rage', 'inspired-rage'].includes(a.key) ? x.ragePowers?.(cls) || [] : a.key === 'bloodrage' ? x.bloodline?.(cls) || [] : [];
      const after = [];
      if (powers.length) {
        const rp = ragePowerEffects(powers, { lv, m: x.m, land: x.land || 30, needs: a.key });
        a.bonuses = [...(a.bonuses || []), ...rp.bonuses];
        if (rp.dice.length) a.dice = [a.dice, ...rp.dice].filter(Boolean).join(' + ');
        a.grants = rp.grants;
        a.powers = powers.map((p) => p.name);
        if (a.key === 'bloodrage') a.powersLabel = 'Bloodline powers';
        after.push(...rp.actions.map((more) => ({ ...more, classId: cls.id })).filter((more) => !out.some((o) => o.key === more.key)));
      }
      const had = out.find((o) => o.key === a.key);
      // Sneak attack from two classes adds up.
      if (had && a.key === 'sneak-attack') {
        had.dice = `${Number(had.dice.split('d')[0]) + Number(a.dice.split('d')[0])}d6`;
        continue;
      }
      if (had) continue;
      out.push(a, ...after);
    }
  }
  return out;
}

/**
 * Combat options anyone can take, and the ones feats give.
 * x: { bab, featIds, acrobaticsRanks, casterLevel }
 */
export function generalActions(x) {
  const has = (slug) => x.featIds.some((id) => id.endsWith(`feats/${slug}`));
  const steps = 1 + Math.floor(x.bab / 4);
  const trained = x.acrobaticsRanks >= 3;
  const out = [
    { key: 'charge', name: 'Charge', untilTurn: true, bonuses: [b('attack', 'untyped', 2), b('ac', 'untyped', -2)], note: 'the +2 is for the charge attack; −2 AC until your next turn' },
    { key: 'fighting-defensively', name: 'Fighting defensively', untilTurn: true, bonuses: [b('attack', 'untyped', -4), b('ac', 'dodge', trained ? 3 : 2)] },
    { key: 'total-defense', name: 'Total defense', untilTurn: true, bonuses: [b('ac', 'dodge', trained ? 6 : 4)], note: 'no attacks this round' },
    { key: 'flanking', name: 'Flanking', bonuses: [b('attack:melee', 'untyped', 2)], note: 'against a flanked foe' },
  ];
  if (has('power-attack')) {
    out.push({ key: 'power-attack', name: 'Power Attack', bonuses: [b('power-attack', 'untyped', steps)],
      note: `−${steps} melee attack and CMB, +${2 * steps} melee damage (+${3 * steps} two-handed)` });
  }
  if (has('deadly-aim')) {
    out.push({ key: 'deadly-aim', name: 'Deadly Aim', bonuses: [b('deadly-aim', 'untyped', steps)], note: `−${steps} ranged attack, +${2 * steps} ranged damage` });
  }
  if (has('combat-expertise')) {
    out.push({ key: 'combat-expertise', name: 'Combat Expertise', untilTurn: true,
      bonuses: [b('attack:melee', 'untyped', -steps), b('ac', 'dodge', steps)], note: `−${steps} melee attack and CMB` });
  }
  if (has('arcane-strike')) {
    const n = 1 + Math.floor((x.casterLevel || 0) / 5);
    out.push({ key: 'arcane-strike', name: 'Arcane Strike', untilTurn: true, bonuses: [b('damage', 'untyped', n)], note: 'weapons count as magic for DR' });
  }
  return out.map((a) => ({ ...a, from: a.from || 'Combat' }));
}
