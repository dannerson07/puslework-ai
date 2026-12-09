import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import TaskForm from '@/components/TaskForm';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { deleteTask, getTask, updateTask } from '@/services/taskService';
import TaskSummarizer from '@/components/TaskSummarizer';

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
    </main>
  );
}
