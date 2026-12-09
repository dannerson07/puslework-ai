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
import { createTeam, deleteTeam, listTeams } from '@/services/teamService';
import { listAssignees } from '@/services/userService';

const teamSchema = z
  .object({
    name: z.string().trim().min(1, 'Enter a team name.'),
    leaderId: z.string().min(1, 'Select a team leader.'),
    memberIds: z.array(z.string()).default([]),
  })
  .refine((data) => new Set(data.memberIds).size === data.memberIds.length, {
    path: ['memberIds'],
    message: 'An employee can appear only once in a team.',
  })
  .refine((data) => !data.memberIds.includes(data.leaderId), {
    path: ['memberIds'],
    message: 'The team leader is already part of the team.',
  });

function CreateTeamForm({ users, onCreated }) {
  const [success, setSuccess] = useState('');
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(teamSchema),
    defaultValues: { name: '', leaderId: '', memberIds: [] },
  });

  const selectedLeaderId = watch('leaderId');
  const selectedMembers = watch('memberIds') || [];
  const employees = users.filter((u) => u.role === 'employee' && u._id !== selectedLeaderId);

  function toggleMember(employeeId) {
    const exists = selectedMembers.includes(employeeId);
    const next = exists
      ? selectedMembers.filter((id) => id !== employeeId)
      : [...selectedMembers, employeeId];
    setValue('memberIds', next, { shouldValidate: true });
  }

  async function onSubmit(values) {
    setSuccess('');
    try {
      const team = await createTeam(values);
      reset({ name: '', leaderId: '', memberIds: [] });
      setSuccess(`Team "${team.name}" was created.`);
      onCreated();
    } catch (requestError) {
      const data = requestError.response?.data;
      setError('root', {
        message:
          Object.values(data?.fields ?? {}).join(' ') ||
          data?.error ||
          'Couldn’t create the team. Please try again.',
      });
    }
  }

  return (
    <Card className="mt-6 rounded-xl border border-border border-t-4 border-t-[var(--brand-accent)] py-6 ring-0">
      <CardHeader className="px-6">
        <CardTitle>
          <h2 className="text-xl font-semibold">Create team</h2>
        </CardTitle>
        <CardDescription>
          Assign an active team leader and add employees to form a new team.
        </CardDescription>
      </CardHeader>
      <CardContent className="px-6">
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid max-w-2xl gap-4">
          <div className="grid gap-2">
            <Label htmlFor="team-name">Team name</Label>
            <Input
              id="team-name"
              placeholder="e.g. Platform Engineering"
              aria-invalid={Boolean(errors.name)}
              {...register('name')}
            />
            {errors.name && (
              <p role="alert" className="text-sm text-destructive">{errors.name.message}</p>
            )}
          </div>

          <div className="grid gap-2">
            <Label htmlFor="team-leader">Team leader</Label>
            <select
              id="team-leader"
              className="form-control"
              aria-invalid={Boolean(errors.leaderId)}
              {...register('leaderId', {
                onChange: (event) => {
                  const nextLeader = event.target.value;
                  if (selectedMembers.includes(nextLeader)) {
                    setValue(
                      'memberIds',
                      selectedMembers.filter((id) => id !== nextLeader),
                      { shouldValidate: true }
                    );
                  }
                },
              })}
            >
              <option value="">Select a team leader</option>
              {users.map((u) => (
                <option key={u._id} value={u._id}>
                  {u.fullName} ({u.role})
                </option>
              ))}
            </select>
            {errors.leaderId && (
              <p role="alert" className="text-sm text-destructive">{errors.leaderId.message}</p>
            )}
          </div>

          <div className="grid gap-2">
            <Label>Team employees ({selectedMembers.length} selected)</Label>
            {employees.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No active employees available to add right now.
              </p>
            ) : (
              <div className="grid max-h-48 gap-2 overflow-y-auto rounded-lg border border-border bg-background p-3 sm:grid-cols-2">
                {employees.map((employee) => (
                  <label key={employee._id} className="flex cursor-pointer items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={selectedMembers.includes(employee._id)}
                      onChange={() => toggleMember(employee._id)}
                      className="size-4 accent-primary"
                    />
                    <span className="truncate">{employee.fullName}</span>
                  </label>
                ))}
              </div>
            )}
            {errors.memberIds && (
              <p role="alert" className="text-sm text-destructive">{errors.memberIds.message}</p>
            )}
          </div>

          {errors.root?.message && (
            <p role="alert" className="text-sm text-destructive">{errors.root.message}</p>
          )}
          {success && <p role="status" className="text-sm font-medium">{success}</p>}

          <Button type="submit" disabled={isSubmitting} className="w-fit">
            {isSubmitting ? 'Creating…' : 'Create team'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export default function TeamsPage({ role }) {
  const isAdmin = role === 'admin';
  const [query, setQuery] = useState({ search: '', page: 1, limit: 8 });
  const [result, setResult] = useState(null);
  const [status, setStatus] = useState('loading');
  const [revision, setRevision] = useState(0);
  const [users, setUsers] = useState([]);
  const [deleteError, setDeleteError] = useState('');
  const [deletingId, setDeletingId] = useState(null);

  useEffect(() => {
    if (!isAdmin) return;
    const controller = new AbortController();
    listAssignees(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setUsers(data);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [isAdmin]);

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    listTeams(query, controller.signal)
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
    listTeams(query)
      .then((data) => {
        setResult(data);
        setStatus('ready');
      })
      .catch(() => {});
    if (isAdmin) {
      listAssignees()
        .then((data) => setUsers(data))
        .catch(() => {});
    }
  }, [query, isAdmin]);

  useSocketRefresh(['team', 'admin'], silentRefresh);

  async function handleDelete(team) {
    if (deletingId) return;
    if (!window.confirm(`Delete team "${team.name}"? This cannot be undone.`)) return;
    setDeletingId(team._id);
    setDeleteError('');
    try {
      await deleteTeam(team._id);
      refresh();
    } catch (requestError) {
      setDeleteError(requestError.response?.data?.error || 'Couldn’t delete the team.');
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-16">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Teams</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {isAdmin
          ? 'Create teams, assign team leaders, and manage employee memberships.'
          : 'View the teams you lead or belong to and inspect team members.'}
      </p>

      {isAdmin && <CreateTeamForm users={users} onCreated={refresh} />}

      <section className="mt-8">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div className="w-full max-w-sm space-y-2">
            <Label htmlFor="team-search">Search teams</Label>
            <Input
              id="team-search"
              type="search"
              placeholder="Team name"
              maxLength={100}
              value={query.search}
              onChange={(event) =>
                setQuery((curr) => ({ ...curr, page: 1, search: event.target.value }))
              }
            />
          </div>
          <Button type="button" variant="outline" onClick={refresh} disabled={status === 'loading'}>
            Refresh teams
          </Button>
        </div>

        {deleteError && <p role="alert" className="mb-3 text-sm text-destructive">{deleteError}</p>}
        {status === 'loading' && <p role="status" className="text-sm text-muted-foreground">Loading teams…</p>}
        {status === 'error' && (
          <p role="alert" className="text-sm text-destructive">
            Couldn’t load teams. Check your connection and try again.
          </p>
        )}

        {status === 'ready' && (result.teams.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {query.search ? 'No teams match your search.' : 'No teams found yet.'}
          </p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {result.teams.map((team) => (
              <Card key={team._id} className="rounded-xl border border-border py-5 ring-0">
                <CardContent className="grid gap-3 px-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-semibold">
                        <Link to={`/teams/${team._id}`} className="underline decoration-ring underline-offset-4">
                          {team.name}
                        </Link>
                      </h2>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Leader: <span className="font-medium text-foreground">{team.leaderId?.fullName ?? 'Unassigned'}</span>
                      </p>
                    </div>
                    <span className="rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground">
                      {team.memberIds?.length ?? 0} {team.memberIds?.length === 1 ? 'member' : 'members'}
                    </span>
                  </div>

                  {team.memberIds?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {team.memberIds.map((member) => (
                        <span
                          key={member._id}
                          className="rounded-md bg-muted px-2.5 py-1 text-xs text-foreground"
                        >
                          {member.fullName}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="mt-1 flex flex-wrap gap-2">
                    <Link to={`/teams/${team._id}`} className={buttonVariants({ variant: 'outline' })}>
                      View details
                    </Link>
                    {isAdmin && (
                      <Button
                        type="button"
                        variant="outline"
                        className="text-destructive"
                        disabled={deletingId === team._id}
                        onClick={() => handleDelete(team)}
                      >
                        {deletingId === team._id ? 'Deleting…' : 'Delete'}
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ))}

        {status === 'ready' && result.total > 0 && (
          <nav aria-label="Teams pagination" className="mt-5 flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={result.page <= 1}
              onClick={() => setQuery((curr) => ({ ...curr, page: result.page - 1 }))}
            >
              Previous
            </Button>
            <span role="status" className="text-sm">
              Page {result.page} of {result.totalPages} · {result.total} {result.total === 1 ? 'team' : 'teams'}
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
