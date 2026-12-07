import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import { ErrorNote } from '../components/Loading.jsx';

/** The log in and sign up pages. They share one form. */
export default function AuthPage({ mode }) {
  const { user, login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [fields, setFields] = useState({ login: '', username: '', email: '', password: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const isLogin = mode === 'login';
  // Where to go afterwards: the page they were trying to open, or their campaigns.
  const goTo = location.state?.from || '/campaigns';

  if (user) return <Navigate to={goTo} replace />;

  const update = (name) => (e) => setFields((f) => ({ ...f, [name]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (isLogin) await login(fields.login, fields.password);
      else await register({ username: fields.username, email: fields.email, password: fields.password });
      navigate(goTo, { replace: true });
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };

  return (
    <div className="book single narrow">
      <form className="page form" onSubmit={submit}>
        <h1 className="title small">{isLogin ? 'Welcome back' : 'Create an account'}</h1>

        {isLogin ? (
          <label>
            Username or email
            <input value={fields.login} onChange={update('login')} autoComplete="username" required autoFocus />
          </label>
        ) : (
          <>
            <label>
              Username
              <input
                value={fields.username}
                onChange={update('username')}
                autoComplete="username"
                pattern="[A-Za-z0-9_]{3,30}"
                title="3–30 letters, numbers or underscores"
                required
                autoFocus
              />
              <small>3–30 letters, numbers or underscores.</small>
            </label>
            <label>
              Email
              <input type="email" value={fields.email} onChange={update('email')} autoComplete="email" required />
            </label>
          </>
        )}

        <label>
          Password
          <input
            type="password"
            value={fields.password}
            onChange={update('password')}
            autoComplete={isLogin ? 'current-password' : 'new-password'}
            minLength={isLogin ? undefined : 8}
            maxLength={72}
            required
          />
          {!isLogin && <small>At least 8 characters.</small>}
        </label>

        <ErrorNote error={error} />
        <button className="button" disabled={busy}>
          {busy ? 'One moment…' : isLogin ? 'Log in' : 'Sign up'}
        </button>

        <p className="muted">
          {isLogin ? (
            <>
              New here? <Link to="/register" state={location.state}>Create an account</Link>
            </>
          ) : (
            <>
              Already have an account? <Link to="/login" state={location.state}>Log in</Link>
            </>
          )}
        </p>
      </form>
    </div>
  );
}
