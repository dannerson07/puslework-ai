import axios from 'axios';

const backendOrigin = import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.DEV ? '' : 'http://localhost:5000');

const api = axios.create({
  baseURL: backendOrigin.replace(/\/$/, '') + '/api',
  timeout: 10000,
  withCredentials: true,
});

export default api;
