import EditUserForm from '@/components/EditUserForm';
import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import useSocketRefresh from '@/hooks/useSocketRefresh';
import { createUser, deleteUser, listUserPage, promoteEmployee, setUserActivation } from '@/services/userService';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const createUserSchema = z.object({
  fullName: z.string().trim().min(1, 'Full name is required.'),
  email: z.string().trim().email('Enter a valid email address.'),
  password: z
    .string()
    .min(8, 'Use at least 8 characters for the password.')
    .refine((value) => new TextEncoder().encode(value).length <= 72, 'Password must be 72 bytes or fewer.'),
  role: z.enum(['employee', 'manager', 'admin']),
});

function UserActivation({ user, onSaved, disabled }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const active = user.isActive !== false;
  const action = active ? 'Deactivate' : 'Activate';

  async function changeStatus() {
    if (saving || disabled) return;
    setSaving(true);
    setError('');
    try {
      onSaved(await setUserActivation(user._id, !active));
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Couldn’t update account status. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span role="status" className="text-sm text-muted-foreground">{active ? 'Active' : 'Inactive'}</span>
      <Button type="button" variant="outline" disabled={saving || disabled}
        aria-label={`${action} ${user.fullName}`} onClick={changeStatus}>
        {saving ? 'Saving…' : action}
      </Button>
      {error && <p role="alert" className="w-full text-sm text-destructive">{error}</p>}
    </div>
  );
}

function RoleSelector({ user, onSaved, disabled }) {
  const [role, setRole] = useState(user.role);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function updateRole(event) {
    event.preventDefault();
    if (!role || role === user.role || saving || disabled) return;
    setSaving(true);
    setError('');
    try {
      onSaved(await promoteEmployee(user._id, role));
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Couldn’t save the role. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={updateRole} className="flex flex-wrap items-center gap-2">
      <select aria-label={`Role for ${user.fullName}`} value={role}
        onChange={(event) => setRole(event.target.value)} disabled={saving || disabled}
        className="rounded-md border border-input bg-background px-2 py-2 text-sm">
        <option value="employee">Employee</option>
        <option value="manager">Manager</option>
        <option value="admin">Admin</option>
      </select>
      <Button type="submit" variant="outline" disabled={role === user.role || saving || disabled}>
        {saving ? 'Saving…' : 'Set role'}
      </Button>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </form>
  );
}

const initialQuery = { search: '', role: '', status: '', page: 1, limit: 10 };

export default function UsersPage() {
  const [query, setQuery] = useState(initialQuery);
  const [result, setResult] = useState(null);
  const [status, setStatus] = useState('loading');
  const [revision, setRevision] = useState(0);
  const [deletingId, setDeletingId] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [success, setSuccess] = useState('');

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(createUserSchema),
    defaultValues: { fullName: '', email: '', password: '', role: 'employee' },
  });

  function refreshDirectory() {
    setRevision((value) => value + 1);
  }

  function changeQuery(changes) {
    setEditingId(null);
    setDeleteError('');
    setQuery((current) => ({ ...current, page: 1, ...changes }));
  }

  useEffect(() => {
    const controller = new AbortController();
    if (!result) setStatus('loading');

    async function loadPage() {
      try {
        const data = await listUserPage(query, controller.signal);
        if (controller.signal.aborted) return;
        const lastPage = Math.max(1, data.totalPages);
        if (query.page > lastPage) {
          setQuery((current) => ({ ...current, page: lastPage }));
          return;
        }
        setResult(data);
        setStatus('ready');
      } catch {
        if (!controller.signal.aborted) setStatus('error');
      }
    }

    loadPage();
    return () => controller.abort();
  }, [query, revision]);

  const silentRefresh = useCallback(() => {
    listUserPage(query)
      .then((data) => {
        setResult(data);
        setStatus('ready');
      })
      .catch(() => {});
  }, [query]);

  useSocketRefresh(['admin'], silentRefresh);

  async function handleCreate(values) {
    setSuccess('');
    try {
      const user = await createUser(values);
      refreshDirectory();
      reset({ fullName: '', email: '', password: '', role: 'employee' });
      setSuccess(`${user.fullName} was added.`);
    } catch (requestError) {
      const data = requestError.response?.data;
      setError('root', {
        message:
          Object.values(data?.fields ?? {}).join(' ') ||
          data?.error ||
          'Couldn’t create the user. Check your connection and try again.',
      });
    }
  }

  async function handleDelete(user) {
    if (deletingId !== null) return;
    if (!window.confirm(`Delete ${user.fullName} (${user.email})? This cannot be undone.`)) return;
    setDeletingId(user._id);
    setDeleteError('');
    try {
      await deleteUser(user._id);
      refreshDirectory();
    } catch (error) {
      setDeleteError(error.response?.data?.error || 'Couldn’t delete the user. Please try again.');
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-16">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Users</h1>
      <form
        onSubmit={handleSubmit(handleCreate)}
        noValidate
        className="mt-6 grid max-w-xl gap-4 rounded-xl border border-border bg-card p-5"
      >
        <h2 className="text-xl font-semibold">Create user</h2>
        <div className="grid gap-2">
          <Label htmlFor="user-full-name">Full name</Label>
          <Input id="user-full-name" autoComplete="name" {...register('fullName')} aria-invalid={Boolean(errors.fullName)} />
          {errors.fullName && <p role="alert" className="text-sm text-destructive">{errors.fullName.message}</p>}
        </div>
        <div className="grid gap-2">
          <Label htmlFor="user-email">Email</Label>
          <Input id="user-email" type="email" autoComplete="email" {...register('email')} aria-invalid={Boolean(errors.email)} />
          {errors.email && <p role="alert" className="text-sm text-destructive">{errors.email.message}</p>}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="user-password">Password</Label>
            <Input
              id="user-password"
              type="password"
              autoComplete="new-password"
              {...register('password')}
              aria-invalid={Boolean(errors.password)}
            />
            {errors.password && <p role="alert" className="text-sm text-destructive">{errors.password.message}</p>}
          </div>
          <div className="grid gap-2">
            <Label htmlFor="user-role">Role</Label>
            <select id="user-role" className="form-control" {...register('role')}>
              <option value="employee">Employee</option>
              <option value="manager">Manager</option>
              <option value="admin">Admin</option>
            </select>
          </div>
        </div>
        {errors.root?.message && <p role="alert" className="text-sm text-destructive">{errors.root.message}</p>}
        {success && <p role="status" className="text-sm font-medium">{success}</p>}
        <Button type="submit" disabled={isSubmitting} className="w-fit">
          {isSubmitting ? 'Creating…' : 'Create user'}
        </Button>
      </form>

      <div className="mt-6">
        <div className="mb-4 grid gap-3 sm:grid-cols-[2fr_1fr_1fr]">
          <div className="grid gap-2">
            <Label htmlFor="directory-search">Search users</Label>
            <Input id="directory-search" type="search" placeholder="Name or email" maxLength={100}
              value={query.search} onChange={(event) => changeQuery({ search: event.target.value })} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="directory-role">Role</Label>
            <select id="directory-role" className="form-control" value={query.role}
              onChange={(event) => changeQuery({ role: event.target.value })}>
              <option value="">All roles</option>
              <option value="admin">Admin</option>
              <option value="manager">Manager</option>
              <option value="employee">Employee</option>
            </select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="directory-status">Account status</Label>
            <select id="directory-status" className="form-control" value={query.status}
              onChange={(event) => changeQuery({ status: event.target.value })}>
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </div>
        {deleteError && <p role="alert" className="mb-3 text-sm text-destructive">{deleteError}</p>}
        {status === 'loading' && <p role="status">Loading users…</p>}
        {status === 'error' && (
          <p role="alert" className="text-sm text-destructive">
            Couldn’t load users. Check the backend connection and refresh the page.
          </p>
        )}
        {status === 'ready' && (result.users.length === 0 ? (
          <p className="text-sm text-muted-foreground">{query.search || query.role || query.status ? 'No users match these filters.' : 'No other users have been added yet.'}</p>
        ) : (
          <ul className="divide-y divide-border rounded-xl border border-border bg-card">
            {result.users.map((user) => (
              <li key={user._id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
                {editingId === user._id ? (
                  <EditUserForm user={user} onCancel={() => setEditingId(null)} onSaved={() => {
                    refreshDirectory();
                    setEditingId(null);
                  }} />
                ) : (
                  <>
                    <div className="min-w-0">
                      <p className="wrap-break-word font-medium">{user.fullName}</p>
                      <p className="mt-1 wrap-break-word text-sm text-muted-foreground">{user.email}</p>
                    </div>
                    <span className="rounded-full bg-secondary px-3 py-1 text-xs font-medium capitalize text-secondary-foreground">
                      {user.role}
                    </span>
                    <RoleSelector
                      key={`${user._id}-${user.role}`}
                      user={user}
                      onSaved={refreshDirectory}
                      disabled={editingId !== null || deletingId !== null}
                    />
                    <div className="flex flex-wrap gap-2">
                      <UserActivation user={user} onSaved={refreshDirectory}
                        disabled={editingId !== null || deletingId !== null} />
                      <Button type="button" variant="outline" disabled={editingId !== null || deletingId !== null}
                        aria-label={`Edit ${user.fullName}`} onClick={() => setEditingId(user._id)}>
                        Edit
                      </Button>
                      <Button type="button" variant="outline" className="text-destructive"
                        disabled={editingId !== null || deletingId !== null}
                        aria-label={`Delete ${user.fullName}`} onClick={() => handleDelete(user)}>
                        {deletingId === user._id ? 'Deleting…' : 'Delete'}
                      </Button>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        ))}
        {status === 'ready' && result.total > 0 && (
          <nav aria-label="Directory pages" className="mt-4 flex flex-wrap items-center gap-3">
            <Button type="button" variant="outline" disabled={result.page <= 1}
              onClick={() => changeQuery({ page: result.page - 1 })}>Previous</Button>
            <span role="status" className="text-sm">
              Page {result.page} of {result.totalPages} · {result.total} {result.total === 1 ? 'user' : 'users'}
            </span>
            <Button type="button" variant="outline" disabled={result.page >= result.totalPages}
              onClick={() => changeQuery({ page: result.page + 1 })}>Next</Button>
          </nav>
        )}
      </div>
    </main>
  );
}
