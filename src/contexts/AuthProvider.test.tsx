import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';

import { AuthProvider } from '@/contexts/AuthProvider';
import { useAuth } from '@/hooks/useAuth';
import type { Database } from '@/types/database';
import type { UserRole } from '@/types/auth';

type AuthChangeCallback = (event: string, session: Session | null) => void;

interface FakeClientOptions {
  session?: Session | null;
  role?: UserRole | null;
  roleError?: boolean;
}

function makeSession(userId = 'user-1'): Session {
  return { user: { id: userId } } as Session;
}

function createFakeClient({
  session: initialSession = null,
  role = 'user',
  roleError = false,
}: FakeClientOptions = {}) {
  let authCallback: AuthChangeCallback | null = null;

  const maybeSingle = vi.fn(() =>
    Promise.resolve(
      roleError
        ? { data: null, error: { message: 'database unavailable' } }
        : { data: role === null ? null : { role }, error: null },
    ),
  );
  const query = {
    select: vi.fn(() => query),
    eq: vi.fn(() => query),
    maybeSingle,
  };
  const from = vi.fn(() => query);

  const auth = {
    getSession: vi.fn(() => Promise.resolve({ data: { session: initialSession }, error: null })),
    onAuthStateChange: vi.fn((callback: AuthChangeCallback) => {
      authCallback = callback;
      return { data: { subscription: { unsubscribe: vi.fn() } } };
    }),
    signOut: vi.fn(() => Promise.resolve({ error: null })),
  };

  const client = { auth, from } as unknown as SupabaseClient<Database>;

  return {
    client,
    auth,
    from,
    query,
    emit(event: string, session: Session | null) {
      authCallback?.(event, session);
    },
  };
}

function AuthProbe() {
  const auth = useAuth();

  return (
    <div>
      <output data-testid="auth-state">
        {`${auth.status}|${auth.roleStatus}|${auth.role ?? 'none'}|${auth.isAdmin}`}
      </output>
      <output data-testid="auth-user">{auth.user?.id ?? 'none'}</output>
      <output data-testid="auth-error">{auth.error ?? ''}</output>
      <button type="button" onClick={() => void auth.signOut()}>
        Sign out
      </button>
      <button type="button" onClick={() => void auth.refreshRole()}>
        Refresh role
      </button>
    </div>
  );
}

function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
}

function renderAuthProvider(
  client: SupabaseClient<Database> | null,
  queryClient: QueryClient = createTestQueryClient(),
) {
  return {
    ...render(
      <QueryClientProvider client={queryClient}>
        <AuthProvider client={client}>
          <AuthProbe />
        </AuthProvider>
      </QueryClientProvider>,
    ),
    queryClient,
  };
}

describe('AuthProvider', () => {
  it('stays unconfigured when no Supabase client is available', () => {
    renderAuthProvider(null);

    expect(screen.getByTestId('auth-state')).toHaveTextContent('unconfigured|idle|none|false');
    expect(screen.getByTestId('auth-user')).toHaveTextContent('none');
  });

  it('resolves to unauthenticated when there is no stored session', async () => {
    const fake = createFakeClient();
    renderAuthProvider(fake.client);

    expect(await screen.findByText('unauthenticated|idle|none|false')).toBeInTheDocument();
    expect(fake.from).not.toHaveBeenCalled();
  });

  it('loads an administrator role from user_roles after restoring a session', async () => {
    const fake = createFakeClient({ session: makeSession('admin-1'), role: 'admin' });
    renderAuthProvider(fake.client);

    expect(await screen.findByText('authenticated|ready|admin|true')).toBeInTheDocument();
    expect(screen.getByTestId('auth-user')).toHaveTextContent('admin-1');
    expect(fake.from).toHaveBeenCalledWith('user_roles');
    expect(fake.query.eq).toHaveBeenCalledWith('user_id', 'admin-1');
  });

  it('treats a signed-in user without a role row as a regular user', async () => {
    const fake = createFakeClient({ session: makeSession('member-1'), role: null });
    renderAuthProvider(fake.client);

    expect(await screen.findByText('authenticated|ready|user|false')).toBeInTheDocument();
  });

  it('fails closed when the database role cannot be loaded', async () => {
    const fake = createFakeClient({ session: makeSession('member-2'), roleError: true });
    renderAuthProvider(fake.client);

    expect(await screen.findByText('authenticated|error|none|false')).toBeInTheDocument();
    expect(screen.getByTestId('auth-error')).toHaveTextContent('Unable to load your role.');
  });

  it('follows sign-in and sign-out events and exposes signOut', async () => {
    const fake = createFakeClient({ role: 'user' });
    renderAuthProvider(fake.client);

    expect(await screen.findByText('unauthenticated|idle|none|false')).toBeInTheDocument();

    await act(async () => {
      fake.emit('SIGNED_IN', makeSession('member-3'));
      await new Promise((resolve) => window.setTimeout(resolve, 0));
    });

    expect(screen.getByTestId('auth-state')).toHaveTextContent('authenticated|ready|user|false');
    expect(screen.getByTestId('auth-user')).toHaveTextContent('member-3');

    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));

    expect(await screen.findByText('unauthenticated|idle|none|false')).toBeInTheDocument();
    expect(fake.auth.signOut).toHaveBeenCalledTimes(1);
  });

  it('re-reads the role on refresh', async () => {
    const fake = createFakeClient({ session: makeSession('member-4'), role: 'user' });
    renderAuthProvider(fake.client);

    expect(await screen.findByText('authenticated|ready|user|false')).toBeInTheDocument();

    fake.query.maybeSingle.mockResolvedValueOnce({ data: { role: 'admin' }, error: null });
    fireEvent.click(screen.getByRole('button', { name: 'Refresh role' }));

    expect(await screen.findByText('authenticated|ready|admin|true')).toBeInTheDocument();
  });

  it('clears cached queries when signing out', async () => {
    const fake = createFakeClient({ session: makeSession('member-5'), role: 'user' });
    const { queryClient } = renderAuthProvider(fake.client);

    expect(await screen.findByText('authenticated|ready|user|false')).toBeInTheDocument();
    queryClient.setQueryData(['profile', 'member-5'], { username: 'member_5' });
    expect(queryClient.getQueryCache().getAll()).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));

    expect(await screen.findByText('unauthenticated|idle|none|false')).toBeInTheDocument();
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
  });

  it('clears the previous account cache when switching users', async () => {
    const fake = createFakeClient({ session: makeSession('member-6'), role: 'user' });
    const { queryClient } = renderAuthProvider(fake.client);

    expect(await screen.findByText('authenticated|ready|user|false')).toBeInTheDocument();
    queryClient.setQueryData(['profile', 'member-6'], { username: 'member_6' });

    await act(async () => {
      fake.emit('SIGNED_IN', makeSession('member-7'));
      await new Promise((resolve) => window.setTimeout(resolve, 0));
    });

    expect(await screen.findByText('authenticated|ready|user|false')).toBeInTheDocument();
    expect(screen.getByTestId('auth-user')).toHaveTextContent('member-7');
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
  });

  it('keeps cached data when Supabase re-emits the same signed-in user', async () => {
    const fake = createFakeClient({ session: makeSession('member-8'), role: 'user' });
    const { queryClient } = renderAuthProvider(fake.client);

    expect(await screen.findByText('authenticated|ready|user|false')).toBeInTheDocument();
    queryClient.setQueryData(['profile', 'member-8'], { username: 'member_8' });

    await act(async () => {
      fake.emit('TOKEN_REFRESHED', makeSession('member-8'));
      await new Promise((resolve) => window.setTimeout(resolve, 0));
    });

    expect(screen.getByTestId('auth-user')).toHaveTextContent('member-8');
    expect(queryClient.getQueryCache().getAll()).toHaveLength(1);
  });
});
