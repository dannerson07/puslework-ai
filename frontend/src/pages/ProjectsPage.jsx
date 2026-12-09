import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import useSocketRefresh from '@/hooks/useSocketRefresh';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { createProject, deleteProject, listProjects } from '@/services/projectService';
import { listTeams } from '@/services/teamService';
import { listAssignees } from '@/services/userService';

const statusLabels = {
  planning: 'Planning',
  active: 'Active',
  on_hold: 'On Hold',
  completed: 'Completed',
};

const projectSchema = z
  .object({
    name: z.string().trim().min(3, 'Project name must be at least 3 characters.'),
    description: z.string().trim().min(1, 'Enter a project description.'),
    startDate: z.string().min(1, 'Choose a start date.').pipe(z.iso.date({ error: 'Enter a valid start date.' })),
    endDate: z.string().min(1, 'Choose an end date.').pipe(z.iso.date({ error: 'Enter a valid end date.' })),
    managerId: z.string().min(1, 'Select a project manager.'),
    teamId: z.string().min(1, 'Select a team.'),
    status: z.enum(['planning', 'active', 'on_hold', 'completed'], {
      error: 'Choose a valid project status.',
    }),
  })
  .refine((data) => data.endDate >= data.startDate, {
    path: ['endDate'],
    message: 'End date cannot be earlier than start date.',
  });

function CreateProjectForm({ teams, managers, currentUser, onCreated }) {
  const [success, setSuccess] = useState('');
  const defaultManagerId =
    currentUser?.role === 'manager'
      ? currentUser._id
      : managers[0]?._id ?? '';

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(projectSchema),
    defaultValues: {
      name: '',
      description: '',
      startDate: '',
      endDate: '',
      managerId: defaultManagerId,
      teamId: '',
      status: 'planning',
    },
  });

  async function onSubmit(values) {
    setSuccess('');
    try {
      const created = await createProject(values);
      reset({
        name: '',
        description: '',
        startDate: '',
        endDate: '',
        managerId: defaultManagerId,
        teamId: '',
        status: 'planning',
      });
      setSuccess(`Project "${created.name}" was created.`);
      onCreated();
    } catch (requestError) {
      const data = requestError.response?.data;
      setError('root', {
        message:
          Object.values(data?.fields ?? {}).join(' ') ||
          data?.error ||
          'Couldn’t create the project.',
      });
    }
  }

  return (
    <Card className="mt-6 rounded-xl border border-border border-t-4 border-t-[var(--brand-accent)] py-6 ring-0">
      <CardHeader className="px-6">
        <CardTitle>
          <h2 className="text-xl font-semibold">Create project</h2>
        </CardTitle>
        <CardDescription>
          Define the schedule, assign a manager and team, and set the initial status.
        </CardDescription>
      </CardHeader>
      <CardContent className="px-6">
        {teams.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Create or join a team first before creating a project.
          </p>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid max-w-3xl gap-4">
            <div className="grid gap-2">
              <Label htmlFor="project-name">Project name</Label>
              <Input id="project-name" placeholder="e.g. Q4 Onboarding Revamp" {...register('name')} />
              {errors.name && <p role="alert" className="text-sm text-destructive">{errors.name.message}</p>}
            </div>

            <div className="grid gap-2">
              <Label htmlFor="project-description">Description</Label>
              <textarea
                id="project-description"
                rows={3}
                className="form-control resize-y"
                placeholder="Outline project scope and deliverables"
                {...register('description')}
              />
              {errors.description && (
                <p role="alert" className="text-sm text-destructive">{errors.description.message}</p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="project-start-date">Start date</Label>
                <Input id="project-start-date" type="date" {...register('startDate')} />
                {errors.startDate && (
                  <p role="alert" className="text-sm text-destructive">{errors.startDate.message}</p>
                )}
              </div>
              <div className="grid gap-2">
                <Label htmlFor="project-end-date">End date</Label>
                <Input id="project-end-date" type="date" {...register('endDate')} />
                {errors.endDate && (
                  <p role="alert" className="text-sm text-destructive">{errors.endDate.message}</p>
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="grid gap-2">
                <Label htmlFor="project-manager">Project manager</Label>
                <select id="project-manager" className="form-control" {...register('managerId')}>
                  <option value="">Select a manager</option>
                  {managers.map((m) => (
                    <option key={m._id} value={m._id}>
                      {m.fullName} ({m.role})
                    </option>
                  ))}
                </select>
                {errors.managerId && (
                  <p role="alert" className="text-sm text-destructive">{errors.managerId.message}</p>
                )}
              </div>

              <div className="grid gap-2">
                <Label htmlFor="project-team">Assigned team</Label>
                <select id="project-team" className="form-control" {...register('teamId')}>
                  <option value="">Select a team</option>
                  {teams.map((t) => (
                    <option key={t._id} value={t._id}>
                      {t.name}
                    </option>
                  ))}
                </select>
                {errors.teamId && (
                  <p role="alert" className="text-sm text-destructive">{errors.teamId.message}</p>
                )}
              </div>

              <div className="grid gap-2">
                <Label htmlFor="project-status">Status</Label>
                <select id="project-status" className="form-control" {...register('status')}>
                  {Object.entries(statusLabels).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
                {errors.status && (
                  <p role="alert" className="text-sm text-destructive">{errors.status.message}</p>
                )}
              </div>
            </div>

            {errors.root?.message && (
              <p role="alert" className="text-sm text-destructive">{errors.root.message}</p>
            )}
            {success && <p role="status" className="text-sm font-medium">{success}</p>}

            <Button type="submit" disabled={isSubmitting} className="w-fit">
              {isSubmitting ? 'Creating…' : 'Create project'}
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}

export default function ProjectsPage({ user }) {
  const canManage = ['admin', 'manager'].includes(user?.role);
  const [query, setQuery] = useState({ search: '', status: '', teamId: '', page: 1, limit: 8 });
  const [result, setResult] = useState(null);
  const [status, setStatus] = useState('loading');
  const [revision, setRevision] = useState(0);
  const [teams, setTeams] = useState([]);
  const [managers, setManagers] = useState([]);
  const [deleteError, setDeleteError] = useState('');
  const [deletingId, setDeletingId] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    listTeams(undefined, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setTeams(Array.isArray(data) ? data : data.teams || []);
      })
      .catch(() => {});

    if (canManage) {
      listAssignees(controller.signal)
        .then((data) => {
          if (!controller.signal.aborted) {
            const eligible = data.filter((u) => ['manager', 'admin'].includes(u.role));
            setManagers(eligible.length ? eligible : user ? [user] : []);
          }
        })
        .catch(() => {});
    }
    return () => controller.abort();
  }, [canManage, user]);

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    listProjects(query, controller.signal)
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
  }, [query, revision]);

  function refresh() {
    setRevision((v) => v + 1);
  }

  const silentRefresh = useCallback(() => {
    listProjects(query)
      .then((data) => {
        setResult(data);
        setStatus('ready');
      })
      .catch(() => {});
  }, [query]);

  useSocketRefresh(['project', 'task', 'team'], silentRefresh);

  async function handleDelete(project) {
    if (deletingId) return;
    if (!window.confirm(`Delete project "${project.name}"?`)) return;
    setDeletingId(project._id);
    setDeleteError('');
    try {
      await deleteProject(project._id);
      refresh();
    } catch (requestError) {
      setDeleteError(requestError.response?.data?.error || 'Couldn’t delete the project.');
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-16">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Projects</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {canManage
          ? 'Manage project timelines, team assignments, and track completion progress.'
          : 'View projects assigned to your teams and monitor overall task progress.'}
      </p>

      {canManage && (
        <CreateProjectForm
          teams={teams}
          managers={managers}
          currentUser={user}
          onCreated={refresh}
        />
      )}

      <section className="mt-8">
        <div className="mb-4 grid gap-3 sm:grid-cols-[2fr_1fr_1fr]">
          <div className="grid gap-2">
            <Label htmlFor="project-search">Search projects</Label>
            <Input
              id="project-search"
              type="search"
              placeholder="Project name or description"
              maxLength={100}
              value={query.search}
              onChange={(event) =>
                setQuery((curr) => ({ ...curr, page: 1, search: event.target.value }))
              }
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="project-status-filter">Status</Label>
            <select
              id="project-status-filter"
              className="form-control"
              value={query.status}
              onChange={(event) =>
                setQuery((curr) => ({ ...curr, page: 1, status: event.target.value }))
              }
            >
              <option value="">All statuses</option>
              {Object.entries(statusLabels).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="project-team-filter">Team</Label>
            <select
              id="project-team-filter"
              className="form-control"
              value={query.teamId}
              onChange={(event) =>
                setQuery((curr) => ({ ...curr, page: 1, teamId: event.target.value }))
              }
            >
              <option value="">All teams</option>
              {teams.map((t) => (
                <option key={t._id} value={t._id}>{t.name}</option>
              ))}
            </select>
          </div>
        </div>

        {deleteError && <p role="alert" className="mb-3 text-sm text-destructive">{deleteError}</p>}
        {status === 'loading' && <p role="status" className="text-sm text-muted-foreground">Loading projects…</p>}
        {status === 'error' && (
          <p role="alert" className="text-sm text-destructive">
            Couldn’t load projects. Check your connection and try again.
          </p>
        )}

        {status === 'ready' && (result.projects.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {query.search || query.status || query.teamId
              ? 'No projects match these filters.'
              : 'No projects have been created yet.'}
          </p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {result.projects.map((project) => {
              const pct = project.progress?.percentage ?? 0;
              const canEditThis =
                user?.role === 'admin' ||
                (user?.role === 'manager' &&
                  (project.managerId?._id === user._id || project.createdBy === user._id));

              return (
                <Card key={project._id} className="rounded-xl border border-border py-5 ring-0">
                  <CardContent className="grid gap-3 px-5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h2 className="text-lg font-semibold">
                          <Link
                            to={`/projects/${project._id}`}
                            className="underline decoration-ring underline-offset-4"
                          >
                            {project.name}
                          </Link>
                        </h2>
                        <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                          {project.description}
                        </p>
                      </div>
                      <span className="rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground">
                        {statusLabels[project.status] ?? project.status}
                      </span>
                    </div>

                    <div className="grid gap-1 text-xs text-muted-foreground sm:grid-cols-2">
                      <span>Manager: <strong className="text-foreground">{project.managerId?.fullName ?? 'Unassigned'}</strong></span>
                      <span>Team: <strong className="text-foreground">{project.teamId?.name ?? 'Unassigned'}</strong></span>
                      <span>Timeline: {project.startDate?.slice(0, 10)} → {project.endDate?.slice(0, 10)}</span>
                      <span>
                        Tasks: {project.progress?.completedTasks ?? 0}/{project.progress?.totalTasks ?? 0} completed
                      </span>
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-xs font-medium">
                        <span>Progress</span>
                        <span>{pct}%</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-[var(--brand-accent)] transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    <div className="mt-1 flex flex-wrap gap-2">
                      <Link to={`/projects/${project._id}`} className={buttonVariants({ variant: 'outline' })}>
                        View details
                      </Link>
                      {canEditThis && (
                        <Button
                          type="button"
                          variant="outline"
                          className="text-destructive"
                          disabled={deletingId === project._id}
                          onClick={() => handleDelete(project)}
                        >
                          {deletingId === project._id ? 'Deleting…' : 'Delete'}
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        ))}

        {status === 'ready' && result.total > 0 && (
          <nav aria-label="Projects pagination" className="mt-5 flex flex-wrap items-center gap-3">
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
              {result.total === 1 ? 'project' : 'projects'}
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
      </section>
    </main>
  );
}
