// Concentration checks (Core Rulebook, Magic chapter): d20 + caster level + casting ability modifier against a DC
// that depends on what's distracting the caster. Combat Casting adds 4 when casting defensively or while grappled.

const plus = (n) => (n < 0 ? `−${-n}` : `+${n}`);

// Each situation: its name, the number it needs from the GM (if any), and its DC for a spell of that level.
export const SITUATIONS = {
  defensive: { label: 'Casting defensively', dc: (lvl) => 15 + lvl * 2, combatCasting: true },
  damaged: { label: 'Hurt while casting', needs: 'Damage taken', dc: (lvl, n) => 10 + n + lvl },
  ongoing: { label: 'Ongoing damage, like acid arrow', needs: 'Damage it last dealt', dc: (lvl, n) => 10 + Math.floor(n / 2) + lvl },
  grappled: { label: 'Grappled or pinned', needs: 'Grappler’s CMB', dc: (lvl, n) => 10 + n + lvl, combatCasting: true },
  entangled: { label: 'Entangled', dc: (lvl) => 15 + lvl },
  spell: { label: 'Distracted by a spell (no damage)', needs: 'That spell’s save DC', dc: (lvl, n) => n + lvl },
  vigorous: { label: 'Vigorous motion, like a moving mount', dc: (lvl) => 10 + lvl },
  violent: { label: 'Violent motion, like a galloping horse', dc: (lvl) => 15 + lvl },
  extreme: { label: 'Extremely violent motion, like an earthquake', dc: (lvl) => 20 + lvl },
  rain: { label: 'High wind with rain or sleet', dc: (lvl) => 5 + lvl },
  hail: { label: 'Wind-driven hail, dust or debris', dc: (lvl) => 10 + lvl },
  other: { label: 'Something else (type the DC)', needs: 'DC', dc: (lvl, n) => n },
};

/** The DC for a situation and spell level, or null if the situation or its number isn't right. */
export function concentrationDc(situation, spellLevel, number) {
  const s = SITUATIONS[situation];
  const lvl = Number(spellLevel);
  const n = Number(number);
  if (!s || !Number.isInteger(lvl) || lvl < 0 || lvl > 9) return null;
  if (s.needs && (number === undefined || number === null || number === '' || !Number.isInteger(n) || n < 0 || n > 999)) return null;
  return s.dc(lvl, n);
}

/** The bonus for one check: the caster's concentration, plus 4 from Combat Casting when it applies. */
export const checkBonus = (casting, situation) =>
  casting.bonus + (casting.combatCasting && SITUATIONS[situation]?.combatCasting ? 4 : 0);

/** The check in words: "d20 14 + 9 = 23 against DC 19: the spell goes off." */
export function describeCheck({ roll, bonus, dc }) {
  const total = roll + bonus;
  const outcome = total >= dc ? 'the spell goes off' : 'the spell is lost';
  return `d20 ${roll} ${plus(bonus).replace(/^([+−])/, '$1 ')} = ${total} against DC ${dc}: ${outcome}.`;
}

const ability = (score) => Math.floor((Number(score) - 10) / 2);
// Prepared casters use Intelligence or Wisdom; everyone else, and every spell-like ability, uses Charisma.
const INT_CASTERS = /wizard|magus|witch|alchemist|arcanist|investigator/i;
const WIS_CASTERS = /cleric|druid|ranger|inquisitor|warpriest|shaman|hunter|paladin/i;

/**
 * A monster's spellcasting from its stat block: [{ label, cl, bonus, combatCasting }].
 * Most stat blocks print the concentration bonus; when one doesn't, it's caster level plus the casting ability.
 */
export function monsterCasting(html = '', stats = {}) {
  const text = html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&ndash;|&minus;|−|–/g, '-').replace(/\s+/g, ' ');
  const combatCasting = /combat casting/i.test(stats.feats || '');
  const found = [];
  const re = /((?:[A-Z][a-z]+ )?(?:Spell-Like Abilities|Spells Known|Spells Prepared|Psychic Magic|Extracts Prepared)) ?\(CL (\d+)(?:st|nd|rd|th)?([^)]*)\)/g;
  for (const [, label, cl, rest] of text.matchAll(re)) {
    const printed = /concentration ([+-]) ?(\d+)/i.exec(rest);
    const score = INT_CASTERS.test(label) ? stats.intelligence : WIS_CASTERS.test(label) ? stats.wisdom : stats.charisma;
    const bonus = printed ? Number(printed[2]) * (printed[1] === '-' ? -1 : 1) : Number(cl) + (Number.isFinite(ability(score)) ? ability(score) : 0);
    if (!found.some((f) => f.label === label)) found.push({ label, cl: Number(cl), bonus, combatCasting });
  }
  return found;
}
