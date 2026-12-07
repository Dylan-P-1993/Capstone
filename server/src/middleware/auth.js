import jwt from 'jsonwebtoken';
import { query } from '../db/index.js';
import { HttpError, wrap } from '../lib/http.js';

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
  const { rows } = await query('SELECT id, username, email FROM users WHERE id = $1', [payload.sub]);
  if (!rows[0]) throw new HttpError(401, 'Please log in');
  req.user = rows[0];
  next();
});
