import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { User } from '@supabase/supabase-js';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { vi } from 'vitest';

import { AuthContext } from '@/contexts/auth-context';
import { appRoutes } from '@/routes/routes';
import type { AuthContextValue } from '@/types/auth';

export function makeTestAuth(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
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

export function makeAdminAuth(): AuthContextValue {
  return makeTestAuth({
    status: 'authenticated',
    user: { id: 'admin-1' } as User,
    role: 'admin',
    roleStatus: 'ready',
    isAdmin: true,
  });
}

interface RenderRouteOptions {
  auth?: AuthContextValue;
  queryClient?: QueryClient;
}

/** Renders the real route tree with an explicit auth context and query client. */
export function renderRoute(initialEntries: string[], options: RenderRouteOptions = {}) {
  const queryClient =
    options.queryClient ??
    new QueryClient({
      defaultOptions: {
        queries: {
          retry: false,
          retryDelay: 0,
          staleTime: 0,
          gcTime: Infinity,
        },
        mutations: {
          retry: false,
        },
      },
    });

  const router = createMemoryRouter(appRoutes, { initialEntries });

  const utils = render(
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider value={options.auth ?? makeTestAuth()}>
        <RouterProvider router={router} />
      </AuthContext.Provider>
    </QueryClientProvider>,
  );

  return { ...utils, router, queryClient };
}
