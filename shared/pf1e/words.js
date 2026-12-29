// Small helpers for writing sentences about the rules.

// "a" or "an" before a word: an arcane school, a bloodline.
export const aOrAn = (word) => (/^[aeiou]/i.test(String(word)) ? 'an' : 'a');

// Text pulled out of the rules' HTML, without the spaces left before commas and inside brackets.
export const tidyText = (s) => String(s || '').replace(/\s+([,.;:!?)\]])/g, '$1').replace(/([([])\s+/g, '$1').replace(/\s{2,}/g, ' ').trim();
