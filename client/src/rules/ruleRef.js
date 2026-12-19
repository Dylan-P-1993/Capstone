// Marks things on a page as rules, so right-clicking one offers "View", which opens its entry in the rules library.

/**
 * Props that mark an element as a rule: { id } for a known rules entry,
 * or { kind, name, classId? } for one found by name, like a skill, a condition or a class feature.
 */
export function ruleProps({ id, kind, name, classId } = {}) {
  if (id) return { 'data-rule': id };
  if (!name) return {};
  return { 'data-rule-kind': kind || 'any', 'data-rule-name': name, ...(classId && { 'data-rule-class': classId }) };
}

/** The rules page for a marked element, or a rules link, or null if it isn't one. */
export function ruleUrl(el) {
  if (el.dataset.rule) return `/rules/entry/${el.dataset.rule}`;
  if (el.dataset.ruleName) {
    const q = new URLSearchParams({ kind: el.dataset.ruleKind || 'any', name: el.dataset.ruleName });
    if (el.dataset.ruleClass) q.set('classId', el.dataset.ruleClass);
    return `/rules/find?${q}`;
  }
  // Any link to a rule, in a book or in a campaign, opens the same entry.
  const href = el.getAttribute('href') || '';
  const match = href.match(/\/rules\/entry\/(.+)$/);
  return match ? `/rules/entry/${match[1]}` : null;
}

/** What can be right-clicked for "View". */
export const RULE_TARGETS = '[data-rule], [data-rule-name], a[href*="/rules/entry/"]';
