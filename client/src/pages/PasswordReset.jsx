import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { ErrorNote } from '../components/Loading.jsx';
import { CoverLayout } from '../components/Book.jsx';
import PasswordInput from '../components/PasswordInput.jsx';
import { homeFor } from '../paths.js';

const cover = (
  <>
    <p className="cover-title small">Grimoire</p>
    <p className="cover-tagline">A new key for the lock</p>
  </>
);

/** Asks for an email and sends a link to choose a new password. */
export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api('/auth/forgot-password', { method: 'POST', body: { email: email.trim() } });
      setSent(true);
    } catch (err) {
      setError(err);
    }
    setBusy(false);
  };

  return (
    <CoverLayout cover={cover}>
      <form className="page auth-page form" onSubmit={submit}>
        <h1 className="title small">Forgot your password?</h1>
        {sent ? (
          <p>
            If an account uses <strong>{email}</strong>, a link to choose a new password is on its way. It works for an
            hour. Check your spam folder if it doesn’t show up in a few minutes.{' '}
            <button type="button" className="link-button" onClick={() => setSent(false)}>Send it again</button>
          </p>
        ) : (
          <>
            <p>Enter the email you signed up with and we’ll send you a link to choose a new password.</p>
            <label>
              Email
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" autoCapitalize="none" required autoFocus />
            </label>
            <ErrorNote error={error} />
            <button className="button" disabled={busy}>{busy ? 'One moment…' : 'Send the link'}</button>
          </>
        )}
        <p className="muted">
          <Link to="/login">Back to log in</Link>
        </p>
      </form>
    </CoverLayout>
  );
}

/** Reads the secret from the emailed link once, then takes it out of the address bar. */
function takeTokenFromLink() {
  const token = window.location.hash.slice(1);
  if (token) window.history.replaceState(window.history.state, '', window.location.pathname);
  return token;
}

/** The page an emailed reset link opens. Sets the new password and logs in. */
export function ResetPassword() {
  const { resetPassword } = useAuth();
  const navigate = useNavigate();
  const [token] = useState(takeTokenFromLink);
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const account = await resetPassword(token, password);
      navigate(homeFor(account), { replace: true, state: { notice: 'Your password has been changed.' } });
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };

  return (
    <CoverLayout cover={cover}>
      <form className="page auth-page form" onSubmit={submit}>
        <h1 className="title small">Choose a new password</h1>
        {token ? (
          <>
            <PasswordInput
              label="New password"
              hint="At least 8 characters. Every other device you’re logged in on will be logged out."
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              minLength={8}
              maxLength={72}
              required
              autoFocus
            />
            <ErrorNote error={error} />
            <button className="button" disabled={busy}>{busy ? 'One moment…' : 'Save new password'}</button>
          </>
        ) : (
          <p>This link is missing its secret part. Open the whole link from your email, or ask for a new one.</p>
        )}
        <p className="muted">
          <Link to="/forgot-password">Ask for a new link</Link>
          {' · '}
          <Link to="/login">Back to log in</Link>
        </p>
      </form>
    </CoverLayout>
  );
}
