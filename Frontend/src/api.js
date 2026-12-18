import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_BACKEND_URL,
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

function getRefreshUrl() {
  const userType = localStorage.getItem('type');
  if (userType === 'superadmin') return '/superadmin/refresh';
  if (userType === 'admin') return '/admin/refresh';
  return '/users/refresh';
}

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('accessToken');
    if (token) {
      config.headers.authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Share a single in-flight refresh request so parallel 401s don't race against token rotation.
let refreshPromise = null;

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const url = originalRequest?.url || '';
    const isAuthEndpoint = AUTH_ENDPOINTS.some((path) => url.includes(path));

    if (error.response?.status === 401 && originalRequest && !originalRequest._retry && !isAuthEndpoint) {
      const hasSession = Boolean(localStorage.getItem('accessToken'));
      if (!hasSession) {
        return Promise.reject(error);
      }

      originalRequest._retry = true;

      try {
        if (!refreshPromise) {
          refreshPromise = api
            .post(getRefreshUrl())
            .then((res) => res.data.accessToken)
            .finally(() => {
              refreshPromise = null;
            });
        }

        const newToken = await refreshPromise;
        localStorage.setItem('accessToken', newToken);
        originalRequest.headers.authorization = `Bearer ${newToken}`;
        return api(originalRequest);
      } catch (refreshError) {
        const userType = localStorage.getItem('type');
        localStorage.removeItem('accessToken');
        localStorage.removeItem('type');

        const target = userType === 'superadmin' ? '/superadmin/login' : '/';
        if (window.location.pathname !== target) {
          window.location.href = target;
        }
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export default api;
