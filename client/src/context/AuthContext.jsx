import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  async function refreshUser() {
    try {
      const { data } = await api.get('/auth/me');
      setUser(data.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refreshUser();
  }, []);

  async function login(identifier, password) {
    const { data } = await api.post('/auth/login', { identifier, password });
    if (data.token) localStorage.setItem('meridian_token', data.token);
    await refreshUser();
    return data.user;
  }

  async function register(payload) {
    const { data } = await api.post('/auth/register', payload);
    if (data.token) localStorage.setItem('meridian_token', data.token);
    await refreshUser();
    return data.user;
  }

  async function logout() {
    await api.post('/auth/logout').catch(() => {});
    localStorage.removeItem('meridian_token');
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, setUser, loading, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
