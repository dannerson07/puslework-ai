import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import ActivityFeed from '@/components/ActivityFeed';
import { getDashboard } from '@/services/dashboardService';

const taskStatusLabels = {
  pending: 'Pending',
  in_progress: 'In Progress',
  in_review: 'In Review',
  completed: 'Completed',
};

const projectStatusLabels = {
  planning: 'Planning',
  active: 'Active',
  on_hold: 'On Hold',
  completed: 'Completed',
};

function StatCard({ label, value, detail }) {
  return (
    <Card className="rounded-xl border border-border border-t-4 border-t-[var(--brand-accent)] py-5 ring-0">
      <CardContent className="px-5">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="mt-2 text-3xl font-semibold tracking-tight">{value}</p>
        {detail && <p className="mt-1 text-xs text-muted-foreground">{detail}</p>}
      </CardContent>
    </Card>
  );
}

export default function DashboardPage({ canCreate, user }) {
  const [requestVersion, setRequestVersion] = useState(0);
  const [result, setResult] = useState({ status: 'loading' });

  useEffect(() => {
    const controller = new AbortController();

    getDashboard(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setResult({ status: 'ready', data });
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ status: 'error' });
      });

    return () => controller.abort();
  }, [requestVersion]);

  function refresh() {
    setResult({ status: 'loading' });
    setRequestVersion((version) => version + 1);
  }

  const silentRefresh = useCallback(() => {
    getDashboard()
      .then((freshData) => {
        setResult({ status: 'ready', data: freshData });
      })
      .catch(() => {});
  }, []);

  const data = result.data;
  const todayIso = new Date().toISOString().slice(0, 10);

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-16">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="rounded-full bg-secondary px-3 py-1 text-xs font-medium capitalize text-secondary-foreground">
            {user?.role ?? 'workspace'} dashboard
          </span>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
            Welcome{user?.fullName ? `, ${user.fullName}` : ''}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
            Live overview of teams, project progress, and task execution based on your role.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {canCreate && (
            <Link to="/tasks/new" className={buttonVariants({ className: 'h-10 px-4' })}>
              Create task
            </Link>
          )}
          <Button
            type="button"
            variant="outline"
            onClick={refresh}
            disabled={result.status === 'loading'}
          >
            {result.status === 'error' ? 'Retry' : 'Refresh'}
          </Button>
        </div>
      </div>

      {result.status === 'loading' && (
        <p role="status" className="mt-8 text-sm text-muted-foreground">
          Loading dashboard metrics…
        </p>
      )}

      {result.status === 'error' && (
        <p role="alert" className="mt-8 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          Couldn’t load dashboard data. Check your connection and select Retry.
        </p>
      )}

      {result.status === 'ready' && data && (
        <div className="mt-8 grid gap-8">
          <section aria-label="Workspace summary" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {data.users && (
              <StatCard
                label="Users"
                value={data.users.total}
                detail={`${data.users.active} active · ${data.users.inactive} inactive`}
              />
            )}
            <StatCard
              label={user?.role === 'admin' ? 'Total Teams' : 'My Teams'}
              value={data.teams.total}
              detail="Collaborating teams"
            />
            <StatCard
              label="Projects"
              value={data.projects.total}
              detail={`${data.projects.active} active · ${data.projects.completed} completed`}
            />
            <StatCard
              label="Assigned & Overdue"
              value={data.tasks.assigned}
              detail={`${data.tasks.overdue} overdue · ${data.tasks.total} total in scope`}
            />
          </section>

          <section aria-labelledby="task-summary-heading">
            <h2 id="task-summary-heading" className="text-xl font-semibold tracking-tight">
              Task status summary
            </h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Card className="rounded-xl border border-border py-4 ring-0">
                <CardContent className="px-5">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Pending</p>
                  <p className="mt-1 text-2xl font-semibold">{data.tasks.pending}</p>
                </CardContent>
              </Card>
              <Card className="rounded-xl border border-border py-4 ring-0">
                <CardContent className="px-5">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">In Progress</p>
                  <p className="mt-1 text-2xl font-semibold">{data.tasks.inProgress}</p>
                </CardContent>
              </Card>
              <Card className="rounded-xl border border-border py-4 ring-0">
                <CardContent className="px-5">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">In Review</p>
                  <p className="mt-1 text-2xl font-semibold">{data.tasks.inReview}</p>
                </CardContent>
              </Card>
              <Card className="rounded-xl border border-border py-4 ring-0">
                <CardContent className="px-5">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Completed</p>
                  <p className="mt-1 text-2xl font-semibold">{data.tasks.completed}</p>
                </CardContent>
              </Card>
            </div>
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="rounded-xl border border-border py-5 ring-0">
              <CardHeader className="flex flex-row items-center justify-between px-6">
                <CardTitle>
                  <h2 className="text-lg font-semibold">Project progress</h2>
                </CardTitle>
                <Link to="/projects" className="text-sm underline underline-offset-4">
                  All projects
                </Link>
              </CardHeader>
              <CardContent className="px-6">
                {data.projectProgress.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No projects to show yet.</p>
                ) : (
                  <ul className="grid gap-4">
                    {data.projectProgress.map((project) => (
                      <li key={project._id} className="space-y-1.5 border-b border-border pb-3 last:border-0 last:pb-0">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <Link
                            to={`/projects/${project._id}`}
                            className="font-medium underline underline-offset-4"
                          >
                            {project.name}
                          </Link>
                          <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-secondary-foreground">
                            {projectStatusLabels[project.status] ?? project.status}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Team: {project.teamName} · Manager: {project.managerName}
                        </p>
                        <div className="flex items-center gap-3">
                          <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-[var(--brand-accent)]"
                              style={{ width: `${project.progress.percentage}%` }}
                            />
                          </div>
                          <span className="text-xs font-medium">
                            {project.progress.completedTasks}/{project.progress.totalTasks} ({project.progress.percentage}%)
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card className="rounded-xl border border-border py-5 ring-0">
              <CardHeader className="flex flex-row items-center justify-between px-6">
                <CardTitle>
                  <h2 className="text-lg font-semibold">Upcoming & recent tasks</h2>
                </CardTitle>
                <Link to="/tasks" className="text-sm underline underline-offset-4">
                  All tasks
                </Link>
              </CardHeader>
              <CardContent className="px-6">
                {data.recentTasks.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No tasks to show yet.</p>
                ) : (
                  <ul className="divide-y divide-border">
                    {data.recentTasks.map((task) => {
                      const dueIso = task.dueDate?.slice(0, 10) ?? '';
                      const isOverdue = task.status !== 'completed' && dueIso && dueIso < todayIso;
                      return (
                        <li key={task._id} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0 text-sm">
                          <div className="min-w-0">
                            <Link
                              to={`/tasks/${task._id}`}
                              className="font-medium underline underline-offset-4"
                            >
                              {task.title}
                            </Link>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {task.assignedEmployeeId?.fullName ?? 'Unassigned'}
                              {task.projectId?.name ? ` · ${task.projectId.name}` : ''}
                              {' · '}Due {dueIso}
                              {isOverdue && (
                                <span className="ml-1.5 font-semibold text-destructive">Overdue</span>
                              )}
                            </p>
                          </div>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                              task.status === 'completed'
                                ? 'bg-primary text-primary-foreground'
                                : 'bg-secondary text-secondary-foreground'
                            }`}
                          >
                            {taskStatusLabels[task.status] ?? task.status}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>

          <ActivityFeed onLiveActivity={silentRefresh} />
        </div>
      )}
    </main>
  );
}
