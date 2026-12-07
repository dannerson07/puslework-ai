import { useState } from 'react';
import { Link, Navigate, NavLink, Outlet, Route, Routes } from 'react-router';
import { buttonVariants } from '@/components/ui/button';
import LandingPage from '@/pages/LandingPage';
import AuthPage from '@/pages/AuthPage';
import DashboardPage from '@/pages/DashboardPage';
import UsersPage from '@/pages/UsersPage';
import NewTaskPage from '@/pages/NewTaskPage';
import TasksPage from '@/pages/TasksPage';
import TaskRecordPage from '@/pages/TaskRecordPage';

const navLinkClass = buttonVariants({
  variant: 'ghost',
  className: 'h-10 px-3 aria-[current=page]:bg-secondary',
});

const demoSessionKey = 'pulseworks-demo-session';

function RequireSignIn({ signedIn }) {
  return signedIn ? <Outlet /> : <Navigate to="/login" replace />;
}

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
                <>
                  <NavLink to="/dashboard" end className={navLinkClass}>
                    Dashboard
                  </NavLink>
                  <NavLink to="/users" end className={navLinkClass}>
                    Users
                  </NavLink>
                  <NavLink to="/tasks" end className={navLinkClass}>
                    My Tasks
                  </NavLink>
                  <NavLink to="/tasks/new" className={navLinkClass}>
                    New Task
                  </NavLink>
                </>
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
        <Route element={<RequireSignIn signedIn={signedIn} />}>
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="users" element={<UsersPage />} />
          <Route path="tasks" element={<TasksPage />} />
          <Route path="tasks/new" element={<NewTaskPage />} />
          <Route path="tasks/:taskId" element={<TaskRecordPage key="details" />} />
          <Route path="tasks/:taskId/edit" element={<TaskRecordPage key="edit" mode="edit" />} />
        </Route>
        <Route
          path="*"
          element={(
            <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-16">
              <h1 className="text-3xl font-semibold tracking-tight">Page not found</h1>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">
                Check the address or return to Home.
              </p>
              <Link to="/" className={buttonVariants({ className: 'mt-5' })}>
                Back to Home
              </Link>
            </main>
          )}
        />
      </Routes>
    </>
  );
}
