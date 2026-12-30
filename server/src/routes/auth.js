import { Router } from 'express';
import bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'node:crypto';
import { query } from '../db/index.js';
import { HttpError, wrap, appUrl } from '../lib/http.js';
import { requireUser, signToken, publicUser } from '../middleware/auth.js';
import { sendEmail } from '../lib/email.js';
import { stripe } from '../lib/billing.js';
import { billingOn, isRunning } from '../lib/plan.js';
import { limit } from '../lib/limits.js';

const router = Router();
const ACCOUNT_TYPES = ['gm', 'player'];
const text = (value) => (typeof value === 'string' ? value : '');
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// How often one address can try each of these, so passwords can't be guessed and inboxes can't be flooded.
const WAIT = 'Too many tries. Wait a few minutes and try again.';
const signupLimit = limit({ max: 20, minutes: 60, message: 'Too many new accounts from here. Try again in an hour.' });
const loginLimit = limit({ max: 10, minutes: 15, message: WAIT, by: (req) => text(req.body?.login).trim() });
const resetAskLimit = limit({ max: 5, minutes: 60, message: 'Too many reset emails asked for. Try again in an hour.' });
const resetLimit = limit({ max: 20, minutes: 15, message: WAIT });
const deleteLimit = limit({ max: 10, minutes: 15, message: WAIT });

/** Checks a new password, and throws a message for the form if it's too short or too long. */
function checkPassword(password) {
  // bcrypt only looks at the first 72 characters, so longer passwords aren't allowed.
  if (password.length < 8 || password.length > 72) {
    throw new HttpError(400, 'Password must be 8–72 characters');
  }
}

// Checked when a username doesn't exist, so a wrong username takes as long as a wrong password.
const NO_USER_HASH = bcrypt.hashSync('no such user', 12);

// POST /api/auth/register  { username, email, password, accountType }  ->  { token, user }
// accountType is 'gm' or 'player', and can't be changed later.
router.post('/register', signupLimit, wrap(async (req, res) => {
  const username = text(req.body.username).trim();
  const email = text(req.body.email).trim().toLowerCase();
  const password = text(req.body.password);
  const accountType = req.body.accountType;

  if (!ACCOUNT_TYPES.includes(accountType)) throw new HttpError(400, 'Choose a GM account or a player account');
  if (!/^[A-Za-z0-9_]{3,30}$/.test(username)) {
    throw new HttpError(400, 'Username must be 3–30 letters, numbers or underscores');
  }
  if (!EMAIL.test(email) || email.length > 255) {
    throw new HttpError(400, 'Please enter a valid email address');
  }
  checkPassword(password);

  const hash = await bcrypt.hash(password, 12);
  const { rows } = await query(
    'INSERT INTO users (username, email, password_hash, account_type) VALUES ($1, $2, $3, $4) RETURNING *',
    [username, email, hash, accountType],
  );
  res.status(201).json({ token: signToken(rows[0]), user: publicUser(rows[0]) });
}));

// POST /api/auth/login  { login, password }  ->  { token, user }
// login can be a username or an email.
router.post('/login', loginLimit, wrap(async (req, res) => {
  const login = text(req.body.login).trim();
  const password = text(req.body.password);

  const { rows } = await query(
    'SELECT * FROM users WHERE lower(username) = lower($1) OR email = lower($1)',
    [login],
  );
  const user = rows[0];
  const matches = await bcrypt.compare(password, user ? user.password_hash : NO_USER_HASH);
  // Same message either way, so the form doesn't reveal which usernames exist.
  if (!user || !matches) throw new HttpError(401, 'Wrong username or password');

  res.json({ token: signToken(user), user: publicUser(user) });
}));

const fingerprint = (token) => createHash('sha256').update(token).digest('hex');

/** Emails a reset link if an account uses this email. Sends at most one a minute per account. */
async function sendResetLink(email) {
  const { rows } = await query('SELECT id, username FROM users WHERE email = $1', [email]);
  const user = rows[0];
  if (!user) return;
  const { rows: recent } = await query(
    "SELECT 1 FROM password_resets WHERE user_id = $1 AND created_at > now() - interval '1 minute'",
    [user.id],
  );
  if (recent.length) return;

  const token = randomBytes(32).toString('base64url');
  await query(
    "INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES ($1, $2, now() + interval '1 hour')",
    [user.id, fingerprint(token)],
  );
  // The secret goes after the #, which browsers never send to a server, so it stays out of server logs.
  const link = `${appUrl()}/reset-password#${token}`;
  await sendEmail({
    to: email,
    subject: 'Choose a new Grimoire password',
    text: `Hi ${user.username},\n\nSomeone asked to reset the password for your Grimoire account. To choose a new one, open this link within an hour:\n\n${link}\n\nIf it wasn't you, ignore this email and your password stays the same.\n`,
  });
}

// POST /api/auth/forgot-password  { email }  ->  202 { message }
// Answers the same way whether or not the email has an account, so it can't be used to find out who's signed up.
router.post('/forgot-password', resetAskLimit, wrap(async (req, res) => {
  const email = text(req.body.email).trim().toLowerCase();
  if (!EMAIL.test(email)) throw new HttpError(400, 'Please enter a valid email address');
  res.status(202).json({ message: 'If an account uses that email, a reset link is on its way.' });
  // Sent after answering, so the reply takes the same time either way.
  sendResetLink(email).catch((err) => console.error('[email] Reset link not sent:', err.message));
}));

// POST /api/auth/reset-password  { token, password }  ->  { token, user }
// Each link works once, for an hour. Changing the password logs out every other device.
router.post('/reset-password', resetLimit, wrap(async (req, res) => {
  const token = text(req.body.token);
  const password = text(req.body.password);
  checkPassword(password);
  const hash = await bcrypt.hash(password, 12);

  // Deleting the link as it's used means two tabs can't both use it.
  const { rows } = await query(
    'DELETE FROM password_resets WHERE token_hash = $1 RETURNING user_id, expires_at > now() AS fresh',
    [fingerprint(token)],
  );
  if (!rows[0]?.fresh) throw new HttpError(400, 'This reset link has expired or was already used. Ask for a new one.');

  // The time comes from this server, the same clock that stamps the new login below.
  const { rows: users } = await query(
    'UPDATE users SET password_hash = $1, password_changed_at = $2 WHERE id = $3 RETURNING *',
    [hash, new Date(), rows[0].user_id],
  );
  await query('DELETE FROM password_resets WHERE user_id = $1', [rows[0].user_id]);
  res.json({ token: signToken(users[0]), user: publicUser(users[0]) });
}));

// GET /api/auth/me  ->  { user }
router.get('/me', requireUser, (req, res) => res.json({ user: req.user }));

// DELETE /api/auth/me  { password }  ->  204
// Deletes the account and everything it made. A GM's campaigns go too; their players keep their characters.
router.delete('/me', requireUser, deleteLimit, wrap(async (req, res) => {
  const { rows } = await query('SELECT password_hash, stripe_customer_id FROM users WHERE id = $1', [req.user.id]);
  // 403, not 401: a 401 would log them out of the app.
  if (!(await bcrypt.compare(text(req.body.password), rows[0].password_hash))) throw new HttpError(403, 'That password isn’t right');
  // Stop the GM plan first, so a deleted account is never charged again.
  if (rows[0].stripe_customer_id && billingOn()) {
    const { data } = await stripe().subscriptions.list({ customer: rows[0].stripe_customer_id, status: 'all', limit: 10 });
    for (const sub of data.filter((s) => isRunning(s.status))) await stripe().subscriptions.cancel(sub.id);
  }
  await query('DELETE FROM users WHERE id = $1', [req.user.id]);
  res.status(204).end();
}));

export default router;
