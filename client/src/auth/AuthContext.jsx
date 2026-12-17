import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, getToken, setToken, setUnauthorizedHandler, TOKEN_KEY } from '../api.js';
import { clearAccountCopies } from '../offline/savedCopies.js';

const AuthContext = createContext(null);

/** Keeps track of who is logged in and shares it with the whole app. */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // Stays true while a saved login is being checked, so pages don't flash the login screen.
  const [loading, setLoading] = useState(Boolean(getToken()));

  // Logging out also deletes the sheets and campaigns saved on this device for offline use.
  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    clearAccountCopies();
  }, []);

  // When the page opens, use the saved login if there is one.
  useEffect(() => {
    setUnauthorizedHandler(logout);
    if (!getToken()) return;
    api('/auth/me')
      .then((data) => setUser(data.user))
      .catch(() => {}) // A 401 already logs out. If the server is down and nothing is saved, keep the login for next time.
      .finally(() => setLoading(false));
  }, [logout]);

  // A browser keeps one login for all its tabs. When another tab logs in or out, this tab reloads as that account,
  // so it never shows one account's name while acting as another.
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === TOKEN_KEY && e.newValue !== e.oldValue) window.location.reload();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Clears any copies saved for another account before this one starts saving its own.
  const saveLogin = useCallback(async (data) => {
    await clearAccountCopies();
    setToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const login = useCallback(
    (loginName, password) => api('/auth/login', { method: 'POST', body: { login: loginName, password } }).then(saveLogin),
    [saveLogin],
  );

  const register = useCallback(
    (fields) => api('/auth/register', { method: 'POST', body: fields }).then(saveLogin),
    [saveLogin],
  );

  // Sets the new password from an emailed link, then logs in with it.
  const resetPassword = useCallback(
    (token, password) => api('/auth/reset-password', { method: 'POST', body: { token, password } }).then(saveLogin),
    [saveLogin],
  );

  const value = useMemo(
    () => ({ user, loading, login, register, logout, resetPassword }),
    [user, loading, login, register, logout, resetPassword],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/** Gives a component the logged-in user plus login, register, logout and resetPassword. */
export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth must be used inside <AuthProvider>');
  return auth;
}
