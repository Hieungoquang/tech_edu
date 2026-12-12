import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

import {
  loadServerUrl,
  mobileApi,
  resetServerUrl,
  saveServerUrl,
  setApiAuthToken,
  setOnUnauthorizedHandler,
} from '@/services/api';
import type { MobileUser } from '@/types/api';

WebBrowser.maybeCompleteAuthSession();

const STORAGE_USER_KEY = '@techedu_user';
const STORAGE_TOKEN_KEY = '@techedu_auth_token';

export type SocialProvider = 'google' | 'facebook';

interface AuthContextValue {
  user: MobileUser | null;
  isLoading: boolean;
  serverUrl: string;
  login: (email: string, password: string) => Promise<void>;
  loginWithSocial: (provider: SocialProvider) => Promise<boolean>;
  register: (fullName: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  updateLocalUser: (updated: MobileUser) => Promise<void>;
  updateServerUrl: (url: string) => Promise<string>;
  restoreDefaultServerUrl: () => Promise<string>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<MobileUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [serverUrl, setServerUrl] = useState('');

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [url, savedUser, savedToken] = await Promise.all([
          loadServerUrl(),
          AsyncStorage.getItem(STORAGE_USER_KEY),
          AsyncStorage.getItem(STORAGE_TOKEN_KEY),
        ]);
        if (!mounted) return;
        setServerUrl(url);
        if (savedUser && savedToken) {
          const parsed = JSON.parse(savedUser) as MobileUser;
          setUser(parsed);
          setApiAuthToken(savedToken);
        } else if (savedUser && !savedToken) {
          // Force re-login if legacy session has no signed token
          await AsyncStorage.removeItem(STORAGE_USER_KEY);
        }
      } catch {
        // ignore parse errors
      } finally {
        if (mounted) setIsLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const persistUser = useCallback(async (u: MobileUser, token?: string) => {
    setUser(u);
    setApiAuthToken(token ?? null);
    await AsyncStorage.setItem(STORAGE_USER_KEY, JSON.stringify(u));
    if (token) {
      await AsyncStorage.setItem(STORAGE_TOKEN_KEY, token);
    }
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await mobileApi.login(email, password);
      if (!res.success || !res.user) {
        throw new Error(res.message || 'Đăng nhập thất bại.');
      }
      await persistUser(res.user, res.token);
    },
    [persistUser]
  );

  const loginWithSocial = useCallback(
    async (provider: SocialProvider): Promise<boolean> => {
      const baseUrl = await loadServerUrl();
      const redirectUrl = Linking.createURL('auth-callback');
      const authStartUrl = `${baseUrl}/api/mobile/auth/oauth2/${provider}?appRedirect=${encodeURIComponent(
        redirectUrl
      )}`;

      const result = await WebBrowser.openAuthSessionAsync(authStartUrl, redirectUrl);
      if (result.type !== 'success' || !result.url) {
        return false;
      }

      const parsed = Linking.parse(result.url);
      const errParam = parsed.queryParams?.error;
      if (errParam) {
        throw new Error(Array.isArray(errParam) ? errParam[0] : String(errParam));
      }

      const ticketParam = parsed.queryParams?.ticket;
      const ticket = Array.isArray(ticketParam) ? ticketParam[0] : ticketParam;
      if (!ticket) {
        throw new Error('Không nhận được mã xác thực từ máy chủ.');
      }

      const res = await mobileApi.exchangeOAuthTicket(String(ticket));
      if (!res.success || !res.user) {
        throw new Error(res.message || 'Đăng nhập mạng xã hội thất bại.');
      }

      await persistUser(res.user, res.token);
      return true;
    },
    [persistUser]
  );

  const register = useCallback(
    async (fullName: string, email: string, password: string) => {
      const res = await mobileApi.register(fullName, email, password);
      if (!res.success || !res.user) {
        throw new Error(res.message || 'Đăng ký thất bại.');
      }
      await persistUser(res.user, res.token);
    },
    [persistUser]
  );

  const logout = useCallback(async () => {
    try {
      await mobileApi.logout();
    } catch {
      // ignore network error on logout
    }
    setUser(null);
    setApiAuthToken(null);
    await AsyncStorage.multiRemove([STORAGE_USER_KEY, STORAGE_TOKEN_KEY]);
  }, []);

  useEffect(() => {
    setOnUnauthorizedHandler(() => {
      setUser(null);
      setApiAuthToken(null);
      AsyncStorage.multiRemove([STORAGE_USER_KEY, STORAGE_TOKEN_KEY]).catch(() => {});
    });
    return () => setOnUnauthorizedHandler(null);
  }, []);

  const updateLocalUser = useCallback(async (updated: MobileUser) => {
    setUser(updated);
    await AsyncStorage.setItem(STORAGE_USER_KEY, JSON.stringify(updated));
  }, []);

  const updateServerUrl = useCallback(async (url: string) => {
    const saved = await saveServerUrl(url);
    setServerUrl(saved);
    return saved;
  }, []);

  const restoreDefaultServerUrl = useCallback(async () => {
    const def = await resetServerUrl();
    setServerUrl(def);
    return def;
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        serverUrl,
        login,
        loginWithSocial,
        register,
        logout,
        updateLocalUser,
        updateServerUrl,
        restoreDefaultServerUrl,
      }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
