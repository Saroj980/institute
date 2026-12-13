import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';

export const TENANT_ACCESS_TOKEN_KEY = 'bblearn_tenant_access_token';
export const TENANT_REFRESH_TOKEN_KEY = 'bblearn_tenant_refresh_token';
export const TENANT_CODE_KEY = 'bblearn_tenant_code';

const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api/v1';

export const tenantClient = axios.create({
  baseURL: BASE_URL,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
});

export function saveTenantTokens(accessToken: string, refreshToken: string, institutionCode: string) {
  localStorage.setItem(TENANT_ACCESS_TOKEN_KEY, accessToken);
  localStorage.setItem(TENANT_REFRESH_TOKEN_KEY, refreshToken);
  localStorage.setItem(TENANT_CODE_KEY, institutionCode);
}

export function clearTenantTokens() {
  localStorage.removeItem(TENANT_ACCESS_TOKEN_KEY);
  localStorage.removeItem(TENANT_REFRESH_TOKEN_KEY);
  localStorage.removeItem(TENANT_CODE_KEY);
}

let tenantRefreshPromise: Promise<string> | null = null;

async function refreshTenantAccessToken(): Promise<string> {
  if (!tenantRefreshPromise) {
    const refreshToken = localStorage.getItem(TENANT_REFRESH_TOKEN_KEY);
    const institutionCode = localStorage.getItem(TENANT_CODE_KEY);
    if (!refreshToken || !institutionCode) {
      return Promise.reject(new Error('No Tenant refresh token'));
    }

    tenantRefreshPromise = axios
      .post<{ access_token: string; refresh_token: string }>(`${BASE_URL}/tenant/auth/refresh`, {
        institution_code: institutionCode,
        refresh_token: refreshToken,
      })
      .then((res) => {
        saveTenantTokens(res.data.access_token, res.data.refresh_token, institutionCode);
        return res.data.access_token;
      })
      .finally(() => {
        tenantRefreshPromise = null;
      });
  }

  return tenantRefreshPromise;
}

tenantClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(TENANT_ACCESS_TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

tenantClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    const isAuthEndpoint =
      originalRequest?.url?.includes('/tenant/auth/login') ||
      originalRequest?.url?.includes('/tenant/auth/refresh') ||
      originalRequest?.url?.includes('/tenant/resolve');

    if (error.response?.status === 401 && originalRequest && !originalRequest._retry && !isAuthEndpoint) {
      originalRequest._retry = true;
      try {
        const newToken = await refreshTenantAccessToken();
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return tenantClient(originalRequest);
      } catch {
        clearTenantTokens();
        if (window.location.pathname !== '/login') {
          window.location.href = '/login';
        }
      }
    }

    return Promise.reject(error);
  }
);
