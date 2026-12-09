import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import useSocketRefresh from '@/hooks/useSocketRefresh';
import { listTaskPage } from '@/services/taskService';
import { listProjects } from '@/services/projectService';

const statusLabels = {
  pending: 'Pending',
  in_progress: 'In Progress',
  in_review: 'In Review',
  completed: 'Completed',
};

const priorityLabels = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
};

const initialQuery = {
  search: '',
  status: '',
  priority: '',
  projectId: '',
  page: 1,
  limit: 8,
};

export default function TasksPage({ canCreate }) {
  const [query, setQuery] = useState(initialQuery);
  const [result, setResult] = useState(null);
  const [status, setStatus] = useState('loading');
  const [projects, setProjects] = useState([]);

  useEffect(() => {
    const controller = new AbortController();
    listProjects(undefined, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setProjects(Array.isArray(data) ? data : data.projects || []);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');

    listTaskPage(query, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        const lastPage = Math.max(1, data.totalPages || 1);
        if (query.page > lastPage) {
          setQuery((curr) => ({ ...curr, page: lastPage }));
          return;
        }
        setResult(data);
        setStatus('ready');
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus('error');
      });

    return () => controller.abort();
  }, [query]);

  function changeQuery(changes) {
    setQuery((current) => ({ ...current, page: 1, ...changes }));
  }

  const silentRefresh = useCallback(() => {
    listTaskPage(query)
      .then((data) => {
        setResult(data);
        setStatus('ready');
      })
      .catch(() => {});
  }, [query]);

  useSocketRefresh(['task', 'project', 'comment'], silentRefresh);

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-16">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Tasks</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Search, filter, and track task assignments and statuses.
          </p>
        </div>
        {canCreate && (
          <Link to="/tasks/new" className={buttonVariants({ className: 'h-11 px-5' })}>
            Create a task
          </Link>
        )}
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
        <div className="grid gap-2">
          <Label htmlFor="task-search">Search tasks</Label>
          <Input
            id="task-search"
            type="search"
            placeholder="Title or description"
            maxLength={100}
            value={query.search}
            onChange={(event) => changeQuery({ search: event.target.value })}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="task-status-filter">Status</Label>
          <select
            id="task-status-filter"
            className="form-control"
            value={query.status}
            onChange={(event) => changeQuery({ status: event.target.value })}
          >
            <option value="">All statuses</option>
            {Object.entries(statusLabels).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="task-priority-filter">Priority</Label>
          <select
            id="task-priority-filter"
            className="form-control"
            value={query.priority}
            onChange={(event) => changeQuery({ priority: event.target.value })}
          >
            <option value="">All priorities</option>
            {Object.entries(priorityLabels).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="task-project-filter">Project</Label>
          <select
            id="task-project-filter"
            className="form-control"
            value={query.projectId}
            onChange={(event) => changeQuery({ projectId: event.target.value })}
          >
            <option value="">All projects</option>
            {projects.map((project) => (
              <option key={project._id} value={project._id}>{project.name}</option>
            ))}
          </select>
        </div>
      </div>

      {status === 'error' && (
        <p role="alert" className="mt-6 text-sm text-destructive">
          Couldn’t load your tasks. Check the backend connection and refresh.
        </p>
      )}
      {status === 'loading' && (
        <p role="status" className="mt-6 text-sm text-muted-foreground">
          Loading tasks…
        </p>
      )}

      {status === 'ready' && result?.tasks.length === 0 && (
        <p className="mt-6 text-sm text-muted-foreground">
          {query.search || query.status || query.priority || query.projectId
            ? 'No tasks match these filters.'
            : 'No tasks to show yet.'}
        </p>
      )}

      {status === 'ready' && result?.tasks.length > 0 && (
        <ul className="mt-6 grid gap-4 md:grid-cols-2">
          {result.tasks.map((task) => (
            <li key={task.id} className="min-w-0">
              <Card className="rounded-xl border border-border py-5 ring-0">
                <CardContent className="grid gap-2 px-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h2 className="min-w-0 wrap-break-word font-semibold">
                      <Link to={`/tasks/${task.id}`} className="underline decoration-ring underline-offset-4">
                        {task.title}
                      </Link>
                    </h2>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        task.status === 'completed'
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-secondary text-secondary-foreground'
                      }`}
                    >
                      {statusLabels[task.status] ?? task.status}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Assignee: {task.assigneeName ?? 'Unassigned'} · Priority:{' '}
                    <span className="capitalize">{task.priority}</span> · Due{' '}
                    <time dateTime={task.dueDate}>{task.dueDate}</time>
                  </p>
                  {task.projectName && (
                    <p className="text-xs text-muted-foreground">
                      Project:{' '}
                      <Link to={`/projects/${task.projectId}`} className="underline underline-offset-4">
                        {task.projectName}
                      </Link>
                    </p>
                  )}
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}

      {status === 'ready' && result?.total > 0 && (
        <nav aria-label="Tasks pagination" className="mt-6 flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="outline"
            disabled={result.page <= 1}
            onClick={() => setQuery((curr) => ({ ...curr, page: result.page - 1 }))}
          >
            Previous
          </Button>
          <span role="status" className="text-sm">
            Page {result.page} of {result.totalPages} · {result.total}{' '}
            {result.total === 1 ? 'task' : 'tasks'}
          </span>
          <Button
            type="button"
            variant="outline"
            disabled={result.page >= result.totalPages}
            onClick={() => setQuery((curr) => ({ ...curr, page: result.page + 1 }))}
          >
            Next
          </Button>
        </nav>
      )}
    </main>
  );
}
