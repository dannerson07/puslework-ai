import { useState } from 'react';
import { Link, Navigate, NavLink, Route, Routes } from 'react-router';
import { buttonVariants } from '@/components/ui/button';
import LandingPage from '@/pages/LandingPage';
import AuthPage from '@/pages/AuthPage';
import NewTaskPage from '@/pages/NewTaskPage';

const navLinkClass = buttonVariants({
  variant: 'ghost',
  className: 'h-10 px-3 aria-[current=page]:bg-secondary',
});

const demoSessionKey = 'pulseworks-demo-session';

export default function App() {
  const [signedIn, setSignedIn] = useState(
    () => sessionStorage.getItem(demoSessionKey) === 'active',
  );

  function startDemoSession() {
    sessionStorage.setItem(demoSessionKey, 'active');
    setSignedIn(true);
  }

  function endDemoSession() {
    sessionStorage.removeItem(demoSessionKey);
    setSignedIn(false);
  }

  return (
    <>
      <header className="border-b border-border bg-card">
        <nav
          aria-label="Main navigation"
          className="mx-auto grid max-w-6xl gap-x-6 gap-y-3 px-4 py-3 sm:flex sm:flex-wrap sm:items-center sm:px-6"
        >
          <Link
            to="/"
            className="inline-flex w-fit items-center gap-2.5 font-semibold tracking-tight"
          >
            <span
              aria-hidden="true"
              className="size-3 rounded-sm bg-[var(--brand-accent)]"
            />
            PulseWorks-AI
          </Link>

          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 sm:min-w-fit sm:flex-1">
            <div className="flex flex-wrap items-center gap-1">
              <NavLink to="/" end className={navLinkClass}>
                Home
              </NavLink>
              {signedIn && (
                <NavLink to="/tasks/new" className={navLinkClass}>
                  New Task
                </NavLink>
              )}
            </div>

            {signedIn ? (
              <button type="button" className={navLinkClass} onClick={endDemoSession}>
                Sign out
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-1">
                <NavLink to="/login" className={navLinkClass}>
                  Login
                </NavLink>
                <NavLink
                  to="/register"
                  className={buttonVariants({
                    variant: 'outline',
                    className: 'h-10 px-3 aria-[current=page]:bg-secondary',
                  })}
                >
                  Register
                </NavLink>
              </div>
            )}
          </div>
        </nav>
      </header>

      <Routes>
        <Route
          path="/tasks/new"
          element={signedIn ? <NewTaskPage /> : <Navigate to="/login" replace />}
        />
        <Route path="/" element={<LandingPage signedIn={signedIn} />} />
        <Route
          path="/login"
          element={signedIn ? <Navigate to="/" replace /> : (
            <AuthPage key="login" mode="login" onDemoSignIn={startDemoSession} />
          )}
        />
        <Route
          path="/register"
          element={signedIn ? <Navigate to="/" replace /> : (
            <AuthPage key="register" mode="register" onDemoSignIn={startDemoSession} />
          )}
        />
      </Routes>
    </>
  );
}
