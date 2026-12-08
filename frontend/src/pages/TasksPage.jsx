import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { listTasks } from '@/services/taskService';

const statusLabels = {
  pending: 'Pending',
  in_progress: 'In Progress',
  completed: 'Completed',
};

export default function TasksPage({ canCreate }) {
  const [tasks, setTasks] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    listTasks()
      .then((savedTasks) => {
        if (active) setTasks(savedTasks);
      })
      .catch(() => {
        if (active) setError('Couldn’t load your tasks.');
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-16">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold tracking-tight">My Tasks</h1>
        {canCreate && <Link to="/tasks/new" className={buttonVariants({ className: 'h-11 px-5' })}>
          Create a task
        </Link>}
      </div>

      {error && (
        <p role="alert" className="mt-6 text-sm text-destructive">{error}</p>
      )}
      {!error && tasks === null && (
        <p role="status" className="mt-6 text-sm text-muted-foreground">
          Loading tasks…
        </p>
      )}
      {tasks?.length === 0 && (
        <p className="mt-6 text-sm text-muted-foreground">
          No tasks to show yet.
        </p>
      )}
      {tasks?.length > 0 && (
        <ul className="mt-6 grid gap-4 md:grid-cols-2">
          {tasks.map((task) => (
            <li key={task.id} className="min-w-0">
              <Card className="rounded-xl border border-border py-5 ring-0">
                <CardContent className="px-5">
                  <h2 className="wrap-break-word font-semibold">
                    <Link to={`/tasks/${task.id}`} className="underline decoration-ring underline-offset-4">
                      {task.title}
                    </Link>
                  </h2>
                  <p className="mt-2 text-sm text-muted-foreground">
                    {statusLabels[task.status]} · Due{' '}
                    <time dateTime={task.dueDate}>{task.dueDate}</time>
                  </p>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
