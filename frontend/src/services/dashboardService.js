import api from '@/lib/api';

export async function getDashboard(signal) {
  const { data } = await api.get('/dashboard', { signal });
  return data;
}
