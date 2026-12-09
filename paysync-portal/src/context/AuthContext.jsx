import { createContext, useContext, useMemo, useState } from 'react';
import client from '../api/client';

const AuthContext = createContext(null);

/** Provides auth state (current user + token) and login/logout actions. */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const raw = localStorage.getItem('paysync_user');
    return raw ? JSON.parse(raw) : null;
  });

  const login = async (email, password) => {
    const { data } = await client.post('/auth/login', { email, password });
    const loggedIn = {
      userId: data.userId,
      username: data.username,
      email: data.email,
      role: data.role,
    };
    localStorage.setItem('paysync_token', data.token);
    localStorage.setItem('paysync_user', JSON.stringify(loggedIn));
    setUser(loggedIn);
    return loggedIn;
  };

  const logout = () => {
    localStorage.removeItem('paysync_token');
    localStorage.removeItem('paysync_user');
    setUser(null);
  };

  const value = useMemo(
    () => ({ user, isAuthenticated: !!user, login, logout }),
    [user]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
