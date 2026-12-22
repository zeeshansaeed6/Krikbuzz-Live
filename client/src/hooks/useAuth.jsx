import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api.js';

const AuthContext = createContext(null);

// The login itself is an HttpOnly cookie that scripts cannot read. Only the public profile lives here, in memory.
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);

  useEffect(() => {
    api('/auth/me').then((d) => setUser(d.user)).catch(() => setUser(null));
  }, []);

  const submit = useCallback(async (mode, fields) => {
    const data = await api(`/auth/${mode}`, { method: 'POST', body: fields });
    setUser(data.user);
  }, []);

  const logout = useCallback(() => {
    api('/auth/logout', { method: 'POST' }).catch(() => {});
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, login: (f) => submit('login', f), signup: (f) => submit('signup', f), logout }), [user, submit, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
