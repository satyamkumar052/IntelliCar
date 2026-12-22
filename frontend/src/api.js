import axios from 'axios';

export const apiUrl = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');
export const apiOrigin = new URL(apiUrl, window.location.origin).origin;
export const socketUrl = apiOrigin;
const api = axios.create({ baseURL: apiUrl, timeout: 90000 });

// Track slow requests individually so a fast parallel response cannot hide a pending one.
const slowRequests = new Set();
const listeners = new Set();
export const connection = {
  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  isWaiting: () => slowRequests.size > 0,
};

function finishRequest(config) {
  clearTimeout(config?.connectionTimer);
  if (slowRequests.delete(config?.connectionTimer) && !slowRequests.size) {
    listeners.forEach(listener => listener());
  }
}

api.interceptors.request.use(config => {
  const token = localStorage.getItem('token');
  if (token && !['/auth/login', '/auth/register'].includes(config.url)) {
    config.headers.Authorization = 'Bearer ' + token;
  }
  config.connectionTimer = window.setTimeout(() => {
    slowRequests.add(config.connectionTimer);
    if (slowRequests.size === 1) listeners.forEach(listener => listener());
  }, 2000);
  return config;
});

api.interceptors.response.use(response => {
  finishRequest(response.config);
  return response;
}, async error => {
  finishRequest(error.config);
  const token = localStorage.getItem('token');
  const status = error.response?.status;
  let data = error.response?.data;
  // A file request receives JSON authentication errors as blobs too.
  if (status === 401 && data instanceof Blob && data.type.startsWith('application/json')) {
    data = await data.text().then(JSON.parse).catch(() => null);
  }
  const invalidSession = data?.code === 'SESSION_INVALID'
    || (status === 401 && data?.message === 'Not authorized, token failed');
  if (token && invalidSession
    && error.config?.headers?.Authorization === 'Bearer ' + token) {
    window.dispatchEvent(new Event('session-expired'));
  }
  return Promise.reject(error);
});

export default api;
