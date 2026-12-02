import { Link } from 'react-router';
import SystemBanner from '@/components/SystemBanner';
import { buttonVariants } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

const features = [
  {
    title: 'Employee management',
    description: 'Keep employee names and contact details in one place.',
  },
  {
    title: 'File uploads',
    description: 'Submit images and PDFs from a dedicated upload form.',
  },
  {
    title: 'System information',
    description: 'See the application environment, status, and local time.',
  },
];

export default function LandingPage() {
  return (
    <main>
      <section className="border-b bg-secondary">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-2 lg:py-24">
          <div>
            <h1 className="max-w-xl text-4xl font-semibold tracking-tight sm:text-5xl">
              Employee records and files in one place.
            </h1>

            <p className="mt-5 max-w-lg text-base leading-7 text-muted-foreground sm:text-lg">
              PulseWorks-AI brings your employee directory, file uploads, and
              system information into one workspace.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/register" className={buttonVariants({ size: 'lg' })}>
                Create an account
              </Link>
              <a
                href="#features"
                className={buttonVariants({ variant: 'outline', size: 'lg' })}
              >
                Explore features
              </a>
            </div>
          </div>

          <div className="min-w-0 rounded-2xl bg-card p-5">
            <SystemBanner
              appName="PulseWorks-AI"
              environment={import.meta.env.MODE}
              status="operational"
            />
          </div>
        </div>
      </section>

      <section
        id="features"
        className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16"
      >
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          What you can do with PulseWorks-AI
        </h2>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(({ title, description }) => (
            <Card key={title}>
              <CardHeader>
                <CardTitle>
                  <h3>{title}</h3>
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm leading-6 text-muted-foreground">
                {description}
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
    </main>
  );
}