import api from '@/lib/api';

export async function listProjects(params, signal) {
  const { data } = await api.get('/projects', { params, signal });
  return data;
}

export async function getProject(projectId, signal) {
  const { data } = await api.get(`/projects/${projectId}`, { signal });
  return data;
}

export async function createProject(values) {
  const { data } = await api.post('/projects', values);
  return data;
}

export async function updateProject(projectId, values) {
  const { data } = await api.put(`/projects/${projectId}`, values);
  return data;
}

export async function deleteProject(projectId) {
  await api.delete(`/projects/${projectId}`);
}
