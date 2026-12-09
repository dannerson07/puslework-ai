import { useState } from 'react';
import api from '@/lib/api';
import EditUserForm from '@/components/EditUserForm';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';

const imagePath = '/users/me/profile-image';

export default function ProfilePage({ user, onProfileChange }) {
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const imageUrl = user.profileImage?.secure_url;

  async function save(event) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const body = new FormData(form);
    if (body.get('profileImage').size > 2 * 1024 * 1024) {
      setMessage('Choose an image of 2 MB or smaller.');
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      const { data } = await api.post(imagePath, body);
      onProfileChange({ profileImage: data.profileImage });
      form.reset();
      setMessage(data.warning || 'Profile picture saved.');
    } catch (error) {
      setMessage(error.response?.data?.error || 'Couldn’t confirm the upload. Refresh to check your picture.');
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (busy || !window.confirm('Remove your profile picture?')) return;
    setBusy(true);
    setMessage('');
    try {
      await api.delete(imagePath);
      onProfileChange({ profileImage: null });
      setMessage('Profile picture removed.');
    } catch (error) {
      setMessage(error.response?.data?.error || 'Couldn’t confirm removal. Refresh to check your picture.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-xl px-4 py-10 sm:py-16">
      <h1 className="text-3xl font-semibold">My profile</h1>
      <section className="mt-6 grid gap-5 rounded-xl border border-border bg-card p-6">
        <div className="flex items-center gap-4">
          {imageUrl && <img src={imageUrl} alt="Your profile picture" className="size-20 rounded-full object-cover" />}
          <div><h2 className="font-semibold">{user.fullName}</h2><p className="text-sm text-muted-foreground">{user.email}</p></div>
        </div>
        {editing ? (
          <EditUserForm user={user} onCancel={() => setEditing(false)} onSaved={(saved) => {
            onProfileChange({ fullName: saved.fullName, email: saved.email });
            setEditing(false);
          }} />
        ) : (
          <Button type="button" variant="outline" className="justify-self-start" onClick={() => setEditing(true)}>
            Edit profile details
          </Button>
        )}
        <form onSubmit={save} className="grid gap-3">
          <Label htmlFor="profile-image">Profile picture</Label>
          <input id="profile-image" name="profileImage" type="file" accept=".jpg,.jpeg,.png,.webp"
            required disabled={busy} aria-describedby="image-help" />
          <p id="image-help" className="text-sm text-muted-foreground">JPEG, PNG or WebP, up to 2 MB.</p>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={busy}>{imageUrl ? 'Replace picture' : 'Upload picture'}</Button>
            {imageUrl && <Button type="button" variant="outline" disabled={busy} onClick={remove}>Remove picture</Button>}
          </div>
        </form>
        <p role="status" className="text-sm">{busy ? 'Updating picture…' : message}</p>
      </section>
    </main>
  );
}
