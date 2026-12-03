import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env?.VITE_API_URL || '',
  withCredentials: true,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

let unauthorizedHandler = null;

export const setUnauthorizedHandler = (fn) => {
  unauthorizedHandler = fn;
};

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const requestUrl = error.config?.url || '';

    // Trigger session-expired callback for 401s outside auth check/login endpoints
    if (
      status === 401 &&
      typeof unauthorizedHandler === 'function' &&
      !requestUrl.includes('/api/auth/')
    ) {
      unauthorizedHandler();
    }

    const message =
      error.response?.data?.error ||
      (error.code === 'ECONNABORTED' ? 'Request timed out.' : null) ||
      error.message ||
      'Something went wrong.';

    const normalizedError = new Error(message);
    normalizedError.status = status;
    normalizedError.data = error.response?.data;
    return Promise.reject(normalizedError);
  }
);

export const authApi = {
  me: () => api.get('/api/auth/me').then((r) => r.data),
  login: (payload) => api.post('/api/auth/login', payload).then((r) => r.data),
  signup: (payload) => api.post('/api/auth/signup', payload).then((r) => r.data),
  logout: () => api.post('/api/auth/logout').then((r) => r.data),
};

export const tasksApi = {
  list: (status) =>
    api
      .get('/api/tasks', { params: status && status !== 'All' ? { status } : {} })
      .then((r) => r.data),
  create: (payload) => api.post('/api/tasks', payload).then((r) => r.data),
  update: (id, payload) =>
    api.patch(`/api/tasks/${id}`, payload).then((r) => r.data),
  remove: (id) => api.delete(`/api/tasks/${id}`),
  enhance: (input) =>
    api.post('/api/tasks/enhance', { input }).then((r) => r.data),
};

export const timersApi = {
  list: () => api.get('/api/timers').then((r) => r.data),
  getActive: (signal) =>
    api.get('/api/timers/active', { signal }).then((r) => r.data),
  start: (taskId) =>
    api.post('/api/timers/start', { taskId }).then((r) => r.data),
  stop: () => api.post('/api/timers/stop').then((r) => r.data),
  updateLog: (id, payload) =>
    api.patch(`/api/timers/${id}`, payload).then((r) => r.data),
  removeLog: (id) => api.delete(`/api/timers/${id}`),
};

export const summaryApi = {
  getDaily: (tz) =>
    api.get('/api/summary/daily', { params: { tz } }).then((r) => r.data),
};