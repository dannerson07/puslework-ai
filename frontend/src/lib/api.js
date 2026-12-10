import axios from 'axios';

import { backendOrigin } from "./backendOrigin";

const api = axios.create({
  baseURL: `${backendOrigin}/api`,
  timeout: 10000,
  withCredentials: true,
});

export default api;
