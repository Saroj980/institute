import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  ACCESS_TOKEN_KEY,
  REFRESH_TOKEN_KEY,
  apiClient,
  clearTokens,
  saveTokens,
} from '../api/client';

export interface PlatformUser {
  id: number;
  name: string;
  email: string;
  is_active: boolean;
  last_login_at?: string | null;
  role: {
    id: number;
    name: string;
    slug: string;
  } | null;
  permissions: string[];
}

interface AuthContextValue {
  user: PlatformUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  hasPermission: (slug: string) => boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<PlatformUser | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const token = localStorage.getItem(ACCESS_TOKEN_KEY);
    if (!token) {
      setLoading(false);
      return;
    }

    apiClient
      .get<{ user: PlatformUser }>('/auth/me')
      .then((res) => setUser(res.data.user))
      .catch(() => {
        clearTokens();
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = async (email: string, password: string) => {
    const res = await apiClient.post<{
      access_token: string;
      refresh_token: string;
      user: PlatformUser;
    }>('/auth/login', { email, password });

    saveTokens(res.data.access_token, res.data.refresh_token);
    setUser(res.data.user);
  };

  const logout = async () => {
    const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);
    try {
      await apiClient.post('/auth/logout', { refresh_token: refreshToken });
    } finally {
      clearTokens();
      setUser(null);
    }
  };

  const hasPermission = (slug: string) => {
    if (!user) return false;
    return user.permissions.includes('*') || user.permissions.includes(slug);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, hasPermission }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
