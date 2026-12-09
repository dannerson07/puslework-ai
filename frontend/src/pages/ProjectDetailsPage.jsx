import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import useSocketRefresh from '@/hooks/useSocketRefresh';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { deleteProject, getProject, updateProject } from '@/services/projectService';
import { listTeams } from '@/services/teamService';
import { listAssignees } from '@/services/userService';

const projectStatusLabels = {
  planning: 'Planning',
  active: 'Active',
  on_hold: 'On Hold',
  completed: 'Completed',
};

const taskStatusLabels = {
  pending: 'Pending',
  in_progress: 'In Progress',
  in_review: 'In Review',
  completed: 'Completed',
};

const editProjectSchema = z
  .object({
    name: z.string().trim().min(3, 'Project name must be at least 3 characters.'),
    description: z.string().trim().min(1, 'Enter a project description.'),
    startDate: z.string().min(1, 'Choose a start date.').pipe(z.iso.date({ error: 'Enter a valid start date.' })),
    endDate: z.string().min(1, 'Choose an end date.').pipe(z.iso.date({ error: 'Enter a valid end date.' })),
    managerId: z.string().min(1, 'Select a project manager.'),
    teamId: z.string().min(1, 'Select a team.'),
    status: z.enum(['planning', 'active', 'on_hold', 'completed']),
  })
  .refine((data) => data.endDate >= data.startDate, {
    path: ['endDate'],
    message: 'End date cannot be earlier than start date.',
  });

function EditProjectForm({ project, teams, managers, onUpdated }) {
  const [success, setSuccess] = useState('');
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(editProjectSchema),
    values: {
      name: project.name,
      description: project.description,
      startDate: project.startDate?.slice(0, 10) ?? '',
      endDate: project.endDate?.slice(0, 10) ?? '',
      managerId: project.managerId?._id ?? '',
      teamId: project.teamId?._id ?? '',
      status: project.status,
    },
  });

  async function onSubmit(values) {
    setSuccess('');
    try {
      const updated = await updateProject(project._id, values);
      setSuccess('Project updated.');
      onUpdated((curr) => ({ ...curr, ...updated }));
    } catch (requestError) {
      const data = requestError.response?.data;
      setError('root', {
        message:
          Object.values(data?.fields ?? {}).join(' ') ||
          data?.error ||
          'Couldn’t update the project.',
      });
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4">
      <div className="grid gap-2">
        <Label htmlFor="edit-project-name">Project name</Label>
        <Input id="edit-project-name" {...register('name')} />
        {errors.name && <p role="alert" className="text-sm text-destructive">{errors.name.message}</p>}
      </div>
      <div className="grid gap-2">
        <Label htmlFor="edit-project-description">Description</Label>
        <textarea id="edit-project-description" rows={3} className="form-control resize-y" {...register('description')} />
        {errors.description && <p role="alert" className="text-sm text-destructive">{errors.description.message}</p>}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="edit-project-start">Start date</Label>
          <Input id="edit-project-start" type="date" {...register('startDate')} />
          {errors.startDate && <p role="alert" className="text-sm text-destructive">{errors.startDate.message}</p>}
        </div>
        <div className="grid gap-2">
          <Label htmlFor="edit-project-end">End date</Label>
          <Input id="edit-project-end" type="date" {...register('endDate')} />
          {errors.endDate && <p role="alert" className="text-sm text-destructive">{errors.endDate.message}</p>}
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="grid gap-2">
          <Label htmlFor="edit-project-manager">Project manager</Label>
          <select id="edit-project-manager" className="form-control" {...register('managerId')}>
            <option value="">Select manager</option>
            {managers.map((m) => (
              <option key={m._id} value={m._id}>{m.fullName} ({m.role})</option>
            ))}
          </select>
          {errors.managerId && <p role="alert" className="text-sm text-destructive">{errors.managerId.message}</p>}
        </div>
        <div className="grid gap-2">
          <Label htmlFor="edit-project-team">Team</Label>
          <select id="edit-project-team" className="form-control" {...register('teamId')}>
            <option value="">Select team</option>
            {teams.map((t) => (
              <option key={t._id} value={t._id}>{t.name}</option>
            ))}
          </select>
          {errors.teamId && <p role="alert" className="text-sm text-destructive">{errors.teamId.message}</p>}
        </div>
        <div className="grid gap-2">
          <Label htmlFor="edit-project-status">Status</Label>
          <select id="edit-project-status" className="form-control" {...register('status')}>
            {Object.entries(projectStatusLabels).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </div>
      </div>
      {errors.root?.message && <p role="alert" className="text-sm text-destructive">{errors.root.message}</p>}
      {success && <p role="status" className="text-sm font-medium">{success}</p>}
      <Button type="submit" disabled={isSubmitting} className="w-fit">
        {isSubmitting ? 'Saving…' : 'Save changes'}
      </Button>
    </form>
  );
}

export default function ProjectDetailsPage({ user }) {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const [project, setProject] = useState(null);
  const [status, setStatus] = useState('loading');
  const [teams, setTeams] = useState([]);
  const [managers, setManagers] = useState([]);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    getProject(projectId, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setProject(data);
          setStatus('ready');
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus('error');
      });
    return () => controller.abort();
  }, [projectId]);

  const canManage = ['admin', 'manager'].includes(user?.role);

  useEffect(() => {
    if (!canManage) return;
    const controller = new AbortController();
    listTeams(undefined, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setTeams(Array.isArray(data) ? data : data.teams || []);
      })
      .catch(() => {});
    listAssignees(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          const eligible = data.filter((u) => ['manager', 'admin'].includes(u.role));
          setManagers(eligible.length ? eligible : user ? [user] : []);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [canManage, user]);

  const silentRefresh = useCallback(() => {
    getProject(projectId)
      .then((data) => {
        setProject(data);
        setStatus('ready');
      })
      .catch((error) => {
        if (error.response?.status === 404) {
          setProject(null);
          setStatus('error');
        }
      });
  }, [projectId]);

  useSocketRefresh(['project', 'task', 'team'], silentRefresh);

  async function handleDelete() {
    if (deleting || !window.confirm(`Delete project "${project.name}"?`)) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteProject(project._id);
      navigate('/projects', { replace: true });
    } catch (requestError) {
      setDeleteError(requestError.response?.data?.error || 'Couldn’t delete the project.');
      setDeleting(false);
    }
  }

  if (status === 'loading') {
    return (
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <p role="status">Loading project…</p>
      </main>
    );
  }

  if (status === 'error' || !project) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <h1 className="text-2xl font-semibold">Project not found</h1>
        <Link to="/projects" className={buttonVariants({ className: 'mt-4' })}>
          Back to Projects
        </Link>
      </main>
    );
  }

  const canEditThis =
    user?.role === 'admin' ||
    (user?.role === 'manager' &&
      (project.managerId?._id === user._id || project.createdBy === user._id));
  const pct = project.progress?.percentage ?? 0;

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-16">
      <Link to="/projects" className="text-sm underline underline-offset-4">
        Back to Projects
      </Link>

      <Card className="mt-5 rounded-xl border border-border border-t-4 border-t-[var(--brand-accent)] py-6 ring-0">
        <CardHeader className="px-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <CardTitle>
                <h1 className="text-3xl font-semibold tracking-tight">{project.name}</h1>
              </CardTitle>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
                {project.description}
              </p>
            </div>
            <span className="rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground">
              {projectStatusLabels[project.status] ?? project.status}
            </span>
          </div>
        </CardHeader>

        <CardContent className="grid gap-6 px-6">
          <dl className="grid gap-4 border-t border-border pt-4 sm:grid-cols-2">
            <div>
              <dt className="text-sm text-muted-foreground">Project manager</dt>
              <dd className="mt-1 font-medium">{project.managerId?.fullName ?? 'Unassigned'}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Assigned team</dt>
              <dd className="mt-1 font-medium">
                {project.teamId ? (
                  <Link to={`/teams/${project.teamId._id}`} className="underline underline-offset-4">
                    {project.teamId.name}
                  </Link>
                ) : (
                  'Unassigned'
                )}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Start date</dt>
              <dd className="mt-1 font-medium">{project.startDate?.slice(0, 10)}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">End date</dt>
              <dd className="mt-1 font-medium">{project.endDate?.slice(0, 10)}</dd>
            </div>
          </dl>

          <div className="space-y-2 border-t border-border pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="font-medium">Project progress</span>
              <span className="text-muted-foreground">
                {project.progress?.completedTasks ?? 0} of {project.progress?.totalTasks ?? 0} tasks completed ({pct}%)
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-[var(--brand-accent)] transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          <section className="border-t border-border pt-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">Project tasks ({project.tasks?.length ?? 0})</h2>
              {canEditThis && (
                <Link to="/tasks/new" className={buttonVariants({ variant: 'outline' })}>
                  Create task
                </Link>
              )}
            </div>
            {!project.tasks?.length ? (
              <p className="mt-2 text-sm text-muted-foreground">No tasks linked to this project yet.</p>
            ) : (
              <ul className="mt-3 divide-y divide-border rounded-xl border border-border bg-background">
                {project.tasks.map((task) => (
                  <li key={task._id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
                    <div className="min-w-0">
                      <Link to={`/tasks/${task._id}`} className="font-medium underline underline-offset-4">
                        {task.title}
                      </Link>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Assigned to {task.assignedEmployeeId?.fullName ?? 'Unassigned'} · Due {task.dueDate?.slice(0, 10)} · Priority: {task.priority}
                      </p>
                    </div>
                    <span className="rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground">
                      {taskStatusLabels[task.status] ?? task.status}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {canEditThis && (
            <section className="border-t border-border pt-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-semibold">Edit project</h2>
                <Button
                  type="button"
                  variant="outline"
                  className="text-destructive"
                  disabled={deleting}
                  onClick={handleDelete}
                >
                  {deleting ? 'Deleting…' : 'Delete project'}
                </Button>
              </div>
              {deleteError && <p role="alert" className="mb-3 text-sm text-destructive">{deleteError}</p>}
              <EditProjectForm
                project={project}
                teams={teams}
                managers={managers}
                onUpdated={setProject}
              />
            </section>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
