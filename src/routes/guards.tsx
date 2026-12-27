import { Navigate, Outlet, useLocation } from 'react-router';

import { RouteLoading } from '@/components/common/RouteLoading';
import { useAuth } from '@/hooks/useAuth';
import { ForbiddenPage } from '@/pages/errors/ForbiddenPage';
import { resolveAuthReturnPath } from '@/utils/redirect';

/**
 * Route guards are a user-experience layer only. Database RLS policies and
 * trusted functions must enforce the same access rules independently.
 */
export function RequireAuth() {
  const { status } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return <RouteLoading label="Checking your session…" />;
  }

  if (status !== 'authenticated') {
    // Preserve the attempted destination so the login page can return here.
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <Outlet />;
}

/**
 * Requires an authenticated user whose database role is confirmed as admin.
 * Missing roles, role-loading states, and role errors all fail closed.
 */
export function RequireAdmin() {
  const { status, roleStatus, isAdmin } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return <RouteLoading label="Checking your session…" />;
  }

  if (status !== 'authenticated') {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (roleStatus === 'loading' || roleStatus === 'idle') {
    return <RouteLoading label="Checking your permissions…" />;
  }

  if (!isAdmin) {
    return <ForbiddenPage />;
  }

  return <Outlet />;
}
/**
 * Keeps guest-only auth pages (login, register, forgot password) unavailable
 * to already-signed-in visitors, sending them back to a safe internal path.
 */
export function RequireGuest() {
  const { status } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return <RouteLoading label="Checking your session…" />;
  }

  if (status === 'authenticated') {
    return <Navigate to={resolveAuthReturnPath(location)} replace />;
  }

  return <Outlet />;
}
