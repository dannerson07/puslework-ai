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
import {
  addTeamMember,
  deleteTeam,
  getTeam,
  removeTeamMember,
  updateTeam,
} from '@/services/teamService';
import { listAssignees } from '@/services/userService';
import TeamDocuments from '@/components/TeamDocumentation';

const editTeamSchema = z.object({
  name: z.string().trim().min(1, 'Enter a team name.'),
  leaderId: z.string().min(1, 'Select a team leader.'),
});

const addMemberSchema = z.object({
  employeeId: z.string().min(1, 'Select an employee to add.'),
});

function EditTeamForm({ team, users, onUpdated }) {
  const [success, setSuccess] = useState('');
  const memberIdsSet = new Set((team.memberIds || []).map((m) => m._id));
  const leaderOptions = users.filter((u) => !memberIdsSet.has(u._id));

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(editTeamSchema),
    values: {
      name: team.name,
      leaderId: team.leaderId?._id ?? '',
    },
  });

  async function onSubmit(values) {
    setSuccess('');
    try {
      const updated = await updateTeam(team._id, values);
      setSuccess('Team details saved.');
      onUpdated(updated);
    } catch (requestError) {
      const data = requestError.response?.data;
      setError('root', {
        message:
          Object.values(data?.fields ?? {}).join(' ') ||
          data?.error ||
          'Couldn’t update team details.',
      });
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4">
      <div className="grid gap-2">
        <Label htmlFor="edit-team-name">Team name</Label>
        <Input id="edit-team-name" {...register('name')} aria-invalid={Boolean(errors.name)} />
        {errors.name && <p role="alert" className="text-sm text-destructive">{errors.name.message}</p>}
      </div>
      <div className="grid gap-2">
        <Label htmlFor="edit-team-leader">Team leader</Label>
        <select
          id="edit-team-leader"
          className="form-control"
          {...register('leaderId')}
          aria-invalid={Boolean(errors.leaderId)}
        >
          <option value="">Select a leader</option>
          {leaderOptions.map((u) => (
            <option key={u._id} value={u._id}>
              {u.fullName} ({u.role})
            </option>
          ))}
        </select>
        {errors.leaderId && (
          <p role="alert" className="text-sm text-destructive">{errors.leaderId.message}</p>
        )}
      </div>
      {errors.root?.message && <p role="alert" className="text-sm text-destructive">{errors.root.message}</p>}
      {success && <p role="status" className="text-sm font-medium">{success}</p>}
      <Button type="submit" disabled={isSubmitting} className="w-fit">
        {isSubmitting ? 'Saving…' : 'Save team details'}
      </Button>
    </form>
  );
}

function AddMemberForm({ team, users, onUpdated }) {
  const [success, setSuccess] = useState('');
  const existingIds = new Set([
    team.leaderId?._id,
    ...(team.memberIds || []).map((m) => m._id),
  ]);
  const availableEmployees = users.filter(
    (u) => u.role === 'employee' && !existingIds.has(u._id)
  );

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(addMemberSchema),
    defaultValues: { employeeId: '' },
  });

  async function onSubmit(values) {
    setSuccess('');
    try {
      const updated = await addTeamMember(team._id, values.employeeId);
      reset({ employeeId: '' });
      setSuccess('Employee added to the team.');
      onUpdated(updated);
    } catch (requestError) {
      const data = requestError.response?.data;
      setError('root', {
        message:
          Object.values(data?.fields ?? {}).join(' ') ||
          data?.error ||
          'Couldn’t add employee to the team.',
      });
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-wrap items-end gap-3">
      <div className="min-w-[220px] flex-1 space-y-2">
        <Label htmlFor="add-member-select">Add employee</Label>
        <select
          id="add-member-select"
          className="form-control"
          {...register('employeeId')}
          disabled={availableEmployees.length === 0}
        >
          <option value="">
            {availableEmployees.length === 0
              ? 'All active employees are already in this team'
              : 'Select an employee'}
          </option>
          {availableEmployees.map((emp) => (
            <option key={emp._id} value={emp._id}>
              {emp.fullName} ({emp.email})
            </option>
          ))}
        </select>
        {errors.employeeId && (
          <p role="alert" className="text-sm text-destructive">{errors.employeeId.message}</p>
        )}
      </div>
      <Button type="submit" disabled={isSubmitting || availableEmployees.length === 0}>
        {isSubmitting ? 'Adding…' : 'Add member'}
      </Button>
      {errors.root?.message && (
        <p role="alert" className="w-full text-sm text-destructive">{errors.root.message}</p>
      )}
      {success && <p role="status" className="w-full text-sm font-medium">{success}</p>}
    </form>
  );
}

export default function TeamDetailsPage({ role }) {
  const { teamId } = useParams();
  const navigate = useNavigate();
  const isAdmin = role === 'admin';
  const [team, setTeam] = useState(null);
  const [status, setStatus] = useState('loading');
  const [users, setUsers] = useState([]);
  const [actionError, setActionError] = useState('');
  const [removingId, setRemovingId] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    getTeam(teamId, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setTeam(data);
          setStatus('ready');
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus('error');
      });
    return () => controller.abort();
  }, [teamId]);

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

  const silentRefresh = useCallback(() => {
    getTeam(teamId)
      .then((data) => {
        setTeam(data);
        setStatus('ready');
      })
      .catch((error) => {
        if (error.response?.status === 404) {
          setTeam(null);
          setStatus('error');
        }
      });
    if (isAdmin) {
      listAssignees()
        .then((data) => setUsers(data))
        .catch(() => {});
    }
  }, [teamId, isAdmin]);

  useSocketRefresh(['team', 'admin'], silentRefresh);

  async function handleRemoveMember(member) {
    if (removingId) return;
    setRemovingId(member._id);
    setActionError('');
    try {
      const updated = await removeTeamMember(team._id, member._id);
      setTeam(updated);
    } catch (requestError) {
      setActionError(requestError.response?.data?.error || 'Couldn’t remove member.');
    } finally {
      setRemovingId(null);
    }
  }

  async function handleDeleteTeam() {
    if (deleting || !window.confirm(`Delete team "${team.name}"?`)) return;
    setDeleting(true);
    setActionError('');
    try {
      await deleteTeam(team._id);
      navigate('/teams', { replace: true });
    } catch (requestError) {
      setActionError(requestError.response?.data?.error || 'Couldn’t delete the team.');
      setDeleting(false);
    }
  }

  if (status === 'loading') {
    return (
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <p role="status">Loading team details…</p>
      </main>
    );
  }

  if (status === 'error' || !team) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <h1 className="text-2xl font-semibold">Team not found</h1>
        <Link to="/teams" className={buttonVariants({ className: 'mt-4' })}>
          Back to Teams
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-16">
      <Link to="/teams" className="text-sm underline underline-offset-4">
        Back to Teams
      </Link>

      <Card className="mt-5 rounded-xl border border-border border-t-4 border-t-[var(--brand-accent)] py-6 ring-0">
        <CardHeader className="px-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <CardTitle>
                <h1 className="text-3xl font-semibold tracking-tight">{team.name}</h1>
              </CardTitle>
              <p className="mt-2 text-sm text-muted-foreground">
                Team Leader:{' '}
                <span className="font-medium text-foreground">
                  {team.leaderId?.fullName ?? 'Unassigned'}
                </span>
                {team.leaderId?.email ? ` (${team.leaderId.email})` : ''}
              </p>
            </div>
            {isAdmin && (
              <Button
                type="button"
                variant="outline"
                className="text-destructive"
                disabled={deleting}
                onClick={handleDeleteTeam}
              >
                {deleting ? 'Deleting…' : 'Delete team'}
              </Button>
            )}
          </div>
        </CardHeader>

        <CardContent className="grid gap-6 px-6">
          {actionError && <p role="alert" className="text-sm text-destructive">{actionError}</p>}

          <section>
            <h2 className="text-lg font-semibold">
              Team members ({team.memberIds?.length ?? 0})
            </h2>
            {team.memberIds?.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">No employees added to this team yet.</p>
            ) : (
              <ul className="mt-3 divide-y divide-border rounded-xl border border-border bg-background">
                {team.memberIds.map((member) => (
                  <li key={member._id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                    <div>
                      <p className="font-medium">{member.fullName}</p>
                      <p className="text-xs text-muted-foreground">
                        {member.email} · {member.role}
                      </p>
                    </div>
                    {isAdmin && (
                      <Button
                        type="button"
                        variant="outline"
                        className="text-destructive"
                        disabled={removingId === member._id}
                        onClick={() => handleRemoveMember(member)}
                      >
                        {removingId === member._id ? 'Removing…' : 'Remove'}
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <TeamDocuments teamId={team._id} />

          {isAdmin && (
            <>
              <section className="border-t border-border pt-5">
                <AddMemberForm team={team} users={users} onUpdated={setTeam} />
              </section>

              <section className="border-t border-border pt-5">
                <h2 className="mb-3 text-lg font-semibold">Edit team settings</h2>
                <EditTeamForm team={team} users={users} onUpdated={setTeam} />
              </section>
            </>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
