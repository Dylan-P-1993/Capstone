// An investigator's inspiration (Advanced Class Guide), so nobody has to remember the die or what it costs: one action
// with a pick of what it's for, which spends the right number of uses (none on a trained Knowledge check), rolls the
// inspiration die for you, and covers the talents that change it or spend inspiration on something else.

const slug = (s) => String(s).toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const SPEND = /\bexpends? (one|two|1|2) uses? of inspiration/i;

/**
 * The inspiration action. cls: { id, name, levels }; talents: [{ name, text }] the investigator talents picked;
 * trueInspiration: whether the 20th-level feature is kept (not replaced by an archetype).
 */
export function inspirationAction(cls, talents = [], trueInspiration = cls.levels >= 20) {
  const has = (name) => talents.some((t) => t.name.toLowerCase() === name);
  // The die: a d6, a d8 with amazing inspiration; two of them at 20th level. Tenacious inspiration rolls twice.
  const die = `${trueInspiration ? 2 : 1}d${has('amazing inspiration') ? 8 : 6}`;
  const best = has('tenacious inspiration') ? 2 : 1;
  const free = ['Knowledge', 'Linguistics', 'Spellcraft',
    ...(has('expanded inspiration') ? ['Diplomacy', 'Heal', 'Perception', 'Profession', 'Sense Motive'] : []),
    ...(has('underworld inspiration') ? ['Bluff', 'Disable Device', 'Disguise', 'Intimidate', 'Sleight of Hand'] : [])];
  const roll = (more) => ({ roll: die, best, ...more });
  const list = (xs) => (xs.length > 2 ? `${xs.slice(0, -1).join(', ')} or ${xs.at(-1)}` : xs.join(' or '));
  const attackCost = has('combat inspiration') ? 1 : 2;
  const options = trueInspiration
    ? [{ value: 'check', label: 'Any skill or ability check (free)', ...roll({ cost: 0, rollOn: 'check' }) }]
    : [
      { value: 'free', label: `Trained ${list(free)} check (free)`, ...roll({ cost: 0, rollOn: 'check' }) },
      ...(has('inspired intelligence') ? [{ value: 'untrained', label: 'Untrained Knowledge, Linguistics or Spellcraft check (free)', ...roll({ cost: 0, rollOn: 'check' }) }] : []),
      { value: 'check', label: 'Another skill or ability check (1 use)', ...roll({ cost: 1, rollOn: 'check' }) },
    ];
  options.push({ value: 'attack', label: `Attack roll (${attackCost} ${attackCost === 1 ? 'use' : 'uses'})`, ...roll({ cost: attackCost, rollOn: 'attack roll' }) });
  options.push({ value: 'save', label: `Saving throw (${attackCost} ${attackCost === 1 ? 'use' : 'uses'}, an immediate action)`, ...roll({ cost: attackCost, rollOn: 'saving throw' }) });
  // Empathy: on Sense Motive the inspiration dice are rolled twice and the better kept.
  if (has('empathy')) {
    const senseFree = trueInspiration || free.includes('Sense Motive');
    options.push({ value: 'sense-motive', label: `Sense Motive check (${senseFree ? 'free' : '1 use'}, best of two)`, roll: die, best: 2, cost: senseFree ? 0 : 1, rollOn: 'check' });
  }
  // Talents that spend inspiration on something other than a roll: they spend it and say what to do.
  for (const t of talents) {
    // The talent's own words, without its prerequisites.
    const body = String(t.text || '').replace(/^.*?Benefit\s*:\s*/i, '');
    const m = SPEND.exec(body);
    if (!m || t.name.toLowerCase() === 'combat inspiration') continue;
    const cost = { one: 1, two: 2 }[m[1].toLowerCase()] ?? Number(m[1]);
    const what = (body.slice(body.lastIndexOf('.', m.index) + 1).match(/^[^.]*\./) || [''])[0].trim();
    options.push({ value: slug(t.name), label: `${t.name} (${cost} ${cost === 1 ? 'use' : 'uses'})`, cost, roll: null, note: what });
  }
  return {
    key: 'inspiration', name: 'Inspiration', from: cls.name, classId: cls.id, daily: 'Inspiration', instant: true, options,
    note: `adds ${die}${best > 1 ? ' (roll twice, keep the better)' : ''} after the roll, before you know if it worked; once per roll`,
  };
}
