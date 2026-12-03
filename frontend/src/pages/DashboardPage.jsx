import { Link } from 'react-router';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

export default function DashboardPage() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-16">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
        Dashboard
      </h1>
      <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground sm:text-base">
        Open the task form to give an assignment an owner, a deadline, and a
        starting status.
      </p>

      <Card className="mt-6 max-w-xl rounded-xl border border-border border-t-4 border-t-[var(--brand-accent)] py-6 ring-0">
        <CardContent className="px-6">
          <h2 className="text-xl font-semibold tracking-tight">Task workspace</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Have the task details ready? Start a new assignment.
          </p>
          <Link
            to="/tasks/new"
            className={buttonVariants({ className: 'mt-5 h-11 px-5' })}
          >
            Create a task
          </Link>
        </CardContent>
      </Card>
    </main>
  );
}
