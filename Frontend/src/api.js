import axios from 'axios';

const BASE_URL = import.meta.env.VITE_BACKEND_URL;

const api = axios.create({
  baseURL: BASE_URL,
  withCredentials: true,
});

// Separate client with no interceptors so /refresh never loops or sends an expired Bearer header.
const refreshClient = axios.create({
  baseURL: BASE_URL,
  withCredentials: true,
});

const AUTH_ENDPOINTS = [
  '/login',
  '/signup',
  '/verify',
  '/resend-otp',
  '/refresh',
  '/logout',
  '/forgot-password',
  '/reset-password',
  '/auth/google',
];

const EXPIRY_BUFFER_MS = 30 * 1000;

function decodeJwtPayload(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    return JSON.parse(atob(padded));
  } catch {
    return null;
  }
}

function isTokenExpiringSoon(token) {
  const payload = decodeJwtPayload(token);
  if (!payload?.exp) return false;
  return payload.exp * 1000 - Date.now() < EXPIRY_BUFFER_MS;
}

function getRefreshUrl(token) {
  const userType = localStorage.getItem('type');
  if (userType === 'superadmin') return '/superadmin/refresh';
  if (userType === 'admin') return '/admin/refresh';
  if (userType === 'user') return '/users/refresh';

  const role = decodeJwtPayload(token)?.role;
  if (role === 'SuperAdmin') return '/superadmin/refresh';
  if (role === 'Admin') return '/admin/refresh';
  return '/users/refresh';
}

function isPublicReadRequest(config) {
  const method = (config?.method || 'get').toLowerCase();
  const url = config?.url || '';
  if (method !== 'get') return false;
  return url === '/users/courses' || url.startsWith('/users/courses?') || /^\/users\/courses\/[^/]+$/.test(url.split('?')[0]);
}

function extractBearerToken(headers) {
  const raw = headers?.authorization || headers?.Authorization || '';
  return raw.startsWith('Bearer ') ? raw.slice(7) : null;
}

function createSilentAuthError(suspended = false) {
  const err = new Error(
    suspended ? 'Your account has been suspended.' : 'Your session has expired. Please sign in again.'
  );
  err.isAuthExpired = true;
  err.silent = true;
  err.suspended = suspended;
  return err;
}

function clearSessionAndNotify(token, suspended = false) {
  const storedType = localStorage.getItem('type');
  const tokenRole = decodeJwtPayload(token)?.role;
  const isSuperAdmin = storedType === 'superadmin' || tokenRole === 'SuperAdmin';

  localStorage.removeItem('accessToken');
  localStorage.removeItem('type');

  window.dispatchEvent(
    new CustomEvent('auth:expired', {
      detail: { isSuperAdmin, suspended },
    })
  );
}

// Share a single in-flight refresh call so parallel requests don't race against refresh-token rotation.
let refreshPromise = null;

function refreshAccessToken(staleToken) {
  const current = localStorage.getItem('accessToken');
  // Reuse a token that another request or tab already refreshed.
  if (current && current !== staleToken && !isTokenExpiringSoon(current)) {
    return Promise.resolve(current);
  }

  if (!refreshPromise) {
    refreshPromise = refreshClient
      .post(getRefreshUrl(staleToken || current))
      .then((res) => {
        const newAccessToken = res.data?.accessToken;
        if (!newAccessToken) {
          throw createSilentAuthError(false);
        }
        localStorage.setItem('accessToken', newAccessToken);
        if (res.data?.role) {
          localStorage.setItem('type', res.data.role);
        }
        return newAccessToken;
      })
      .catch((err) => {
        const suspended = err?.response?.data?.code === 'ACCOUNT_SUSPENDED';
        throw createSilentAuthError(suspended);
      })
      .finally(() => {
        refreshPromise = null;
      });
  }

  return refreshPromise;
}

api.interceptors.request.use(
  async (config) => {
    const url = config.url || '';
    const isAuthEndpoint = AUTH_ENDPOINTS.some((path) => url.includes(path));
    if (isAuthEndpoint || config._skipAuth) {
      return config;
    }

    const token = localStorage.getItem('accessToken');
    if (!token) {
      return config;
    }

    // Proactively refresh before sending when the access token is expired or about to expire.
    if (isTokenExpiringSoon(token)) {
      try {
        const freshToken = await refreshAccessToken(token);
        config.headers.authorization = `Bearer ${freshToken}`;
      } catch (refreshErr) {
        clearSessionAndNotify(token, Boolean(refreshErr.suspended));
        if (isPublicReadRequest(config)) {
          delete config.headers.authorization;
          config._skipAuth = true;
          return config;
        }
        return Promise.reject(refreshErr);
      }
    } else {
      config.headers.authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const url = originalRequest?.url || '';
    const isAuthEndpoint = AUTH_ENDPOINTS.some((path) => url.includes(path));

    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !isAuthEndpoint &&
      !originalRequest._skipAuth
    ) {
      const sentToken = extractBearerToken(originalRequest.headers);
      const isTokenExpired = error.response?.data?.code === 'TOKEN_EXPIRED';

      if (!sentToken && !isTokenExpired) {
        return Promise.reject(error);
      }

      originalRequest._retry = true;

      try {
        const freshToken = await refreshAccessToken(sentToken);
        originalRequest.headers.authorization = `Bearer ${freshToken}`;
        return api(originalRequest);
      } catch (refreshErr) {
        clearSessionAndNotify(sentToken, Boolean(refreshErr.suspended));
        if (isPublicReadRequest(originalRequest)) {
          delete originalRequest.headers.authorization;
          originalRequest._skipAuth = true;
          return api(originalRequest);
        }
        return Promise.reject(refreshErr);
      }
    }

    return Promise.reject(error);
  }
);

export default api;
