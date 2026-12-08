import useUsers from '@/hooks/useUsers';
import { useState } from 'react';
import { createUser, deleteUser, promoteEmployee, updateUser } from '@/services/userService';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

function EmployeePromotion({ user, onSaved }) {
  const [role, setRole] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function promote(event) {
    event.preventDefault();
    if (!role || saving) return;
    setSaving(true);
    setError('');
    try {
      onSaved(await promoteEmployee(user._id, role));
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Couldn’t save the role. Please try again.');
      setSaving(false);
    }
  }

  return (
    <form onSubmit={promote} className="flex flex-wrap items-center gap-2">
      <select aria-label={`New role for ${user.fullName}`} value={role}
        onChange={(event) => setRole(event.target.value)} disabled={saving}
        className="rounded-md border border-input bg-background px-2 py-2 text-sm">
        <option value="">Choose role</option>
        <option value="manager">Manager</option>
        <option value="admin">Admin</option>
      </select>
      <Button type="submit" variant="outline" disabled={!role || saving}>
        {saving ? 'Promoting…' : 'Promote'}
      </Button>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </form>
  );
}

function EditUserForm({ user, onSaved, onCancel }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function save(event) {
    event.preventDefault();
    if (saving) return;
    const fields = new FormData(event.currentTarget);
    setSaving(true);
    setError('');
    try {
      const saved = await updateUser(user._id, {
        fullName: fields.get('fullName').trim(),
        email: fields.get('email').trim(),
      });
      onSaved(saved);
    } catch (requestError) {
      const data = requestError.response?.data;
      setError(Object.values(data?.fields ?? {}).join(' ') || data?.error ||
        'Couldn’t update the user. Please try again.');
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="grid w-full gap-3">
      <Label htmlFor="edit-full-name">Full name</Label>
      <Input id="edit-full-name" name="fullName" defaultValue={user.fullName} required />
      <Label htmlFor="edit-email">Email</Label>
      <Input id="edit-email" name="email" type="email" defaultValue={user.email} required />
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</Button>
        <Button type="button" variant="outline" disabled={saving} onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}

export default function UsersPage() {
  const { users, status, addUser, replaceUser, removeUser } = useUsers();
  const [deletingId, setDeletingId] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function handleCreate(event) {
    event.preventDefault();
    if (isSaving) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    setIsSaving(true);
    setError('');
    setSuccess('');
    try {
      const user = await createUser({
        fullName: fields.get('fullName').trim(),
        email: fields.get('email').trim(),
        password: fields.get('password'),
      });
      addUser(user);
      form.reset();
      setSuccess(`${user.fullName} was added.`);
    } catch (requestError) {
      const data = requestError.response?.data;
      setError(Object.values(data?.fields ?? {}).join(' ') || data?.error ||
        'Couldn’t create the user. Check your connection and try again.');
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete(user) {
    if (deletingId !== null) return;
    if (!window.confirm(`Delete ${user.fullName} (${user.email})? This cannot be undone.`)) return;
    setDeletingId(user._id);
    setDeleteError('');
    try {
      await deleteUser(user._id);
      removeUser(user._id);
    } catch (error) {
      setDeleteError(error.response?.data?.error || 'Couldn’t delete the user. Please try again.');
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-16">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Users</h1>
      {status === 'ready' && (
        <form onSubmit={handleCreate} className="mt-6 grid max-w-xl gap-4 rounded-xl border border-border bg-card p-5">
          <h2 className="text-xl font-semibold">Create user</h2>
          <div className="grid gap-2">
            <Label htmlFor="user-full-name">Full name</Label>
            <Input id="user-full-name" name="fullName" autoComplete="name" required />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="user-email">Email</Label>
            <Input id="user-email" name="email" type="email" autoComplete="email" required />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="user-password">Password</Label>
            <Input id="user-password" name="password" type="password" autoComplete="new-password" minLength={8} required />
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          {success && <p role="status" className="text-sm">{success}</p>}
          <Button type="submit" disabled={isSaving} className="w-fit">
            {isSaving ? 'Creating…' : 'Create user'}
          </Button>
        </form>
      )}
      <div className="mt-6">
        {deleteError && <p role="alert" className="mb-3 text-sm text-destructive">{deleteError}</p>}
        {status === 'loading' && <p role="status">Loading users…</p>}
        {status === 'error' && (
          <p role="alert" className="text-sm text-destructive">
            Couldn’t load users. Check the backend connection and refresh the page.
          </p>
        )}
        {status === 'ready' && (users.length === 0 ? (
          <p className="text-sm text-muted-foreground">No users have been added yet.</p>
        ) : (
          <ul className="divide-y divide-border rounded-xl border border-border bg-card">
            {users.map((user) => (
              <li key={user._id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
                {editingId === user._id ? (
                  <EditUserForm user={user} onCancel={() => setEditingId(null)} onSaved={(saved) => {
                    replaceUser(saved);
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
                {user.role === 'employee' && (
                  <EmployeePromotion user={user} onSaved={replaceUser} />
                )}
                <div className="flex flex-wrap gap-2">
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
      </div>
    </main>
  );
}
