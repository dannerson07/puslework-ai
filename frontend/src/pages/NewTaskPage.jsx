import { useForm } from 'react-hook-form';
import TaskExample from '@/components/TaskExample';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const employees = [
  { id: 'emp-001', name: 'Asha Patel' },
  { id: 'emp-002', name: 'Daniel Lee' },
  { id: 'emp-003', name: 'Maya Chen' },
];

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

export default function NewTaskPage() {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    defaultValues: {
      title: '',
      description: '',
      assignedEmployeeId: '',
      priority: 'medium',
      dueDate: '',
      status: 'pending',
    },
  });

  function onSubmit(data) {
    console.log('New task submitted:', data);
  }

  return (
    <main className="mx-auto grid w-full max-w-3xl items-start gap-6 px-4 py-10 sm:px-6 sm:py-16 lg:max-w-6xl lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <Card className="gap-6 rounded-2xl border border-border border-t-4 border-t-[var(--brand-accent)] py-6 ring-0 sm:py-8">
        <CardHeader className="gap-2 px-6 sm:px-8">
          <CardTitle>
            <h1 className="text-3xl font-semibold tracking-tight">
              Create New Task
            </h1>
          </CardTitle>
          <CardDescription className="text-sm leading-6 text-muted-foreground">
            Write a clear assignment, choose who will own it, and set when it’s due.
          </CardDescription>
        </CardHeader>

        <CardContent className="px-6 sm:px-8">
          <form
            className="grid gap-6"
            noValidate
            onSubmit={handleSubmit(onSubmit)}
          >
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
                  {...register('title', {
                    setValueAs: (value) => value.trim(),
                    required: 'Enter a task title.',
                  })}
                />
              </TaskField>

              <TaskField
                name="description"
                label="Description"
                error={errors.description}
              >
                <textarea
                  id="description"
                  rows={4}
                  placeholder="e.g. Check each step for accuracy and flag anything that needs updating."
                  className="form-control resize-y"
                  aria-invalid={Boolean(errors.description)}
                  aria-describedby={
                    errors.description ? 'description-error' : undefined
                  }
                  {...register('description', {
                    setValueAs: (value) => value.trim(),
                    required: 'Enter a brief task description.',
                  })}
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
                  Choose an owner and due date. Use priority for urgency and status for progress.
                </p>
              </div>

              <TaskField
                name="assignedEmployeeId"
                label="Assigned employee"
                error={errors.assignedEmployeeId}
              >
                <select
                  id="assignedEmployeeId"
                  className="form-control"
                  aria-invalid={Boolean(errors.assignedEmployeeId)}
                  aria-describedby={
                    errors.assignedEmployeeId
                      ? 'assignedEmployeeId-error'
                      : undefined
                  }
                  {...register('assignedEmployeeId', {
                    required: 'Select an employee.',
                  })}
                >
                  <option value="" disabled>
                    Select an employee
                  </option>
                  {employees.map((employee) => (
                    <option key={employee.id} value={employee.id}>
                      {employee.name}
                    </option>
                  ))}
                </select>
              </TaskField>

              <div className="grid items-start gap-5 sm:grid-cols-3">
                <TaskField name="priority" label="Priority">
                  <select
                    id="priority"
                    className="form-control"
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
                    {...register('dueDate', {
                      required: 'Choose a due date.',
                    })}
                  />
                </TaskField>

                <TaskField name="status" label="Task status">
                  <select
                    id="status"
                    className="form-control"
                    {...register('status')}
                  >
                    <option value="pending">Pending</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                  </select>
                </TaskField>
              </div>
            </section>

            <div className="flex justify-end border-t border-border pt-5">
              <Button type="submit" className="h-11 w-full px-5 sm:w-auto">
                Create Task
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
