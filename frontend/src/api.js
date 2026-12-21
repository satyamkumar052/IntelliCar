import axios from 'axios';

export const apiUrl = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');
const api = axios.create({ baseURL: apiUrl, timeout: 30000 });
export const socketUrl = new URL(apiUrl, window.location.origin).origin;

api.interceptors.request.use(config => {
  const token = localStorage.getItem('token');
  if (token && !['/auth/login', '/auth/register'].includes(config.url)) {
    config.headers.Authorization = 'Bearer ' + token;
  }
  return config;
});

api.interceptors.response.use(response => response, error => {
  const token = localStorage.getItem('token');
  const { status, data } = error.response ?? {};
  const invalidSession = data?.code === 'SESSION_INVALID'
    || (status === 401 && data?.message === 'Not authorized, token failed');
  if (token && invalidSession
    && error.config?.headers?.Authorization === 'Bearer ' + token) {
    window.dispatchEvent(new Event('session-expired'));
  }
  return Promise.reject(error);
});

export default api;
