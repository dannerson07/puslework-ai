import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import TaskExample from '@/components/TaskExample';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import useUsers from '@/hooks/useUsers';
import { listAssignees } from '@/services/userService';
import { listProjects } from '@/services/projectService';

const createTaskSchema = (validAssigneeIds) =>
  z.object({
    title: z
      .string()
      .trim()
      .min(1, 'Enter a task title.')
      .min(5, 'Task title must be at least 5 characters.'),

    description: z.string().trim().min(1, 'Enter a brief task description.'),

    projectId: z.string().optional().default(''),

    assignedEmployeeId: z
      .string()
      .min(1, 'Select an employee.')
      .refine(
        (id) => validAssigneeIds.includes(id),
        'Choose an eligible member from the list.'
      ),

    priority: z.enum(['low', 'medium', 'high'], {
      error: 'Choose Low, Medium, or High.',
    }),

    dueDate: z
      .string()
      .min(1, 'Choose a due date.')
      .pipe(z.iso.date({ error: 'Enter a valid due date.' })),

    status: z.enum(['pending', 'in_progress', 'in_review', 'completed'], {
      error: 'Choose Pending, In Progress, In Review, or Completed.',
    }),
  });

function TaskField({ name, label, error, children }) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={name}>{label}</Label>
      {children}
      {error && (
        <p id={`${name}-error`} role="alert" className="text-sm text-destructive">
          {error.message}
        </p>
      )}
    </div>
  );
}

export default function TaskForm(props) {
  const { users, status } = useUsers(listAssignees);
  const [projects, setProjects] = useState([]);

  useEffect(() => {
    const controller = new AbortController();
    listProjects(undefined, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setProjects(Array.isArray(data) ? data : data.projects || []);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  if (status !== 'ready' || users.length === 0) {
    const message =
      status === 'loading'
        ? 'Loading employees…'
        : status === 'error'
          ? 'Couldn’t load employees. Check the backend connection and refresh.'
          : 'No employees are available. Create a user, then refresh this page.';

    return (
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <p role={status === 'error' ? 'alert' : 'status'}>{message}</p>
      </main>
    );
  }

  return <TaskFormFields {...props} users={users} projects={projects} />;
}

function getEligibleUsers(projectId, projects, users) {
  if (!projectId) return users;
  const project = projects.find((p) => p._id === projectId);
  if (!project) return users;

  const members = new Map();
  if (project.managerId?._id) {
    members.set(project.managerId._id, project.managerId);
  }
  if (project.teamId?.leaderId?._id) {
    members.set(project.teamId.leaderId._id, project.teamId.leaderId);
  }
  for (const member of project.teamId?.memberIds || []) {
    if (member?._id) members.set(member._id, member);
  }
  return Array.from(members.values());
}

function TaskFormFields({ title, submitLabel, initialValues, onSave, cancelTo, users, projects }) {
  const savedAssignee = initialValues?.assignedEmployeeId;
  const savedId = savedAssignee?._id ?? savedAssignee ?? '';
  const savedProjectId = initialValues?.projectId?._id ?? initialValues?.projectId ?? '';
  const [selectedProjectId, setSelectedProjectId] = useState(savedProjectId);

  const eligibleUsers = getEligibleUsers(selectedProjectId, projects, users);
  const eligibleIds = eligibleUsers.map((u) => u._id);
  const selectedId = eligibleIds.includes(savedId) ? savedId : '';

  const {
    register,
    handleSubmit,
    setError,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(createTaskSchema(eligibleIds)),
    defaultValues: {
      title: '',
      description: '',
      priority: 'medium',
      dueDate: '',
      status: 'pending',
      ...initialValues,
      projectId: savedProjectId,
      assignedEmployeeId: selectedId,
    },
  });

  async function onSubmit(data) {
    try {
      await onSave(data);
    } catch (requestError) {
      const responseData = requestError.response?.data;
      setError('root', {
        message:
          Object.values(responseData?.fields ?? {}).join(' ') ||
          responseData?.error ||
          'Couldn’t save this task. Try again.',
      });
    }
  }

  return (
    <main className="mx-auto grid w-full max-w-3xl items-start gap-6 px-4 py-10 sm:px-6 sm:py-16 lg:max-w-6xl lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <Card className="gap-6 rounded-2xl border border-border border-t-4 border-t-[var(--brand-accent)] py-6 ring-0 sm:py-8">
        <CardHeader className="gap-2 px-6 sm:px-8">
          <CardTitle>
            <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
          </CardTitle>
          <CardDescription className="text-sm leading-6 text-muted-foreground">
            Write a clear assignment, optionally link a project, choose who will own it, and set when it’s due.
          </CardDescription>
        </CardHeader>

        <CardContent className="px-6 sm:px-8">
          <form className="grid gap-6" noValidate onSubmit={handleSubmit(onSubmit)}>
            <section aria-labelledby="task-details-heading" className="grid gap-5">
              <div>
                <h2 id="task-details-heading" className="text-base font-semibold">
                  Task details
                </h2>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">
                  Describe the outcome so the person assigned knows what to deliver.
                </p>
              </div>

              <TaskField name="title" label="Task title" error={errors.title}>
                <Input
                  id="title"
                  placeholder="e.g. Review the December onboarding checklist"
                  aria-invalid={Boolean(errors.title)}
                  aria-describedby={errors.title ? 'title-error' : undefined}
                  {...register('title')}
                />
              </TaskField>

              <TaskField name="description" label="Description" error={errors.description}>
                <textarea
                  id="description"
                  rows={4}
                  placeholder="e.g. Check each step for accuracy and flag anything that needs updating."
                  className="form-control resize-y"
                  aria-invalid={Boolean(errors.description)}
                  aria-describedby={errors.description ? 'description-error' : undefined}
                  {...register('description')}
                />
              </TaskField>
            </section>

            <section
              aria-labelledby="task-assignment-heading"
              className="grid gap-5 border-t border-border pt-6"
            >
              <div>
                <h2 id="task-assignment-heading" className="text-base font-semibold">
                  Assignment and scheduling
                </h2>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">
                  Link a project to assign from its team, or pick any active teammate.
                </p>
              </div>

              {projects.length > 0 && (
                <TaskField name="projectId" label="Project (optional)" error={errors.projectId}>
                  <select
                    id="projectId"
                    className="form-control"
                    {...register('projectId', {
                      onChange: (event) => {
                        const nextProjectId = event.target.value;
                        setSelectedProjectId(nextProjectId);
                        const nextEligible = getEligibleUsers(nextProjectId, projects, users);
                        setValue('assignedEmployeeId', nextEligible[0]?._id ?? '', {
                          shouldValidate: false,
                        });
                      },
                    })}
                  >
                    <option value="">No specific project</option>
                    {projects.map((project) => (
                      <option key={project._id} value={project._id}>
                        {project.name}
                      </option>
                    ))}
                  </select>
                </TaskField>
              )}

              <TaskField
                name="assignedEmployeeId"
                label="Assigned member"
                error={errors.assignedEmployeeId}
              >
                <select
                  id="assignedEmployeeId"
                  className="form-control"
                  aria-invalid={Boolean(errors.assignedEmployeeId)}
                  aria-describedby={
                    errors.assignedEmployeeId ? 'assignedEmployeeId-error' : undefined
                  }
                  {...register('assignedEmployeeId')}
                >
                  <option value="" disabled>
                    Select a team member
                  </option>
                  {eligibleUsers.map((user) => (
                    <option key={user._id} value={user._id}>
                      {user.fullName}
                    </option>
                  ))}
                </select>
              </TaskField>

              <div className="grid items-start gap-5 sm:grid-cols-3">
                <TaskField name="priority" label="Priority" error={errors.priority}>
                  <select
                    id="priority"
                    className="form-control"
                    aria-invalid={Boolean(errors.priority)}
                    aria-describedby={errors.priority ? 'priority-error' : undefined}
                    {...register('priority')}
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </TaskField>

                <TaskField name="dueDate" label="Due date" error={errors.dueDate}>
                  <Input
                    id="dueDate"
                    type="date"
                    aria-invalid={Boolean(errors.dueDate)}
                    aria-describedby={errors.dueDate ? 'dueDate-error' : undefined}
                    {...register('dueDate')}
                  />
                </TaskField>

                <TaskField name="status" label="Task status" error={errors.status}>
                  <select
                    id="status"
                    className="form-control"
                    aria-invalid={Boolean(errors.status)}
                    aria-describedby={errors.status ? 'status-error' : undefined}
                    {...register('status')}
                  >
                    <option value="pending">Pending</option>
                    <option value="in_progress">In Progress</option>
                    <option value="in_review">In Review</option>
                    <option value="completed">Completed</option>
                  </select>
                </TaskField>
              </div>
            </section>

            {errors.root?.message && (
              <p role="alert" className="text-sm text-destructive">
                {errors.root.message}
              </p>
            )}

            <div className="flex flex-wrap justify-end gap-3 border-t border-border pt-5">
              {cancelTo && (
                <Link
                  to={cancelTo}
                  className={buttonVariants({
                    variant: 'outline',
                    className: 'h-11 w-full px-5 sm:w-auto',
                  })}
                >
                  Cancel
                </Link>
              )}
              <Button type="submit" className="h-11 w-full px-5 sm:w-auto" disabled={isSubmitting}>
                {isSubmitting ? 'Saving…' : submitLabel}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
      <TaskExample
        heading="What a clear assignment looks like"
        description="Start the title with an action, then use the description to say what the assignee should deliver."
      />
    </main>
  );
}
