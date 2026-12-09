import api from '@/lib/api';

function toFormTask(task) {
  return {
    id: task._id,
    title: task.title,
    assigneeName: task.assignedEmployeeId?.fullName,
    description: task.description,
    projectId: task.projectId?._id ?? task.projectId ?? '',
    projectName: task.projectId?.name ?? '',
    assignedEmployeeId: task.assignedEmployeeId?._id ?? task.assignedEmployeeId ?? '',
    priority: task.priority,
    dueDate: task.dueDate.slice(0, 10),
    status: task.status,
    comments: task.comments ?? [],
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,
  };
}

export async function createTask(values) {
  const payload = { ...values, projectId: values.projectId || null };
  const { data } = await api.post('/tasks', payload);
  return toFormTask(data);
}

export async function getTask(taskId) {
  try {
    const { data } = await api.get(`/tasks/${taskId}`);
    return toFormTask(data);
  } catch (error) {
    if (error.response?.status === 404) {
      return null;
    }

    throw error;
  }
}

export async function updateTask(taskId, values) {
  const payload = Object.hasOwn(values, 'projectId')
    ? { ...values, projectId: values.projectId || null }
    : values;
  const { data } = await api.put(`/tasks/${taskId}`, payload);
  return toFormTask(data);
}

export async function deleteTask(taskId) {
  await api.delete(`/tasks/${taskId}`);
}

export async function listTasks(signal) {
  const { data } = await api.get('/tasks', { signal });
  return data.map(toFormTask);
}

export async function listTaskPage(params, signal) {
  const { data } = await api.get('/tasks', { params, signal });
  return {
    ...data,
    tasks: data.tasks.map(toFormTask),
  };
}

export async function addTaskComment(taskId, text) {
  const { data } = await api.post(`/tasks/${taskId}/comments`, { text });
  return toFormTask(data);
}
