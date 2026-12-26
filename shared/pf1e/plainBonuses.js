// Reads what an ability gives from its rules text once its numbers are worked out ("You gain a +4 competence bonus on
// Climb checks", "deals an additional 1d4 points of fire damage"), for abilities switched on in play like a shifter's
// minor form or a warpriest's blessing. What it can't turn into numbers stays as a note worked into rolls.
import { SKILLS } from './skillNames.js';

const b = (stat, type, value) => ({ stat, type, value });
const ABILITY = { strength: 'str', dexterity: 'dex', constitution: 'con', intelligence: 'int', wisdom: 'wis', charisma: 'cha' };
const SKILL_NAMES = SKILLS;
const TYPES = 'enhancement|competence|morale|insight|sacred|profane|luck|dodge|deflection|natural armor|resistance|circumstance|untyped';

/**
 * text: worked-out rules text. from: whose it is, for notes. lv: the class level, for "increases to +4 at 8th level".
 * Returns { bonuses, dice, senses, speeds, situational: [[target, text, from]] }.
 */
export function readPlainBonuses(text, from, lv = 1) {
  let t = String(text || '').replace(/\s*\([^)]*\)/g, '');
  // "These bonuses increase to +4 at 8th level and +6 at 15th level": the base number becomes the one reached.
  const steps = [...t.matchAll(/(?:increases?|improves?) to \+?(\d+)(?: feet)? at (\d+)(?:st|nd|rd|th) level/gi)].map((m) => [Number(m[2]), m[1]]);
  const reached = steps.filter(([at]) => at <= lv).at(-1);
  const base = /\+(\d+)/.exec(t)?.[1];
  if (reached && base) t = t.replace(new RegExp(`\\+${base}(?!\\d)`, 'g'), `+${reached[1]}`);
  const out = { bonuses: [], dice: [], senses: [], speeds: [], situational: [] };
  const note = (target, n) => out.situational.push([target, n, from]);
  const sentences = t.split(/(?<=\.)\s+/);
  for (const s of sentences) {
    let m;
    // Ability scores: "a +2 enhancement bonus to your Constitution score".
    if ((m = new RegExp(`\\+(\\d+) (${TYPES}) bonus to (?:your |its |her |his )?(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma)`, 'i').exec(s))) {
      out.bonuses.push(b(ABILITY[m[3].toLowerCase()], m[2].toLowerCase(), Number(m[1])));
      continue;
    }
    // Skills: "+4 competence bonus on Climb checks", "on Acrobatics checks when jumping and on Swim checks".
    if ((m = new RegExp(`\\+(\\d+) (?:(${TYPES}) )?bonus on ([A-Z][^.]*?) checks?(.*)$`, 'i').exec(s))) {
      const n = Number(m[1]);
      const type = (m[2] || 'untyped').toLowerCase();
      const rest = `${m[3]} checks${m[4]}`;
      for (const part of rest.split(/,? and (?:on )?/)) {
        const sk = SKILL_NAMES.find((x) => new RegExp(`^${x}\\b`).test(part.trim()));
        if (/^initiative/i.test(part.trim())) { out.bonuses.push(b('initiative', type, n)); continue; }
        if (!sk) continue;
        const when = /checks? (when|to|against|made to) (.+)$/i.exec(part);
        if (when) note('skills', `+${n} ${sk} ${when[1] === 'made to' ? 'to' : when[1]} ${when[2].replace(/\.$/, '')}`);
        else out.bonuses.push(b(`skill:${sk}`, type, n));
      }
      continue;
    }
    // Saves against something: a note worked into the save rolls.
    if ((m = /\+(\d+) (?:[a-z]+ )?bonus on (?:all )?(?:(Fortitude|Reflex|Will) saves|saving throws) against ([^.]+)/i.exec(s))) {
      note('saves', `+${m[1]} on ${m[2] ? `${m[2]} ` : ''}saves against ${m[3].replace(/ affects$/, ' effects')}`);
      continue;
    }
    // Attacks of opportunity: on the attack roll and as AC.
    if ((m = /\+(\d+) bonus on attack rolls when making attacks of opportunity and an? \+(\d+) dodge bonus to (?:your )?AC against attacks of opportunity/i.exec(s))) {
      note('attack', `+${m[1]} on attack rolls for attacks of opportunity`);
      note('ac', `+${m[2]} dodge to AC against attacks of opportunity`);
      continue;
    }
    if ((m = new RegExp(`\\+(\\d+) (${TYPES}) bonus (?:on|to) (?:weapon )?damage rolls`, 'i').exec(s)) || (m = new RegExp(`(${TYPES}) bonus on (?:weapon )?damage rolls equal to \\+?(\\d+)`, 'i').exec(s))) {
      const [n, type] = /^\d/.test(m[1]) ? [m[1], m[2]] : [m[2], m[1]];
      out.bonuses.push(b('damage', type.toLowerCase(), Number(n)));
      continue;
    }
    if ((m = new RegExp(`\\+(\\d+) (${TYPES}) bonus (?:on|to) attack rolls(?! made to confirm)`, 'i').exec(s))) { out.bonuses.push(b('attack', m[2].toLowerCase(), Number(m[1]))); continue; }
    if ((m = new RegExp(`\\+(\\d+) (${TYPES}) bonus to (?:your |its )?(?:AC|Armor Class)(?! against)`, 'i').exec(s))) { out.bonuses.push(b('ac', m[2].toLowerCase().replace('natural armor', 'natural'), Number(m[1]))); continue; }
    if ((m = /\bDR (\d+)\/(—|-|[a-z]+)/i.exec(s))) { out.bonuses.push(b('dr', m[2].replace('-', '—'), Number(m[1]))); continue; }
    // Extra damage on every hit; against certain creatures it's a note.
    if ((m = /\badditional (\d+(?:d\d+)?) points? of (\w+) damage/i.exec(s)) || (m = /\bdeal (\d+(?:d\d+)?) points? of (\w+) damage in addition/i.exec(s))) {
      if (/against (?:\w+ )?creatures|against (?:good|evil|lawful|chaotic)/i.test(s)) note('attack', `+${m[1]} ${m[2]} damage ${/against ([^.]+?)(?:\.|$| During)/i.exec(s)?.[0] || ''}`.trim());
      else out.dice.push(`${m[1]} ${m[2]}`);
      continue;
    }
    if ((m = /\b(darkvision|blindsense|blindsight|tremorsense|scent)(?: ability)? with a range of (\d+) feet/i.exec(s))) { out.senses.push(`${m[1].toLowerCase()} ${m[2]} ft.`); continue; }
    if ((m = /\b(fly|swim|climb|burrow) speed of (\d+) feet/i.exec(s))) { out.speeds.push(`${m[1].toLowerCase()} ${m[2]} ft.`); continue; }
    if ((m = /enhancement bonus of \+?(\d+) feet to (?:your )?base speed(.*)$/i.exec(s))) {
      if (/when|while/i.test(m[2])) note('other', `+${m[1]} ft. speed${m[2].replace(/\.$/, '')}`);
      else out.bonuses.push(b('speed', 'enhancement', Number(m[1])));
      continue;
    }
    // "increases the monk's base land speed by 30 feet".
    if ((m = /\bincreases? (?:his|her|its|their|your|the [\w’']+) (?:base )?(?:land )?speed by (\d+) feet/i.exec(s))) { out.bonuses.push(b('speed', 'untyped', Number(m[1]))); continue; }
    if (/\bevasion\b/i.test(s) && /\bgain\b/i.test(s)) note('saves', /improved evasion/i.test(t) ? 'Improved evasion: no damage on a successful Reflex save, half on a failed one' : 'Evasion: no damage on a successful Reflex save for half');
  }
  // The same sense twice (darkvision 60 feet, then 90 at 8th level): the farthest.
  const far = {};
  for (const x of out.senses) { const [kind, n] = [x.replace(/ \d+ ft\.$/, ''), Number(/(\d+) ft/.exec(x)?.[1] || 0)]; far[kind] = Math.max(far[kind] || 0, n); }
  out.senses = Object.entries(far).map(([kind, n]) => (n ? `${kind} ${n} ft.` : kind));
  return out;
}
