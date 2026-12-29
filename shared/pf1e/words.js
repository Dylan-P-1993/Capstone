// Small helpers for writing sentences about the rules.

// "a" or "an" before a word: an arcane school, a bloodline.
export const aOrAn = (word) => (/^[aeiou]/i.test(String(word)) ? 'an' : 'a');

// Text pulled out of the rules' HTML, without the spaces left before commas and inside brackets.
export const tidyText = (s) => String(s || '').replace(/\s+([,.;:!?)\]])/g, '$1').replace(/([([])\s+/g, '$1').replace(/\s{2,}/g, ' ').trim();

// "Will -1" with a real minus sign, "Will −1"; ranges like 19-20 are left alone.
export const minusSigns = (s) => String(s).replace(/(^|[\s(,;])-(\d)/g, '$1−$2');

// A feat's name from its id, the way the books write it: "pf1e:crb:feats/skill-focus" -> "Skill Focus".
export const featLabel = (id) => String(id).split('/').pop().split('-')
  .map((w, i) => (i > 0 && ['of', 'the', 'and', 'a', 'an', 'to', 'in', 'with'].includes(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(' ');

// Names in a sentence: "Ana", "Ana and Bo", "Ana, Bo and Cy".
export const andList = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);

// A count with its unit, singular for 1: "1 round", "3 rounds", "1 point of burn".
export const countOf = (n, unit) => {
  const u = String(unit);
  return `${n} ${n !== 1 ? u : u.includes(' of ') ? u.replace(/(\w+?)s of /, '$1 of ') : u.replace(/(\w+?)s$/, '$1')}`;
};
