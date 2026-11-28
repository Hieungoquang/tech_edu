import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [globalData, setGlobalData] = useState({ categories: [], tags: [], instructors: [] });
  const [loading, setLoading] = useState(true);
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  const refreshAuth = useCallback(async () => {
    try {
      const res = await api.get('/api/web/me');
      setUser(res.data?.authenticated ? res.data.user : null);
      if (res.data?.global) {
        setGlobalData(res.data.global);
      }
      if (res.data?.unreadNotifications !== undefined) {
        setUnreadNotifications(res.data.unreadNotifications);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAuth();
  }, [refreshAuth]);

  const logout = useCallback(async () => {
    try {
      await api.post('/api/web/auth/logout');
    } catch {
      // ignore
    }
    setUser(null);
    setUnreadNotifications(0);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        globalData,
        loading,
        refreshAuth,
        logout,
        unreadNotifications,
        setUnreadNotifications,
        isAdmin: user?.role === 'ADMIN',
        isInstructor: user?.role === 'INSTRUCTOR' || user?.role === 'ADMIN',
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
