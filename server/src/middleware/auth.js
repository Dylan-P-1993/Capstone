import jwt from 'jsonwebtoken';
import { query } from '../db/index.js';
import { HttpError, wrap, idParam } from '../lib/http.js';
import { planFor } from '../lib/plan.js';

/** The account details the app sees. GM accounts also get their subscription. */
export const publicUser = (row) => ({
  id: row.id, username: row.username, email: row.email, accountType: row.account_type,
  ...(row.account_type === 'gm' && { plan: planFor(row) }),
});

/** Makes a login token for a user that lasts 7 days. */
export const signToken = (user) => jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { expiresIn: '7d' });

/**
 * Finds the account a login token belongs to.
 * Throws if the token is broken or expired. Returns null if the account is gone or the password changed after the login.
 */
async function userFromToken(token) {
  const { sub, iat } = jwt.verify(token, process.env.JWT_SECRET);
  const { rows } = await query(
    `SELECT *, floor(extract(epoch FROM password_changed_at)) AS "changedAt" FROM users WHERE id = $1`,
    [sub],
  );
  if (!rows[0]) return null;
  const { changedAt } = rows[0];
  // Changing the password logs out every device that logged in before the change.
  if (changedAt !== null && iat < Number(changedAt)) return null;
  return publicUser(rows[0]);
}

// The parts of the API a paid GM plan unlocks.
const GM_WORK = /^\/api\/(campaigns|encounters|combatants|conditions|characters|homebrew)(\/|\?|$)/;

/** Only lets logged-in users through, and puts their account on req.user. */
export const requireUser = wrap(async (req, res, next) => {
  const [scheme, token] = (req.get('authorization') || '').split(' ');
  if (scheme !== 'Bearer' || !token) throw new HttpError(401, 'Please log in');

  let user;
  try {
    user = await userFromToken(token);
  } catch (err) {
    if (err instanceof jwt.JsonWebTokenError) throw new HttpError(401, 'Your session has expired. Please log in again.');
    throw err;
  }
  if (!user) throw new HttpError(401, 'Please log in again');
  // A GM without a running subscription can still look at their campaigns and encounters, but not change them.
  if (user.plan?.locked && !['GET', 'HEAD'].includes(req.method) && GM_WORK.test(req.originalUrl)) {
    throw new HttpError(402, 'Your GM plan isn’t running. Start it from your book to change campaigns and encounters.');
  }
  req.user = user;
  next();
});

/** Lets everyone through, and puts the account on req.user if they're logged in (null for visitors). */
export const optionalUser = wrap(async (req, res, next) => {
  req.user = null;
  const [scheme, token] = (req.get('authorization') || '').split(' ');
  if (scheme !== 'Bearer' || !token) return next();
  try {
    req.user = await userFromToken(token);
  } catch (err) {
    // An old or broken login just means they browse as a visitor.
    if (!(err instanceof jwt.JsonWebTokenError)) throw err;
  }
  next();
});

/**
 * Only lets members of the campaign in the URL through, and puts their role ('gm' or 'player') on req.role.
 * Use after requireUser.
 */
export const requireMember = wrap(async (req, res, next) => {
  const campaignId = idParam(req.params.campaignId ?? req.params.id);
  const { rows } = await query(
    'SELECT role FROM campaign_members WHERE campaign_id = $1 AND user_id = $2',
    [campaignId, req.user.id],
  );
  // Non-members get "not found" instead of "not allowed", so people can't check which campaign ids exist.
  if (!rows[0]) throw new HttpError(404, 'Campaign not found');
  req.campaignId = campaignId;
  req.role = rows[0].role;
  next();
});

/** Only lets GM accounts, or only player accounts, through. Use after requireUser. */
export const requireAccount = (type) => (req, res, next) => {
  if (req.user.accountType === type) return next();
  next(new HttpError(403, type === 'gm' ? 'Only GM accounts can do that' : 'Only player accounts can do that'));
};

/** Only lets the campaign's GM through. Use after requireMember. */
export function requireGM(req, res, next) {
  if (req.role !== 'gm') return next(new HttpError(403, 'Only the GM can do that'));
  next();
}
