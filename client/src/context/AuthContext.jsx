import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authModal, setAuthModal] = useState(null); // null | 'login' | 'register' | 'forgot'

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
    const fallbackTimer = setTimeout(() => setLoading(false), 1500);
    refreshUser().finally(() => clearTimeout(fallbackTimer));
    return () => clearTimeout(fallbackTimer);
  }, []);

  function openAuthModal(mode = 'login') {
    setAuthModal(mode);
  }

  function closeAuthModal() {
    setAuthModal(null);
  }

  const requireAuthAction = useCallback(
    (fn) => {
      if (!user) {
        setAuthModal('login');
        return false;
      }
      if (typeof fn === 'function') fn();
      return true;
    },
    [user]
  );

  async function login(identifier, password) {
    const { data } = await api.post('/auth/login', { identifier, password });
    await refreshUser();
    setAuthModal(null);
    return data.user;
  }

  async function register(payload) {
    const { data } = await api.post('/auth/register', payload);
    await refreshUser();
    setAuthModal(null);
    return data.user;
  }

  async function forgotPassword(email) {
    const { data } = await api.post('/auth/forgot-password', { email });
    return data;
  }

  async function resetPassword(token, password) {
    const { data } = await api.post('/auth/reset-password', { token, password });
    return data;
  }

  async function logout() {
    await api.post('/auth/logout').catch(() => {});
    setUser(null);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        loading,
        authModal,
        openAuthModal,
        closeAuthModal,
        requireAuthAction,
        login,
        register,
        forgotPassword,
        resetPassword,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
