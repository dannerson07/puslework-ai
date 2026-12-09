import api from '../lib/api';

export async function setUserActivation(id, isActive) {
  const { data } = await api.put(`/users/${id}/activation`, { isActive });
  return data;
}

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

export async function createUser({ fullName, email, password, role }) {
  const payload = role ? { fullName, email, password, role } : { fullName, email, password };
  const { data } = await api.post('/users', payload);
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

export async function listUserPage(params, signal) {
  const { data } = await api.get('/users', { params, signal });
  return data;
}
