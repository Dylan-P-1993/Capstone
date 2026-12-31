// Right-click a number on the sheet to see how it's worked out (the menu is in components/RuleMenu.jsx).

/**
 * Props that mark a number with its math: math is { total, parts: [[label, value]], note? } from the sheet.
 * bonus shows the total with a sign, like +5 for a save.
 */
export const mathProps = (title, math, bonus = false) => (math ? { 'data-math': JSON.stringify({ title, bonus, ...math }) } : {});
