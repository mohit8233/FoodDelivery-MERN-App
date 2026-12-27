import axios from 'axios';
import { io } from 'socket.io-client';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
// Access + CSRF tokens live ONLY in memory (never localStorage), so an XSS
// bug cannot read a long-lived token from storage. On page reload the
// session is restored from the httpOnly refresh cookie via /auth/refresh.
let accessToken = null;
let csrfToken = null;
export const setAccessToken = (t) => { accessToken = t || null; };
export const getAccessToken = () => accessToken;
export const setCsrfToken = (t) => { csrfToken = t || null; };
export const clearSessionTokens = () => { accessToken = null; csrfToken = null; localStorage.removeItem('accessToken'); };

const api = axios.create({ baseURL: API_URL, withCredentials: true });
api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  if (csrfToken && ['post', 'put', 'patch', 'delete'].includes((config.method || 'get').toLowerCase())) {
    config.headers['x-csrf-token'] = csrfToken;
  }
  return config;
});

let refreshing = null;
// Restore/refresh session: first get a CSRF token (double-submit), then call
// /auth/refresh which rotates refresh + CSRF cookies and returns new tokens.
export const refreshSession = () => {
  refreshing = refreshing || (async () => {
    if (!csrfToken) {
      const { data } = await axios.get(`${API_URL}/auth/csrf`, { withCredentials: true });
      csrfToken = data.csrfToken;
    }
    const { data } = await axios.post(`${API_URL}/auth/refresh`, {}, {
      withCredentials: true,
      headers: { 'x-csrf-token': csrfToken }
    });
    accessToken = data.accessToken;
    csrfToken = data.csrfToken || csrfToken;
    return data;
  })().finally(() => { refreshing = null; });
  return refreshing;
};

api.interceptors.response.use((r) => {
  if (r.data?.csrfToken) csrfToken = r.data.csrfToken;
  if (r.data?.accessToken) accessToken = r.data.accessToken;
  return r;
}, async (error) => {
  const original = error.config;
  if (error.response?.status === 401 && original && !original._retry && !original.url.includes('/auth/')) {
    original._retry = true;
    try {
      const data = await refreshSession();
      original.headers.Authorization = `Bearer ${data.accessToken}`;
      if (csrfToken) original.headers['x-csrf-token'] = csrfToken;
      return api(original);
    } catch { clearSessionTokens(); localStorage.removeItem('user'); }
  }
  return Promise.reject(error);
});
export const errMsg = (e) => e.response?.data?.message || e.message || 'Something went wrong';
export const getSocket = () => {
  const socket = io(import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000', {
    autoConnect: false,
    transports: ['websocket', 'polling']
  });
  // Always refresh first so the socket handshake carries a fresh access token.
  refreshSession()
    .then((data) => { socket.auth = { token: data.accessToken }; socket.connect(); })
    .catch(() => socket.connect()); // guest socket: public events only, joinOrder will be denied
  return socket;
};
export default api;
