// Money in Pathfinder coins. Everything is stored in copper pieces: 10 cp = 1 sp, 100 cp = 1 gp.

/** Copper pieces written as coins, like "12 gp 5 sp". Zero is "0 gp". */
export function formatCoins(cp) {
  const gp = Math.floor(cp / 100);
  const sp = Math.floor((cp % 100) / 10);
  const c = cp % 10;
  const parts = [];
  if (gp) parts.push(`${gp.toLocaleString('en-US')} gp`);
  if (sp) parts.push(`${sp} sp`);
  if (c) parts.push(`${c} cp`);
  return parts.length ? parts.join(' ') : '0 gp';
}

/** A price typed in gold, like "12.5" or "0.05", in copper pieces. Null if it isn't a price. */
export function goldToCopper(text) {
  const value = String(text ?? '').trim().replace(/\s*gp$/i, '').replace(/,/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(value)) return null;
  const [whole, part = ''] = value.split('.');
  return Number(whole) * 100 + Number(part.padEnd(2, '0'));
}

/** Copper pieces as gold for a price box, like "12.5". */
export const copperToGold = (cp) => String(cp / 100);
