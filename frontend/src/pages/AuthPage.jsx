import { useState } from 'react';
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

export default function AuthPage({ mode }) {
  const isRegister = mode === 'register';
  const title = isRegister ? 'Create your account' : 'Log in';
  const [message, setMessage] = useState(null);

  function handleSubmit(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);

    if (isRegister && fields.get('password') !== fields.get('confirmPassword')) {
      setMessage({ text: 'Your passwords must match.', isError: true });
      return;
    }

    setMessage({
      text: isRegister
        ? 'Registration details validated. Account creation will be available when registration is connected.'
        : 'Login details validated. Sign-in will be available when login is connected.',
      isError: false,
    });
  }

  return (
    <main className="mx-auto max-w-md px-4 py-10 sm:py-16">
      <Card>
        <CardHeader>
          <CardTitle>
            <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          </CardTitle>
          <CardDescription>
            {isRegister
              ? 'Enter your details to get started with PulseWorks-AI.'
              : 'Enter your email and password to access PulseWorks-AI.'}
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form className="grid gap-4" onSubmit={handleSubmit}>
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
                className="justify-self-end text-sm font-medium text-primary underline"
              >
                Forgot password?
              </a>
            )}

            <Button type="submit" className="w-full">
              {isRegister ? 'Create Account' : 'Login'}
            </Button>

            {message && (
              <p
                role={message.isError ? 'alert' : 'status'}
                className={message.isError ? 'text-sm text-destructive' : 'text-sm'}
              >
                {message.text}
              </p>
            )}
          </form>

          {!isRegister && (
            <p id="password-help" tabIndex={-1} className="mt-4 hidden text-sm target:block">
              Password reset will be available when account recovery is connected.
            </p>
          )}

          <p className="mt-6 text-center text-sm text-muted-foreground">
            {isRegister ? 'Already have an account?' : 'New to PulseWorks-AI?'}{' '}
            <Link
              to={isRegister ? '/login' : '/register'}
              className="font-medium text-primary underline"
            >
              {isRegister ? 'Log in' : 'Register'}
            </Link>
          </p>
        </CardContent>
      </Card>
    </main>
  );
}