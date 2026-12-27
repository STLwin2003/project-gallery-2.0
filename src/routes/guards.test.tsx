import { render, screen } from '@testing-library/react';
import type { User } from '@supabase/supabase-js';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import { AuthContext } from '@/contexts/auth-context';
import { RequireAdmin, RequireAuth, RequireGuest } from '@/routes/guards';
import type { AuthContextValue } from '@/types/auth';

const testUser = { id: 'user-1' } as User;

function makeAuth(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    status: 'unauthenticated',
    user: null,
    role: null,
    roleStatus: 'idle',
    error: null,
    isAdmin: false,
    signOut: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
    refreshRole: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
    ...overrides,
  };
}

function renderGuardedRoute(path: string, auth: AuthContextValue) {
  const router = createMemoryRouter(
    [
      { path: '/login', element: <p>Login screen</p> },
      { path: '/', element: <p>Home screen</p> },
      { path: '/about', element: <p>About screen</p> },
      {
        element: <RequireGuest />,
        children: [{ path: '/guest-only', element: <p>Guest content</p> }],
      },
      {
        element: <RequireAuth />,
        children: [{ path: '/account', element: <p>Account content</p> }],
      },
      {
        element: <RequireAdmin />,
        children: [{ path: '/admin', element: <p>Admin content</p> }],
      },
    ],
    { initialEntries: [path] },
  );

  render(
    <AuthContext.Provider value={auth}>
      <RouterProvider router={router} />
    </AuthContext.Provider>,
  );

  return router;
}

function signedInAuth(): AuthContextValue {
  return makeAuth({
    status: 'authenticated',
    user: testUser,
    role: 'user',
    roleStatus: 'ready',
  });
}

function renderGuestRoute(path: string, auth: AuthContextValue) {
  const router = createMemoryRouter(
    [
      {
        element: <RequireGuest />,
        children: [{ path: '/guest-only', element: <p>Guest content</p> }],
      },
      { path: '/about', element: <p>About screen</p> },
      { path: '/', element: <p>Home screen</p> },
    ],
    { initialEntries: [path] },
  );

  render(
    <AuthContext.Provider value={auth}>
      <RouterProvider router={router} />
    </AuthContext.Provider>,
  );

  return router;
}

describe('RequireAuth', () => {
  it('shows a loading state while the session is unresolved', () => {
    renderGuardedRoute('/account', makeAuth({ status: 'loading' }));

    expect(screen.getByRole('status')).toHaveTextContent('Checking your session…');
    expect(screen.queryByText('Account content')).not.toBeInTheDocument();
  });

  it('redirects guests to login and preserves the attempted destination', async () => {
    const router = renderGuardedRoute('/account?tab=likes', makeAuth());

    expect(await screen.findByText('Login screen')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');

    const locationState = router.state.location.state as {
      from?: { pathname?: string; search?: string };
    } | null;
    expect(locationState?.from?.pathname).toBe('/account');
    expect(locationState?.from?.search).toBe('?tab=likes');
  });

  it('redirects unconfigured auth to login instead of granting access', async () => {
    renderGuardedRoute('/account', makeAuth({ status: 'unconfigured' }));

    expect(await screen.findByText('Login screen')).toBeInTheDocument();
  });

  it('renders the protected content for an authenticated user', async () => {
    renderGuardedRoute(
      '/account',
      makeAuth({
        status: 'authenticated',
        user: testUser,
        role: 'user',
        roleStatus: 'ready',
      }),
    );

    expect(await screen.findByText('Account content')).toBeInTheDocument();
  });
});

describe('RequireAdmin', () => {
  it('redirects unauthenticated visitors to login', async () => {
    renderGuardedRoute('/admin', makeAuth());

    expect(await screen.findByText('Login screen')).toBeInTheDocument();
    expect(screen.queryByText('Admin content')).not.toBeInTheDocument();
  });

  it('waits while the database role is being verified', () => {
    renderGuardedRoute(
      '/admin',
      makeAuth({
        status: 'authenticated',
        user: testUser,
        role: null,
        roleStatus: 'loading',
      }),
    );

    expect(screen.getByRole('status')).toHaveTextContent('Checking your permissions…');
    expect(screen.queryByText('Admin content')).not.toBeInTheDocument();
  });

  it('denies a signed-in regular user', async () => {
    renderGuardedRoute(
      '/admin',
      makeAuth({
        status: 'authenticated',
        user: testUser,
        role: 'user',
        roleStatus: 'ready',
      }),
    );

    expect(
      await screen.findByRole('heading', { name: /this area is for the site owner/i }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Admin content')).not.toBeInTheDocument();
  });

  it('fails closed when the role could not be loaded', async () => {
    renderGuardedRoute(
      '/admin',
      makeAuth({
        status: 'authenticated',
        user: testUser,
        role: null,
        roleStatus: 'error',
        error: 'Unable to load your role.',
      }),
    );

    expect(
      await screen.findByRole('heading', { name: /this area is for the site owner/i }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Admin content')).not.toBeInTheDocument();
  });

  it('renders admin content only after the admin role is confirmed', async () => {
    renderGuardedRoute(
      '/admin',
      makeAuth({
        status: 'authenticated',
        user: testUser,
        role: 'admin',
        roleStatus: 'ready',
        isAdmin: true,
      }),
    );

    expect(await screen.findByText('Admin content')).toBeInTheDocument();
  });
});

describe('RequireGuest', () => {
  it('waits while the session is unresolved', () => {
    renderGuardedRoute('/guest-only', makeAuth({ status: 'loading' }));

    expect(screen.getByRole('status')).toHaveTextContent('Checking your session…');
    expect(screen.queryByText('Guest content')).not.toBeInTheDocument();
  });

  it('renders guest content for visitors without a session', async () => {
    renderGuardedRoute('/guest-only', makeAuth());

    expect(await screen.findByText('Guest content')).toBeInTheDocument();
  });

  it('renders guest content when Supabase is unconfigured', async () => {
    renderGuardedRoute('/guest-only', makeAuth({ status: 'unconfigured' }));

    expect(await screen.findByText('Guest content')).toBeInTheDocument();
  });

  it('redirects signed-in users to a safe guarded destination', async () => {
    const router = renderGuardedRoute(
      '/guest-only',
      makeAuth({
        status: 'authenticated',
        user: testUser,
        role: 'user',
        roleStatus: 'ready',
      }),
    );

    expect(await screen.findByText('Home screen')).toBeInTheDocument();
    expect(screen.queryByText('Guest content')).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
  });

  it('redirects signed-in users using a validated next query parameter', async () => {
    const router = renderGuestRoute('/guest-only?next=%2Fabout', signedInAuth());

    expect(await screen.findByText('About screen')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/about');
  });

  it('rejects external next targets and falls back to home', async () => {
    const router = renderGuestRoute('/guest-only?next=https%3A%2F%2Fevil.example', signedInAuth());

    expect(await screen.findByText('Home screen')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
  });
});
