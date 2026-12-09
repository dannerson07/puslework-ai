import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import TaskForm from '@/components/TaskForm';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { getSocket } from '@/lib/socket';
import useSocketRefresh from '@/hooks/useSocketRefresh';
import { addTaskComment, deleteTask, getTask, updateTask } from '@/services/taskService';
import TaskSummarizer from '@/components/TaskSummarizer';

const commentSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, 'Enter a comment.')
    .max(1000, 'Keep comments within 1000 characters.'),
});

const statusLabels = {
  pending: 'Pending',
  in_progress: 'In Progress',
  in_review: 'In Review',
  completed: 'Completed',
};

export default function TaskRecordPage({ mode = 'details', role }) {
  const { taskId } = useParams();
  const navigate = useNavigate();
  const [result, setResult] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  useEffect(() => {
    let active = true;

    getTask(taskId)
      .then((task) => {
        if (active) setResult({ taskId, task });
      })
      .catch(() => {
        if (active) setResult({ taskId, error: true });
      });

    return () => {
      active = false;
    };
  }, [taskId]);

  useEffect(() => {
    const socket = getSocket();
    function handleLiveComment(payload) {
      if (payload?.taskId !== taskId) return;
      setResult((current) =>
        current?.task ? { ...current, task: { ...current.task, comments: payload.comments } } : current
      );
    }
    socket.on('task:comment', handleLiveComment);
    return () => {
      socket.off('task:comment', handleLiveComment);
    };
  }, [taskId]);

  const silentRefresh = useCallback(
    (payload) => {
      const targetId = payload?.targetTask?._id ?? payload?.targetTask ?? payload?.targetTaskId;
      if (targetId && String(targetId) !== String(taskId)) return;
      getTask(taskId)
        .then((task) => setResult({ taskId, task }))
        .catch(() => {});
    },
    [taskId]
  );

  useSocketRefresh(['task', 'comment'], silentRefresh);

  if (result?.taskId !== taskId) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <p role="status">Loading task…</p>
      </main>
    );
  }

  if (!result.task) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <h1 className="text-3xl font-semibold">
          {result.error ? 'Couldn’t load this task' : 'Task not found'}
        </h1>
        <Link to="/tasks" className={buttonVariants({ className: 'mt-5' })}>
          Back to My Tasks
        </Link>
      </main>
    );
  }

  const { task } = result;
  async function handleDelete() {
    if (isDeleting) return;

    const confirmed = window.confirm(
      `Delete "${task.title}"? This will permanently remove the task.`
    );

    if (!confirmed) return;

    setIsDeleting(true);
    setDeleteError('');

    try {
      await deleteTask(task.id);
      navigate('/tasks', { replace: true });
    } catch {
      setDeleteError('Couldn’t delete the task. Please try again.');
      setIsDeleting(false);
    }
  }
  const detailsPath = `/tasks/${task.id}`;

  if (mode === 'edit') {
    if (role === 'employee') {
      async function saveStatus(event) {
        event.preventDefault();
        const status = new FormData(event.currentTarget).get('status');
        setSaving(true);
        setSaveError('');
        try {
          await updateTask(task.id, { status });
          navigate(detailsPath, { replace: true });
        } catch {
          setSaveError('Couldn’t update the task status.');
          setSaving(false);
        }
      }
      return (
        <main className="mx-auto max-w-xl px-4 py-10">
          <h1 className="text-xl font-semibold">{task.title}</h1>
          <form onSubmit={saveStatus} className="mt-5 grid gap-4">
            <label htmlFor="status">Task status</label>
            <select name="status" id="status" defaultValue={task.status} className="form-control">
              {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
            {saveError && <p role="alert">{saveError}</p>}
            <button disabled={saving} className={buttonVariants()}>Save changes</button>
            <Link to={detailsPath}>Cancel</Link>
          </form>
        </main>
      );
    }
    return (
      <TaskForm
        key={task.id}
        title="Edit Task"
        submitLabel="Save changes"
        initialValues={task}
        cancelTo={detailsPath}
        onSave={async (values) => {
          await updateTask(task.id, values);
          navigate(detailsPath, { replace: true });
        }}
      />
    );
  }


  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-16">
      <Link to="/tasks" className="text-sm underline underline-offset-4">Back to My Tasks</Link>
      <Card className="mt-5 rounded-xl border border-border py-6 ring-0">
        <CardContent className="px-6">
          <h1 className="wrap-break-word text-3xl font-semibold tracking-tight">{task.title}</h1>
          <p className="mt-4 whitespace-pre-wrap wrap-break-word text-sm leading-6">{task.description}</p>
          <TaskSummarizer key={task.id} description={task.description} />
          <dl className="mt-6 grid gap-4 border-t border-border pt-5 sm:grid-cols-2">
            <div>
              <dt className="text-sm text-muted-foreground">Assigned employee</dt>
              <dd className="mt-1 font-medium">{task.assigneeName ?? 'Employee unavailable'}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Priority</dt>
              <dd className="mt-1 font-medium capitalize">{task.priority}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Due date</dt>
              <dd className="mt-1 font-medium"><time dateTime={task.dueDate}>{task.dueDate}</time></dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Status</dt>
              <dd className="mt-1 font-medium">{statusLabels[task.status] ?? task.status}</dd>
            </div>
            {task.projectName && (
              <div className="sm:col-span-2">
                <dt className="text-sm text-muted-foreground">Project</dt>
                <dd className="mt-1 font-medium">
                  <Link to={`/projects/${task.projectId}`} className="underline underline-offset-4">
                    {task.projectName}
                  </Link>
                </dd>
              </div>
            )}
          </dl>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to={`${detailsPath}/edit`} className={buttonVariants({ className: 'h-11 px-5' })}>
              Edit task
            </Link>
            {['admin', 'manager'].includes(role) && <button
              type="button"
              onClick={handleDelete}
              disabled={isDeleting}
              className={buttonVariants({ variant: 'outline', className: 'h-11 px-5 text-destructive' })}
            >
              {isDeleting ? 'Deleting…' : 'Delete task'}
            </button>}
          </div>
          {deleteError && <p role="alert" className="mt-3 text-sm text-destructive">{deleteError}</p>}
        </CardContent>
      </Card>

      <TaskCommentsSection
        taskId={task.id}
        comments={task.comments ?? []}
        onAdded={(updatedTask) => setResult({ taskId, task: updatedTask })}
      />
    </main>
  );
}

function TaskCommentsSection({ taskId, comments, onAdded }) {
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(commentSchema),
    defaultValues: { text: '' },
  });

  async function onSubmit(values) {
    try {
      const updated = await addTaskComment(taskId, values.text);
      reset({ text: '' });
      onAdded(updated);
    } catch (requestError) {
      setError('root', {
        message: requestError.response?.data?.error || 'Couldn’t post your comment.',
      });
    }
  }

  return (
    <Card className="mt-6 rounded-xl border border-border py-6 ring-0">
      <CardContent className="grid gap-5 px-6">
        <h2 className="text-lg font-semibold">Comments & updates ({comments.length})</h2>

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-3">
          <textarea
            rows={3}
            placeholder="Share a status update or comment with the team…"
            className="form-control resize-y"
            aria-label="Add a comment"
            {...register('text')}
          />
          {errors.text && <p role="alert" className="text-sm text-destructive">{errors.text.message}</p>}
          {errors.root?.message && (
            <p role="alert" className="text-sm text-destructive">{errors.root.message}</p>
          )}
          <Button type="submit" disabled={isSubmitting} className="w-fit">
            {isSubmitting ? 'Posting…' : 'Post comment'}
          </Button>
        </form>

        {comments.length === 0 ? (
          <p className="text-sm text-muted-foreground">No comments on this task yet.</p>
        ) : (
          <ul className="divide-y divide-border rounded-xl border border-border bg-background">
            {comments.map((comment) => (
              <li key={comment._id} className="px-4 py-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium">
                    {comment.authorId?.fullName ?? 'Workspace member'}
                    {comment.authorId?.role ? ` (${comment.authorId.role})` : ''}
                  </span>
                  {comment.createdAt && (
                    <time className="text-xs text-muted-foreground">
                      {new Date(comment.createdAt).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </time>
                  )}
                </div>
                <p className="mt-1 whitespace-pre-wrap text-foreground">{comment.text}</p>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
