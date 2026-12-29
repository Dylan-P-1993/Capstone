import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import { ErrorNote } from '../components/Loading.jsx';
import { CoverLayout } from '../components/Book.jsx';
import PasswordInput from '../components/PasswordInput.jsx';
import { homeFor } from '../paths.js';
import { useSiteConfig } from '../siteConfig.js';

const SIDES = { player: 'Player', gm: 'Game Master' };

/**
 * The log in and sign up pages. They share one form.
 * ?as=gm or ?as=player says which side of the front page they came from: sign-up makes that kind of account.
 */
export default function AuthPage({ mode }) {
  const { user, login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const as = SIDES[params.get('as')] ? params.get('as') : null;
  const [fields, setFields] = useState({ login: '', username: '', email: '', password: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const isLogin = mode === 'login';
  const plan = useSiteConfig()?.plan;

  // Afterwards, go back to the page that asked for a login, or to the account's own book.
  const goTo = (account) => location.state?.from || homeFor(account);
  // Someone who opened a GM's invite link is told it's waiting for them.
  const invite = new URLSearchParams(String(location.state?.from || '').split('?')[1] || '').get('code');
  const [timedOut] = useState(() => isLogin && sessionStorage.getItem('grimoire.loggedOut') === '1');
  useEffect(() => sessionStorage.removeItem('grimoire.loggedOut'), []);
  if (user) return <Navigate to={goTo(user)} replace />;

  const update = (name) => (e) => setFields((f) => ({ ...f, [name]: e.target.value }));
  const choose = (side) => setParams({ as: side }, { replace: true, state: location.state });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const account = isLogin
        ? await login(fields.login.trim(), fields.password)
        : await register({ username: fields.username.trim(), email: fields.email.trim(), password: fields.password, accountType: as });
      // Someone who logs in through the other door still lands in their own book, with a note saying why.
      const notice = isLogin && as && account.accountType !== as
        ? `This is a ${SIDES[account.accountType]} account, so here’s your ${SIDES[account.accountType]} book.`
        : undefined;
      navigate(goTo(account), { replace: true, state: notice && { notice } });
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };

  // Keeps the chosen side when switching between log in and sign up.
  const other = { pathname: isLogin ? '/register' : '/login', search: as ? `?as=${as}` : '' };
  const sideName = as ? SIDES[as] : null;

  return (
    <CoverLayout
      cover={
        <>
          <p className="cover-title small">Grimoire</p>
          <p className="cover-tagline">{sideName ? `The ${sideName}’s book` : 'Characters, encounters and rules'}</p>
        </>
      }
    >
      <form className="page auth-page form" onSubmit={submit}>
        <h1 className="title small">
          {isLogin ? 'Welcome back' : sideName ? `Create a ${sideName} account` : 'Create an account'}
        </h1>
        {timedOut && !invite && <p className="invite-note">Your login ran out. Log in again to carry on where you were.</p>}
        {invite && (
          <p className="invite-note">
            {isLogin ? 'Log in' : 'Make a player account'} to join your GM’s campaign with invite code <strong>{invite}</strong>.
          </p>
        )}

        {!isLogin && (
          <fieldset className="side-choice">
            <legend>Account type</legend>
            {Object.entries(SIDES).map(([side, name]) => (
              <label key={side} className={`choice ${as === side ? 'chosen' : ''}`}>
                <input type="radio" name="side" value={side} checked={as === side} onChange={() => choose(side)} required />
                <span className="choice-name">{name}</span>
                <small>
                  {side === 'gm' ? `Run campaigns and encounters.${plan ? ` ${plan.trialDays}-day free trial.` : ''}` : 'Play characters in your GM’s campaigns. Free.'}
                  {side === 'gm' && plan && ` ${plan.trialDays}-day free trial, then ${plan.price}.`}
                </small>
              </label>
            ))}
            <small>This can’t be changed later.</small>
          </fieldset>
        )}
        {isLogin ? (
          <label>
            Username or email
            <input value={fields.login} onChange={update('login')} autoComplete="username" autoCapitalize="none" autoCorrect="off"
              spellCheck={false} required autoFocus />
          </label>
        ) : (
          <>
            <label>
              Username
              <input
                value={fields.username}
                onChange={update('username')}
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                pattern="[A-Za-z0-9_]{3,30}"
                title="3–30 letters, numbers or underscores"
                required
                autoFocus
              />
              <small>3–30 letters, numbers or underscores.</small>
            </label>
            <label>
              Email
              <input type="email" value={fields.email} onChange={update('email')} autoComplete="email" autoCapitalize="none" required />
            </label>
          </>
        )}

        <PasswordInput
          label="Password"
          hint={isLogin ? null : 'At least 8 characters.'}
          value={fields.password}
          onChange={update('password')}
          autoComplete={isLogin ? 'current-password' : 'new-password'}
          minLength={isLogin ? undefined : 8}
          maxLength={72}
          required
        />
        {isLogin && (
          <p className="forgot">
            <Link to="/forgot-password">Forgot your password?</Link>
          </p>
        )}

        <ErrorNote error={error} />
        {!isLogin && (
          <p className="muted fine-print">
            By signing up you agree to the <Link to="/terms">terms</Link> and the <Link to="/privacy">privacy policy</Link>.
          </p>
        )}
        <button className="button" disabled={busy}>
          {busy ? 'One moment…' : isLogin ? 'Log in' : 'Sign up'}
        </button>

        <p className="muted">
          {isLogin ? 'New here? ' : 'Already have an account? '}
          <Link to={other} state={location.state}>{isLogin ? 'Create an account' : 'Log in'}</Link>
          {' · '}
          <Link to="/">Back to the cover</Link>
        </p>
      </form>
    </CoverLayout>
  );
}
