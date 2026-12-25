// A hunter's animal focus (Advanced Class Guide): the aspects she takes on for minutes a day, and the one her animal
// companion keeps until she changes it. Each aspect's bonus grows at 8th and 15th level.

const b = (stat, type, value) => ({ stat, type, value });

export const ASPECT_NAMES = { bat: 'Bat', bear: 'Bear', bull: 'Bull', falcon: 'Falcon', frog: 'Frog', monkey: 'Monkey',
  mouse: 'Mouse', owl: 'Owl', snake: 'Snake', stag: 'Stag', tiger: 'Tiger', wolf: 'Wolf' };

/**
 * What an aspect gives at this hunter level: { value, label, bonuses, senses, situational: [[target, text]] }.
 */
export function aspect(key, lv) {
  const step = lv >= 15 ? 2 : lv >= 8 ? 1 : 0;
  const score = [2, 4, 6][step];
  const skill = [4, 6, 8][step];
  const out = { value: key, label: ASPECT_NAMES[key], bonuses: [], senses: [], situational: [] };
  const say = (target, text) => out.situational.push([target, text, `Animal focus (${ASPECT_NAMES[key].toLowerCase()})`]);
  switch (key) {
    case 'bat':
      out.senses.push(`darkvision ${step ? 90 : 60} ft.`);
      if (step === 2) out.senses.push('blindsense 10 ft.');
      break;
    case 'bear': out.bonuses.push(b('con', 'enhancement', score)); break;
    case 'bull': out.bonuses.push(b('str', 'enhancement', score)); break;
    case 'tiger': out.bonuses.push(b('dex', 'enhancement', score)); break;
    case 'falcon': out.bonuses.push(b('skill:Perception', 'competence', skill)); break;
    case 'monkey': out.bonuses.push(b('skill:Climb', 'competence', skill)); break;
    case 'owl': out.bonuses.push(b('skill:Stealth', 'competence', skill)); break;
    case 'frog':
      out.bonuses.push(b('skill:Swim', 'competence', skill));
      say('skills', `+${skill} Acrobatics to jump`);
      break;
    case 'mouse': say('saves', lv >= 12 ? 'Improved evasion: no damage on a successful Reflex save, half on a failed one' : 'Evasion: no damage on a successful Reflex save for half'); break;
    case 'snake':
      say('attack', `+${score} on attack rolls for attacks of opportunity`);
      say('ac', `+${score} dodge to AC against attacks of opportunity`);
      break;
    case 'stag': out.bonuses.push(b('speed', 'enhancement', [5, 10, 20][step])); break;
    case 'wolf': out.senses.push(`scent ${[10, 20, 30][step]} ft.`); break;
    default:
  }
  return out;
}

/** Every aspect at this level, as action options with their bonuses and what else they bring. */
export const aspectOptions = (lv) => Object.keys(ASPECT_NAMES).map((k) => {
  const a = aspect(k, lv);
  return { value: k, label: a.label, bonuses: a.bonuses, grants: { senses: a.senses, situational: a.situational, from: 'Animal focus' } };
});

/** The hunter level an animal companion's aspect works at, from the master's classes (0 if none gives animal focus). */
export const focusLevel = (classes = []) => classes.filter((k) => /classes\/hunter$/.test(k.id)).reduce((n, k) => n + k.levels, 0);
