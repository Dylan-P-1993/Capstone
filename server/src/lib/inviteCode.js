import { randomInt } from 'node:crypto';

const WORDS = ['RAVEN', 'EMBER', 'QUILL', 'TOWER', 'CROWN', 'BLADE', 'GROVE', 'STONE', 'FLAME', 'SPIRE'];
// No 0, O, 1 or I, so codes are easy to read out loud at the table.
const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Makes an invite code like "RAVEN-7Q2K": a word plus 4 random letters and numbers. */
export function inviteCode() {
  let tail = '';
  for (let i = 0; i < 4; i++) tail += CHARS[randomInt(CHARS.length)];
  return `${WORDS[randomInt(WORDS.length)]}-${tail}`;
}
