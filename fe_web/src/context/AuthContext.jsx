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
      const authUser = res.data?.authenticated ? res.data.user : null;
      setUser(authUser);
      if (res.data?.global) {
        setGlobalData(res.data.global);
      }
      if (res.data?.unreadNotifications !== undefined) {
        setUnreadNotifications(res.data.unreadNotifications);
      }
      return authUser;
    } catch {
      setUser(null);
      return null;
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
    try {
      sessionStorage.removeItem('techedu_clippy_welcomed');
    } catch {
      // ignore
    }
  }, []);

  const role = String(user?.role || '').toUpperCase();

  return (
    <AuthContext.Provider
      value={{
        user,
        role,
        setUser,
        globalData,
        loading,
        refreshAuth,
        logout,
        unreadNotifications,
        setUnreadNotifications,
        isAdmin: role === 'ADMIN',
        isInstructor: role === 'INSTRUCTOR',
        isStudent: role === 'STUDENT',
        isStaff: role === 'ADMIN' || role === 'INSTRUCTOR',
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
