import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, getToken, setToken, setUnauthorizedHandler } from '../api.js';

const AuthContext = createContext(null);

/** Keeps track of who is logged in and shares it with the whole app. */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // Stays true while a saved login is being checked, so pages don't flash the login screen.
  const [loading, setLoading] = useState(Boolean(getToken()));

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
  }, []);

  // When the page opens, use the saved login if there is one.
  useEffect(() => {
    setUnauthorizedHandler(logout);
    if (!getToken()) return;
    api('/auth/me')
      .then((data) => setUser(data.user))
      .catch(() => {}) // A 401 already logs out; if the server is down, keep the login for next time.
      .finally(() => setLoading(false));
  }, [logout]);

  const saveLogin = useCallback((data) => {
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

  const value = useMemo(() => ({ user, loading, login, register, logout }), [user, loading, login, register, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/** Gives a component the logged-in user plus login, register and logout. */
export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth must be used inside <AuthProvider>');
  return auth;
}
