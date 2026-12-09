import api from '@/lib/api';

export async function listActivities(params, signal) {
  const { data } = await api.get('/activities', { params, signal });
  return data;
}

export async function listNotifications(params, signal) {
  const { data } = await api.get('/notifications', { params, signal });
  return data;
}

export async function markNotificationRead(id) {
  const { data } = await api.put(`/notifications/${id}/read`);
  return data;
}

export async function markAllNotificationsRead() {
  const { data } = await api.put('/notifications/read-all');
  return data;
}
