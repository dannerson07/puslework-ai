import { Link, Route, Routes } from 'react-router';
import { buttonVariants } from '@/components/ui/button';
import LandingPage from '@/pages/LandingPage';
import AuthPage from '@/pages/AuthPage';

export default function App() {
  return (
    <>
      <header className="border-b bg-background">
        <nav
          aria-label="Main navigation"
          className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6"
        >
          <Link to="/" className="inline-flex items-center gap-2 font-semibold">
            <span
              aria-hidden="true"
              className="size-3 rounded-sm bg-[var(--brand-orange)]"
            />
            PulseWorks-AI
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            <Link to="/" className={buttonVariants({ variant: 'ghost' })}>
              Home
            </Link>
            <Link to="/login" className={buttonVariants({ variant: 'outline' })}>
              Login
            </Link>
            <Link to="/register" className={buttonVariants()}>
              Register
            </Link>
          </div>
        </nav>
      </header>

      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<AuthPage key="login" mode="login" />} />
        <Route
          path="/register"
          element={<AuthPage key="register" mode="register" />}
        />
      </Routes>
    </>
  );
}