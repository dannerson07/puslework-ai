import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { fetchSampleTasks } from '@/lib/mockApi';

export default function DashboardPage() {
  const [requestVersion, setRequestVersion] = useState(0);
  const [result, setResult] = useState({ status: 'loading' });

  useEffect(() => {
    const controller = new AbortController();

    fetchSampleTasks(controller.signal)
      .then((tasks) => {
        if (!controller.signal.aborted) setResult({ status: 'ready', tasks });
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ status: 'error' });
      });

    return () => controller.abort();
  }, [requestVersion]);

  function refreshTasks() {
    setResult({ status: 'loading' });
    setRequestVersion((version) => version + 1);
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-16">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
        Dashboard
      </h1>
      <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground sm:text-base">
        Open the task form to give an assignment an owner, a deadline, and a
        starting status.
      </p>

      <Card className="mt-6 max-w-xl rounded-xl border border-border border-t-4 border-t-[var(--brand-accent)] py-6 ring-0">
        <CardContent className="px-6">
          <h2 className="text-xl font-semibold tracking-tight">Task workspace</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Have the task details ready? Start a new assignment.
          </p>
          <Link
            to="/tasks/new"
            className={buttonVariants({ className: 'mt-5 h-11 px-5' })}
          >
            Create a task
          </Link>
        </CardContent>
      </Card>

      <section aria-labelledby="sample-tasks-heading" className="mt-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="sample-tasks-heading" className="text-xl font-semibold tracking-tight">
              Sample tasks
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Read-only demo data from JSONPlaceholder.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={refreshTasks}
            disabled={result.status === 'loading'}
          >
            {result.status === 'error' ? 'Retry' : 'Refresh tasks'}
          </Button>
        </div>

        <div className="mt-4">
          {result.status === 'loading' && (
            <p role="status" className="text-sm text-muted-foreground">Loading sample tasks…</p>
          )}
          {result.status === 'error' && (
            <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
              Couldn’t load sample tasks. Check your connection and select Retry.
            </p>
          )}
          {result.status === 'ready' && (result.tasks.length ? (
            <ul className="divide-y divide-border rounded-xl border border-border bg-card">
              {result.tasks.map((task) => (
                <li key={task.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 text-sm">
                  <span className="min-w-0 wrap-break-word">{task.title}</span>
                  <span className={`rounded-full px-3 py-1 text-xs font-medium ${task.completed ? 'bg-primary text-primary-foreground' : 'bg-secondary text-secondary-foreground'}`}>
                    {task.completed ? 'Completed' : 'Pending'}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p role="status" className="text-sm text-muted-foreground">No sample tasks were returned.</p>
          ))}
        </div>
      </section>
    </main>
  );
}
