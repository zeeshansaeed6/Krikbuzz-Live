import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { api } from '../lib/api.js';

const AuthContext = createContext(null);
const KEY = 'krikbuzz-auth';

const load = () => {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
};

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(load);

  const submit = useCallback(async (mode, fields) => {
    const data = await api(`/auth/${mode}`, { method: 'POST', body: fields });
    localStorage.setItem(KEY, JSON.stringify({ token: data.token, user: data.user }));
    setAuth({ token: data.token, user: data.user });
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(KEY);
    setAuth({});
  }, []);

  const value = useMemo(() => ({ ...auth, login: (f) => submit('login', f), signup: (f) => submit('signup', f), logout }), [auth, submit, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
