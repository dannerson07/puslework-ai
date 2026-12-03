import { useNavigate } from 'react-router';
import TaskForm from '@/components/TaskForm';
import { createTask } from '@/services/taskService';

export default function NewTaskPage() {
  const navigate = useNavigate();

  async function saveNewTask(values) {
    await createTask(values);
    console.log('New task submitted:', values);
    navigate('/tasks');
  }

  return <TaskForm title="Create New Task" submitLabel="Create Task" onSave={saveNewTask} />;
}
