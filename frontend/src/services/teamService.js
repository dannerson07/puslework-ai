import api from '@/lib/api';

export async function listTeams(params, signal) {
  const { data } = await api.get('/teams', { params, signal });
  return data;
}

export async function getTeam(teamId, signal) {
  const { data } = await api.get(`/teams/${teamId}`, { signal });
  return data;
}

export async function createTeam({ name, leaderId, memberIds }) {
  const { data } = await api.post('/teams', { name, leaderId, memberIds });
  return data;
}

export async function updateTeam(teamId, payload) {
  const { data } = await api.put(`/teams/${teamId}`, payload);
  return data;
}

export async function addTeamMember(teamId, employeeId) {
  const { data } = await api.post(`/teams/${teamId}/members`, { employeeId });
  return data;
}

export async function removeTeamMember(teamId, memberId) {
  const { data } = await api.delete(`/teams/${teamId}/members/${memberId}`);
  return data;
}

export async function deleteTeam(teamId) {
  await api.delete(`/teams/${teamId}`);
}
