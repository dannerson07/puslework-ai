import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { updateUser } from '@/services/userService';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const editUserSchema = z.object({
  fullName: z.string().trim().min(1, 'Full name is required.'),
  email: z.string().trim().email('Enter a valid email address.'),
});

export default function EditUserForm({ user, onSaved, onCancel }) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(editUserSchema),
    defaultValues: {
      fullName: user.fullName,
      email: user.email,
    },
  });

  async function save(values) {
    try {
      const saved = await updateUser(user._id, values);
      onSaved(saved);
    } catch (requestError) {
      const data = requestError.response?.data;
      setError('root', {
        message:
          Object.values(data?.fields ?? {}).join(' ') ||
          data?.error ||
          'Couldn’t update the user. Please try again.',
      });
    }
  }

  return (
    <form onSubmit={handleSubmit(save)} noValidate className="grid w-full gap-3">
      <div className="grid gap-1.5">
        <Label htmlFor="edit-full-name">Full name</Label>
        <Input id="edit-full-name" {...register('fullName')} aria-invalid={Boolean(errors.fullName)} />
        {errors.fullName && (
          <p role="alert" className="text-sm text-destructive">{errors.fullName.message}</p>
        )}
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="edit-email">Email</Label>
        <Input id="edit-email" type="email" {...register('email')} aria-invalid={Boolean(errors.email)} />
        {errors.email && (
          <p role="alert" className="text-sm text-destructive">{errors.email.message}</p>
        )}
      </div>

      {errors.root?.message && (
        <p role="alert" className="text-sm text-destructive">{errors.root.message}</p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Saving…' : 'Save changes'}
        </Button>
        <Button type="button" variant="outline" disabled={isSubmitting} onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
