import { Router } from 'express';
import bcrypt from 'bcrypt';
import { query } from '../db/index.js';
import { HttpError, wrap } from '../lib/http.js';
import { requireUser, signToken } from '../middleware/auth.js';

const router = Router();
const publicUser = (u) => ({ id: u.id, username: u.username, email: u.email, accountType: u.account_type ?? u.accountType });
const ACCOUNT_TYPES = ['gm', 'player'];
const text = (value) => (typeof value === 'string' ? value : '');

// Checked when a username doesn't exist, so a wrong username takes as long as a wrong password.
const NO_USER_HASH = bcrypt.hashSync('no such user', 12);

// POST /api/auth/register  { username, email, password, accountType }  ->  { token, user }
// accountType is 'gm' or 'player', and can't be changed later.
router.post('/register', wrap(async (req, res) => {
  const username = text(req.body.username).trim();
  const email = text(req.body.email).trim().toLowerCase();
  const password = text(req.body.password);
  const accountType = req.body.accountType;

  if (!ACCOUNT_TYPES.includes(accountType)) throw new HttpError(400, 'Choose a GM account or a player account');
  if (!/^[A-Za-z0-9_]{3,30}$/.test(username)) {
    throw new HttpError(400, 'Username must be 3–30 letters, numbers or underscores');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 255) {
    throw new HttpError(400, 'Please enter a valid email address');
  }
  // bcrypt only looks at the first 72 characters, so longer passwords aren't allowed.
  if (password.length < 8 || password.length > 72) {
    throw new HttpError(400, 'Password must be 8–72 characters');
  }

  const hash = await bcrypt.hash(password, 12);
  const { rows } = await query(
    'INSERT INTO users (username, email, password_hash, account_type) VALUES ($1, $2, $3, $4) RETURNING *',
    [username, email, hash, accountType],
  );
  res.status(201).json({ token: signToken(rows[0]), user: publicUser(rows[0]) });
}));

// POST /api/auth/login  { login, password }  ->  { token, user }
// login can be a username or an email.
router.post('/login', wrap(async (req, res) => {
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

// GET /api/auth/me  ->  { user }
router.get('/me', requireUser, (req, res) => res.json({ user: req.user }));

export default router;
