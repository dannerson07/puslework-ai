import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import TaskForm, { employees } from '@/components/TaskForm';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { getTask, updateTask } from '@/services/taskService';

const statusLabels = {
  pending: 'Pending',
  in_progress: 'In Progress',
  completed: 'Completed',
};

export default function TaskRecordPage({ mode = 'details' }) {
  const { taskId } = useParams();
  const navigate = useNavigate();
  const [result, setResult] = useState(null);

  useEffect(() => {
    let active = true;

    getTask(taskId)
      .then((task) => {
        if (active) setResult({ taskId, task });
      })
      .catch(() => {
        if (active) setResult({ taskId, error: true });
      });

    return () => {
      active = false;
    };
  }, [taskId]);

  if (result?.taskId !== taskId) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <p role="status">Loading task…</p>
      </main>
    );
  }

  if (!result.task) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <h1 className="text-3xl font-semibold">
          {result.error ? 'Couldn’t load this task' : 'Task not found'}
        </h1>
        <Link to="/tasks" className={buttonVariants({ className: 'mt-5' })}>
          Back to My Tasks
        </Link>
      </main>
    );
  }

  const { task } = result;
  const detailsPath = `/tasks/${task.id}`;

  if (mode === 'edit') {
    return (
      <TaskForm
        key={task.id}
        title="Edit Task"
        submitLabel="Save changes"
        initialValues={task}
        cancelTo={detailsPath}
        onSave={async (values) => {
          await updateTask(task.id, values);
          navigate(detailsPath, { replace: true });
        }}
      />
    );
  }

  const assignee = employees.find((employee) => employee.id === task.assignedEmployeeId);

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-16">
      <Link to="/tasks" className="text-sm underline underline-offset-4">Back to My Tasks</Link>
      <Card className="mt-5 rounded-xl border border-border py-6 ring-0">
        <CardContent className="px-6">
          <h1 className="wrap-break-word text-3xl font-semibold tracking-tight">{task.title}</h1>
          <p className="mt-4 whitespace-pre-wrap wrap-break-word text-sm leading-6">{task.description}</p>
          <dl className="mt-6 grid gap-4 border-t border-border pt-5 sm:grid-cols-2">
            <div>
              <dt className="text-sm text-muted-foreground">Assigned employee</dt>
              <dd className="mt-1 font-medium">{assignee?.name ?? task.assignedEmployeeId}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Priority</dt>
              <dd className="mt-1 font-medium capitalize">{task.priority}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Due date</dt>
              <dd className="mt-1 font-medium"><time dateTime={task.dueDate}>{task.dueDate}</time></dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Status</dt>
              <dd className="mt-1 font-medium">{statusLabels[task.status] ?? task.status}</dd>
            </div>
          </dl>
          <Link to={`${detailsPath}/edit`} className={buttonVariants({ className: 'mt-6 h-11 px-5' })}>
            Edit task
          </Link>
        </CardContent>
      </Card>
    </main>
  );
}
