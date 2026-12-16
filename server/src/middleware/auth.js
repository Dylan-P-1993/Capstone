import jwt from 'jsonwebtoken';
import { query } from '../db/index.js';
import { HttpError, wrap, idParam } from '../lib/http.js';

/** Makes a login token for a user that lasts 7 days. */
export const signToken = (user) => jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { expiresIn: '7d' });

/** Only lets logged-in users through, and puts their account on req.user. */
export const requireUser = wrap(async (req, res, next) => {
  const [scheme, token] = (req.get('authorization') || '').split(' ');
  if (scheme !== 'Bearer' || !token) throw new HttpError(401, 'Please log in');

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    throw new HttpError(401, 'Your session has expired. Please log in again.');
  }

  // Look the user up again in case their account was deleted after they logged in.
  const { rows } = await query('SELECT id, username, email, account_type AS "accountType" FROM users WHERE id = $1', [payload.sub]);
  if (!rows[0]) throw new HttpError(401, 'Please log in');
  req.user = rows[0];
  next();
});

/** Lets everyone through, and puts the account on req.user if they're logged in (null for visitors). */
export const optionalUser = wrap(async (req, res, next) => {
  req.user = null;
  const [scheme, token] = (req.get('authorization') || '').split(' ');
  if (scheme !== 'Bearer' || !token) return next();
  try {
    const { sub } = jwt.verify(token, process.env.JWT_SECRET);
    const { rows } = await query('SELECT id, username, email, account_type AS "accountType" FROM users WHERE id = $1', [sub]);
    req.user = rows[0] ?? null;
  } catch {
    // An old or broken login just means they browse as a visitor.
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
