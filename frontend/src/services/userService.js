import api from '../lib/api';

export async function promoteEmployee(id, role) {
  const { data } = await api.put(`/users/${id}/role`, { role });
  return data;
}

export async function deleteUser(userId) {
  await api.delete(`/users/${userId}`);
}

export async function updateUser(id, { fullName, email }) {
  const { data } = await api.put(`/users/${id}`, { fullName, email });
  return data;
}

export async function createUser({ fullName, email, password }) {
  const { data } = await api.post('/users', { fullName, email, password });
  return data;
}

export async function listAssignees(signal) {
  const { data } = await api.get('/users/assignees', { signal });
  return data;
}

export async function listUsers(signal) {
  const { data } = await api.get('/users', { signal });
  return data;
}
