import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext';

export function AdminRoute() {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <main className="route-state" aria-live="polite">
        <span className="spinner" aria-hidden="true" />
        <p>Checking your session…</p>
      </main>
    );
  }

  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    );
  }

  if (user.role !== 'admin') {
    return (
      <main className="route-state">
        <span className="eyebrow">Not allowed</span>
        <h1>This page is for administrators.</h1>
        <p>Your account does not have access to moderation.</p>
        <Link className="button" to="/">
          Return home
        </Link>
      </main>
    );
  }

  return <Outlet />;
}
