import { Link } from 'react-router';
import { buttonVariants } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

const features = [
  {
    title: 'Describe the work',
    description: 'Give the task a specific title and explain what done looks like.',
  },
  {
    title: 'Assign an owner',
    description: 'Choose who is responsible and set the date the work is due.',
  },
  {
    title: 'Set priority and status',
    description: 'Show how urgent the work is and whether it has already started.',
  },
];

export default function LandingPage({ signedIn, canCreate }) {
  return (
    <main className="mx-auto max-w-6xl px-4 sm:px-6">
      <section
        aria-labelledby="landing-title"
        className="grid gap-8 border-b border-border py-12 sm:py-16 lg:grid-cols-2 lg:items-center lg:gap-12 lg:py-20"
      >
        <div>
          <h1
            id="landing-title"
            className="max-w-2xl text-4xl font-semibold leading-[1.06] tracking-tight sm:text-5xl lg:text-6xl"
          >
            Give every task a{' '}
            <span className="text-ring">clear owner and deadline.</span>
          </h1>

          <p className="mt-4 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg">
            Use PulseWorks-AI to describe the work, assign it to a teammate, and
            set a due date, priority, and starting status.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
            <Link
              to={signedIn ? (canCreate ? '/tasks/new' : '/tasks') : '/login'}
              className={buttonVariants({
                className: 'h-11 px-5',
              })}
            >
              {signedIn ? (canCreate ? 'Create a task' : 'View my tasks') : 'Log in'}
            </Link>
            <a
              href="#features"
              className="text-sm font-medium underline decoration-ring underline-offset-4"
            >
              See how it works
            </a>
          </div>
        </div>
        <aside className="relative isolate overflow-hidden rounded-2xl bg-primary p-7 text-primary-foreground sm:p-10">
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-36 -end-16 -z-10 size-72 rounded-full border border-secondary/60 bg-[radial-gradient(circle_at_30%_25%,var(--secondary),var(--brand-accent)_48%,var(--ring)_85%)] opacity-40" />
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            {signedIn ? 'Ready to assign work?' : 'Try the task workspace'}
          </h2>
          <p className="mt-3 max-w-sm text-sm leading-6 text-secondary">
            {signedIn
              ? 'Open a new task, choose a teammate, and give them a clear outcome and due date.'
              : 'Start a demo session to open the task form and try assigning work with sample data.'}
          </p>
          {!signedIn && (
            <Link to="/register" className="mt-5 inline-flex font-medium underline decoration-secondary underline-offset-4">
              Try registration
            </Link>
          )}
        </aside>
      </section>

      <section
        id="features"
        aria-labelledby="features-title"
        className="scroll-mt-6 py-10 sm:py-12"
      >
        <h2 id="features-title" className="text-2xl font-semibold tracking-tight">
          How task assignment works
        </h2>

        <div className="mt-5 grid gap-4 md:grid-cols-3">
          {features.map(({ title, description }) => (
            <Card
              key={title}
              className="gap-2 rounded-xl border border-border border-t-2 border-t-[var(--brand-accent)] py-5 ring-0"
            >
              <CardHeader className="px-5">
                <CardTitle>
                  <h3 className="text-base font-semibold">{title}</h3>
                </CardTitle>
              </CardHeader>
              <CardContent className="px-5 text-sm leading-6 text-muted-foreground">
                {description}
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
    </main>
  );
}
