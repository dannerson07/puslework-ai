import { useState } from 'react';
import api from '@/lib/api';
import { createUser } from '@/services/userService';
import { Link } from 'react-router';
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

function AuthField({ name, label, type = 'text', autoComplete }) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={name}>{label}</Label>
      <Input
        id={name}
        name={name}
        type={type}
        autoComplete={autoComplete}
        required
      />
    </div>
  );
}

export default function AuthPage({ mode, onSignIn }) {
  const isRegister = mode === 'register';
  const title = isRegister ? 'Join your team’s workspace' : 'Welcome back';
  const description = isRegister
    ? 'Create your account to join the workspace.'
    : 'Enter your email and password to open your workspace.';
  const [message, setMessage] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSubmitting) return;
    setMessage(null);
    const fields = new FormData(event.currentTarget);

    if (isRegister && fields.get('password') !== fields.get('confirmPassword')) {
      setMessage('Your passwords must match.');
      return;
    }

    const email = fields.get('email').trim();
    const password = fields.get('password');
    let accountCreated = false;
    setIsSubmitting(true);
    try {
      if (isRegister) {
        await createUser({ fullName: fields.get('fullName').trim(), email, password });
        accountCreated = true;
      }
      const { data } = await api.post('/auth/login', { email, password });
      onSignIn(data.token);
    } catch (error) {
      const data = error.response?.data;
      setMessage(accountCreated
        ? 'Your account was created. Open Login and sign in to continue.'
        : Object.values(data?.fields ?? {}).join(' ') || data?.error || 'Couldn’t reach the backend. Try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="mx-auto grid w-full max-w-lg gap-4 px-4 py-8 sm:px-6 sm:py-12 md:max-w-6xl md:grid-cols-2 md:gap-0">
      <section className="order-last relative isolate flex min-h-64 items-center overflow-hidden rounded-2xl bg-primary px-7 py-12 text-primary-foreground sm:px-10 md:order-first md:rounded-e-none lg:px-14">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
          <div className="absolute -top-12 right-10 h-24 w-10 rotate-35 rounded-full bg-secondary/60 md:h-36" />
          <div className="absolute -top-8 right-24 h-20 w-4 rotate-35 rounded-full border border-secondary/65 md:h-28" />
          <div className="absolute start-7 top-6 h-14 w-24 bg-[radial-gradient(circle,var(--secondary)_1px,transparent_1.5px)] bg-size-[10px_10px] opacity-45 md:start-11 md:top-10" />
          <div className="absolute -bottom-28 -end-20 size-64 rounded-full border border-secondary/60 md:-bottom-36 md:-end-16 md:size-88" />
          <div className="absolute -bottom-24 -end-16 size-56 rounded-full border border-secondary/45 md:-bottom-32 md:-end-12 md:size-80" />
          <div className="absolute -bottom-24 -end-16 size-52 rounded-full bg-[radial-gradient(circle_at_32%_24%,var(--secondary),var(--brand-accent)_42%,var(--ring)_80%)] md:-bottom-32 md:-end-10 md:size-72" />
          <div className="absolute bottom-8 end-32 size-5 rounded-full bg-secondary md:bottom-20 md:end-57" />
          <span className="absolute bottom-8 start-9 text-2xl text-secondary/65 md:bottom-12 md:start-14">✦</span>
        </div>
        <div className="max-w-xs bg-primary/90 py-3 sm:max-w-sm md:mb-12">
          <h2 className="text-4xl font-semibold leading-[1.05] tracking-tight lg:text-6xl">
            {isRegister ? 'Glad you’re here.' : 'Good to see you again.'}
          </h2>
          <p className="mt-4 max-w-64 text-sm leading-6 text-secondary sm:text-base">
            {isRegister
              ? 'Make yourself at home in your team’s workspace.'
              : 'Your workspace is right where you left it.'}
          </p>
        </div>
      </section>
      <Card className="justify-center gap-6 rounded-2xl border border-border py-8 ring-0 md:rounded-s-none md:py-10 lg:py-12">
        <CardHeader className="gap-2 px-6 sm:px-8 lg:px-12">
          <CardTitle>
            <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
          </CardTitle>
          <CardDescription className="text-sm leading-6 text-muted-foreground">
            {description}
          </CardDescription>
        </CardHeader>

        <CardContent className="px-6 sm:px-8 lg:px-12">
          <form className="grid gap-5" onSubmit={handleSubmit}>
            {isRegister && (
              <AuthField name="fullName" label="Full name" autoComplete="name" />
            )}

            <AuthField
              name="email"
              label="Email"
              type="email"
              autoComplete="email"
            />
            <AuthField
              name="password"
              label="Password"
              type="password"
              autoComplete={isRegister ? 'new-password' : 'current-password'}
            />

            {isRegister ? (
              <AuthField
                name="confirmPassword"
                label="Confirm password"
                type="password"
                autoComplete="new-password"
              />
            ) : (
              <a
                href="#password-help"
                className="justify-self-end text-sm font-medium text-foreground underline decoration-ring underline-offset-4"
              >
                Forgot password?
              </a>
            )}

            <Button type="submit" className="mt-1 h-11 w-full" disabled={isSubmitting}>
              {isSubmitting ? 'Please wait…' : isRegister ? 'Register' : 'Login'}
            </Button>

            {message && (
              <p
                role="alert"
                className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
              >
                {message}
              </p>
            )}
          </form>

          {!isRegister && (
            <p
              id="password-help"
              tabIndex={-1}
              className="mt-4 hidden text-sm target:block"
            >
              Password reset will be available when account recovery is connected.
            </p>
          )}

          <p className="mt-6 border-t border-border pt-5 text-center text-sm text-muted-foreground">
            {isRegister ? 'Already have an account?' : 'New to PulseWorks-AI?'}{' '}
            <Link
              to={isRegister ? '/login' : '/register'}
              className="font-medium text-foreground underline decoration-ring underline-offset-4"
            >
              {isRegister ? 'Log in' : 'Register'}
            </Link>
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
