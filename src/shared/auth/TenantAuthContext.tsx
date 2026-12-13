import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  TENANT_ACCESS_TOKEN_KEY,
  TENANT_REFRESH_TOKEN_KEY,
  clearTenantTokens,
  saveTenantTokens,
  tenantClient,
} from '../api/tenantClient';

export interface TenantInstitution {
  uuid: string;
  code: string;
  name: string;
  subdomain?: string;
  status: string;
  type: { code: string; name: string } | null;
  enabled_modules: Array<{ code: string; name: string }>;
}

export interface TenantUser {
  id: number;
  name: string;
  email: string;
  role: string;
  permissions?: string[];
}

export interface TenantBranchSummary {
  id: number;
  code: string;
  name: string;
  is_main: boolean;
}

interface TenantAuthContextValue {
  institution: TenantInstitution | null;
  user: TenantUser | null;
  branches: TenantBranchSummary[];
  activeBranchId: number | null;
  setActiveBranchId: (id: number | null) => void;
  loading: boolean;
  resolveInstitution: (code: string) => Promise<TenantInstitution>;
  login: (institutionCode: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  hasPermission: (slug: string) => boolean;
}

const TenantAuthContext = createContext<TenantAuthContextValue | undefined>(undefined);

export const TenantAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [institution, setInstitution] = useState<TenantInstitution | null>(null);
  const [user, setUser] = useState<TenantUser | null>(null);
  const [branches, setBranches] = useState<TenantBranchSummary[]>([]);
  const [activeBranchId, setActiveBranchId] = useState<number | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const token = localStorage.getItem(TENANT_ACCESS_TOKEN_KEY);
    if (!token) {
      setLoading(false);
      return;
    }

    tenantClient
      .get<{ institution: TenantInstitution; user: TenantUser; branches?: TenantBranchSummary[] }>('/tenant/auth/me')
      .then((res) => {
        setInstitution(res.data.institution);
        setUser(res.data.user);
        const br = res.data.branches || [];
        setBranches(br);
        if (br.length > 0) {
          setActiveBranchId(br[0].id);
        }
      })
      .catch(() => {
        clearTenantTokens();
        setInstitution(null);
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const resolveInstitution = async (code: string) => {
    const res = await tenantClient.post<{ institution: TenantInstitution }>('/tenant/resolve', {
      institution_code: code,
    });
    return res.data.institution;
  };

  const login = async (institutionCode: string, email: string, password: string) => {
    const res = await tenantClient.post<{
      access_token: string;
      refresh_token: string;
      institution: TenantInstitution;
      user: TenantUser;
      branches?: TenantBranchSummary[];
    }>('/tenant/auth/login', {
      institution_code: institutionCode,
      email,
      password,
    });

    saveTenantTokens(res.data.access_token, res.data.refresh_token, res.data.institution.code);
    setInstitution(res.data.institution);
    setUser(res.data.user);
    const br = res.data.branches || [];
    setBranches(br);
    if (br.length > 0) {
      setActiveBranchId(br[0].id);
    }
  };

  const logout = async () => {
    const refreshToken = localStorage.getItem(TENANT_REFRESH_TOKEN_KEY);
    try {
      await tenantClient.post('/tenant/auth/logout', { refresh_token: refreshToken });
    } finally {
      clearTenantTokens();
      setInstitution(null);
      setUser(null);
      setBranches([]);
      setActiveBranchId(null);
    }
  };

  const hasPermission = (slug: string) => {
    const perms = user?.permissions || [];
    return perms.includes('*') || perms.includes(slug);
  };

  return (
    <TenantAuthContext.Provider
      value={{
        institution,
        user,
        branches,
        activeBranchId,
        setActiveBranchId,
        loading,
        resolveInstitution,
        login,
        logout,
        hasPermission,
      }}
    >
      {children}
    </TenantAuthContext.Provider>
  );
};

export const useTenantAuth = () => {
  const ctx = useContext(TenantAuthContext);
  if (!ctx) throw new Error('useTenantAuth must be used inside TenantAuthProvider');
  return ctx;
};
