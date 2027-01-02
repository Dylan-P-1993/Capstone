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

// A spell list's name, for the lists whose name in the library isn't how to write it.
const LIST_NAMES = { 'summoner-unchained': 'summoner (unchained)', redmantisassassin: 'assassin (order of assassins)', sahirafiyun: 'desert alchemist', 'elementalist wizard': 'wizard (elementalist)' };
export const spellListName = (list) => LIST_NAMES[list] || list;

// Names in a sentence: "Ana", "Ana and Bo", "Ana, Bo and Cy".
export const andList = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);

// A count with its unit, singular for 1: "1 round", "3 rounds", "1 point of burn".
export const countOf = (n, unit) => {
  const u = String(unit);
  return `${n} ${n !== 1 ? u : u.includes(' of ') ? u.replace(/(\w+?)s of /, '$1 of ') : u.replace(/(\w+?)s$/, '$1')}`;
};

// A wild talent's stat line split off its rules text: "Element(s) fire; Type substance infusion; Level 1; Burn 1
// Associated Blasts fire Saving Throw Reflex negates Your kinetic blast..." -> { stats: [[label, value], ...], at },
// at being where the description starts. Other text gives null.
export function talentStats(text) {
  const t = String(text || '');
  const head = t.match(/^\s*Element\(s\) ([^;]+); Type ([^;]+); Level (\d+); /);
  if (!head) return null;
  const stats = [['Element', head[1]], ['Type', head[2]], ['Level', head[3]]];
  let at = head[0].length;
  // Burn, prerequisites and blasts are lowercase; the description starts with a capital letter.
  const lists = [['Burn', /^Burn (.+?)\s*(?=Prerequisite\(s\) |Associated Blasts |Saving Throw |[A-Z]|$)/], ['Prerequisites', /^Prerequisite\(s\) (.+?)\s*(?=Associated Blasts |Saving Throw |[A-Z]|$)/],
    ['Blasts', /^Associated Blasts (.+?)\s*(?=Saving Throw |[A-Z]|$)/]];
  for (const [label, re] of lists) {
    const m = t.slice(at).match(re);
    if (m) { stats.push([label, m[1].replace(/[;,]$/, '')]); at += m[0].length; }
  }
  // The save's first word may be a capital (Reflex half), so the description starts at the next capital after it.
  const save = t.slice(at).match(/^Saving Throw (\S+(?: [a-z;][^ ]*)*)\s*/);
  if (save) { stats.push(['Save', save[1].replace(/[;,]$/, '')]); at += save[0].length; }
  const sr = t.slice(at).match(/^Spell Resistance (\S+)\s*/);
  if (sr) { stats.push(['Spell resistance', sr[1].replace(/[;,]$/, '')]); at += sr[0].length; }
  return { stats, at };
}

// Rounds left as time a player thinks in: "3 rounds", "4 minutes", "4 hours", "1 hour 20 minutes" (a round is 6 seconds).
export function timeLeft(rounds) {
  if (rounds < 10) return countOf(rounds, 'rounds');
  if (rounds < 600) return countOf(Math.ceil(rounds / 10), 'minutes');
  const hours = Math.floor(rounds / 600);
  const minutes = Math.ceil((rounds % 600) / 10);
  return [countOf(hours, 'hours'), minutes ? countOf(minutes, 'minutes') : ''].filter(Boolean).join(' ');
}

// What a class calls its 0-level spells: divine casters have orisons, psychic casters knacks, the rest cantrips.
const ORISONS = ['cleric', 'oracle', 'druid', 'inquisitor', 'shaman', 'warpriest', 'hunter', 'adept'];
const KNACKS = ['psychic', 'mesmerist', 'occultist', 'spiritualist', 'medium'];
export function zeroLevelName(classId) {
  const name = String(classId).split('/').pop();
  return ORISONS.includes(name) ? 'Orisons' : KNACKS.includes(name) ? 'Knacks' : 'Cantrips';
}
