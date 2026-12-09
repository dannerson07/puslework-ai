import { useEffect, useState } from 'react';
import api from '@/lib/api';
import { connectSocket, disconnectSocket } from '@/lib/socket';
import useSocketRefresh from '@/hooks/useSocketRefresh';
import { Link, Navigate, NavLink, Outlet, Route, Routes } from 'react-router';
import { buttonVariants } from '@/components/ui/button';
import NotificationsBell from '@/components/NotificationsBell';
import LandingPage from '@/pages/LandingPage';
import AuthPage from '@/pages/AuthPage';
import DashboardPage from '@/pages/DashboardPage';
import UsersPage from '@/pages/UsersPage';
import TeamsPage from '@/pages/TeamsPage';
import TeamDetailsPage from '@/pages/TeamDetailsPage';
import ProjectsPage from '@/pages/ProjectsPage';
import ProjectDetailsPage from '@/pages/ProjectDetailsPage';
import ProfilePage from '@/pages/ProfilePage';
import NewTaskPage from '@/pages/NewTaskPage';
import TasksPage from '@/pages/TasksPage';
import TaskRecordPage from '@/pages/TaskRecordPage';

const navLinkClass = buttonVariants({
  variant: 'ghost',
  className: 'h-10 px-3 aria-[current=page]:bg-secondary',
});

function RequireSignIn({ signedIn }) {
  return signedIn ? <Outlet /> : <Navigate to="/login" replace />;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [sessionError, setSessionError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState(false);
  const signedIn = Boolean(user);
  const canCreate = ['admin', 'manager'].includes(user?.role);
  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    const controller = new AbortController();
    api.get('/auth/me', { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setUser(data);
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        if (error.response?.status !== 401) setSessionError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setCheckingSession(false);
      });
    return () => controller.abort();
  }, [attempt]);

  useEffect(() => {
    if (user?._id) {
      connectSocket();
    } else {
      disconnectSocket();
    }
  }, [user?._id]);

  useSocketRefresh(['admin'], (payload) => {
    if (!user?._id) return;
    const targetId = payload?.targetUser?._id ?? payload?.targetUser ?? payload?.targetUserId;
    if (targetId && String(targetId) !== String(user._id)) return;
    api.get('/auth/me')
      .then(({ data }) => setUser(data))
      .catch((error) => {
        if ([401, 403].includes(error.response?.status)) {
          disconnectSocket();
          setUser(null);
        }
      });
  });

  function startSession() {
    setSessionError(false);
    setSignOutError(false);
    setCheckingSession(true);
    setAttempt((value) => value + 1);
  }

  async function endSession() {
    setSigningOut(true);
    setSignOutError(false);
    try {
      disconnectSocket();
      await api.post('/auth/logout');
      setUser(null);
      setSessionError(false);
    } catch {
      setSignOutError(true);
    } finally {
      setSigningOut(false);
    }
  }

  const signOutButton = (
    <button type="button" className={navLinkClass} onClick={endSession} disabled={signingOut}>
      {signingOut ? 'Signing out…' : 'Sign out'}
    </button>
  );
  const signOutMessage = signOutError && <p role="alert">Couldn’t sign out. Try again.</p>;

  if (checkingSession || sessionError) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10">
        {sessionError ? (
          <>
            <p role="alert">Couldn’t check your session. Check the backend connection.</p>
            <button type="button" className={navLinkClass} onClick={startSession} disabled={signingOut}>Retry</button>
            {signOutButton}
            {signOutMessage}
          </>
        ) : <p role="status">Checking your session…</p>}
      </main>
    );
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
                  {isAdmin && <NavLink to="/users" end className={navLinkClass}>
                    Users
                  </NavLink>}
                  <NavLink to="/teams" className={navLinkClass}>
                    Teams
                  </NavLink>
                  <NavLink to="/projects" className={navLinkClass}>
                    Projects
                  </NavLink>
                  <NavLink to="/profile" className={navLinkClass}>My profile</NavLink>
                  <NavLink to="/tasks" end className={navLinkClass}>
                    Tasks
                  </NavLink>
                  {canCreate && <NavLink to="/tasks/new" className={navLinkClass}>
                    New Task
                  </NavLink>}
                </>
              )}
            </div>

            {signedIn ? (
              <div className="flex flex-wrap items-center gap-1">
                <NotificationsBell user={user} />
                {signOutButton}
              </div>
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
        {signOutMessage}
      </header>

      <Routes>
        <Route path="/" element={<LandingPage signedIn={signedIn} canCreate={canCreate} />} />
        <Route
          path="/login"
          element={signedIn ? <Navigate to="/" replace /> : (
            <AuthPage key="login" mode="login" onSignIn={startSession} />
          )}
        />
        <Route
          path="/register"
          element={signedIn ? <Navigate to="/" replace /> : (
            <AuthPage key="register" mode="register" onSignIn={startSession} />
          )}
        />
        <Route element={<RequireSignIn signedIn={signedIn} />}>
          <Route path="dashboard" element={<DashboardPage canCreate={canCreate} user={user} />} />
          <Route path="users" element={isAdmin ? <UsersPage /> : <Navigate to="/dashboard" replace />} />
          <Route path="teams" element={<TeamsPage role={user?.role} />} />
          <Route path="teams/:teamId" element={<TeamDetailsPage role={user?.role} />} />
          <Route path="projects" element={<ProjectsPage user={user} />} />
          <Route path="projects/:projectId" element={<ProjectDetailsPage user={user} />} />
          <Route path="profile" element={<ProfilePage user={user} onProfileChange={(changes) =>
            setUser((current) => current?._id === user._id ? { ...current, ...changes } : current)
          } />} />
          <Route path="tasks" element={<TasksPage canCreate={canCreate} />} />
          <Route path="tasks/new" element={canCreate ? <NewTaskPage /> : <Navigate to="/tasks" replace />} />
          <Route path="tasks/:taskId" element={<TaskRecordPage key="details" role={user?.role} />} />
          <Route path="tasks/:taskId/edit" element={<TaskRecordPage key="edit" mode="edit" role={user?.role} />} />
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
