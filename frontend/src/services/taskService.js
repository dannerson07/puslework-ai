const storageKey = 'pulseworks-tasks';

function readTasks() {
  const saved = localStorage.getItem(storageKey);
  const tasks = saved === null ? [] : JSON.parse(saved);

  if (!Array.isArray(tasks)) {
    throw new Error('Saved tasks must be a list.');
  }

  return tasks;
}

export async function listTasks() {
  return readTasks();
}

export async function createTask(values) {
  const tasks = readTasks();
  const task = {
    ...values,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  };

  localStorage.setItem(storageKey, JSON.stringify([task, ...tasks]));
  return task;
}

export async function getTask(taskId) {
  return readTasks().find((task) => task.id === taskId) ?? null;
}

export async function updateTask(taskId, values) {
  const tasks = readTasks();
  const index = tasks.findIndex((task) => task.id === taskId);
  if (index === -1) throw new Error('Task not found.');

  const existing = tasks[index];
  const updated = { ...existing, ...values, id: existing.id, createdAt: existing.createdAt };
  tasks[index] = updated;
  localStorage.setItem(storageKey, JSON.stringify(tasks));
  return updated;
}
