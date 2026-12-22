import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './api';

const KEY = 'krikbuzz-auth';
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState({});
  useEffect(() => {
    AsyncStorage.getItem(KEY).then((raw) => raw && setAuth(JSON.parse(raw))).catch(() => {});
  }, []);

  const submit = useCallback(async (mode, fields) => {
    const data = await api(`/auth/${mode}`, { method: 'POST', body: fields });
    const next = { token: data.token, user: data.user };
    await AsyncStorage.setItem(KEY, JSON.stringify(next));
    setAuth(next);
  }, []);

  const logout = useCallback(async () => {
    await AsyncStorage.removeItem(KEY);
    setAuth({});
  }, []);

  const value = useMemo(() => ({ ...auth, login: (f) => submit('login', f), signup: (f) => submit('signup', f), logout }), [auth, submit, logout]);
  return createElement(AuthContext.Provider, { value }, children);
}

export const useAuth = () => useContext(AuthContext);
