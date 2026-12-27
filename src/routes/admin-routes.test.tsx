import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { makeAuthUser } from '@/test/profile-fixtures';
import { makeTestAuth, renderRoute } from '@/test/render-route';

vi.mock('@/lib/env', () => ({
  isSupabaseConfigured: false,
  supabaseKeyIssue: false,
  supabaseEnv: null,
  appEnv: null,
  envIssues: ['VITE_SUPABASE_URL is missing.', 'VITE_SUPABASE_ANON_KEY is missing.'],
}));

describe('admin route protection', () => {
  it('redirects unauthenticated visitors from /admin to login', async () => {
    const { router } = renderRoute(['/admin']);

    expect(
      await screen.findByRole('heading', { level: 1, name: /log in to projecthub\./i }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    expect(screen.queryByRole('heading', { name: /control room/i })).not.toBeInTheDocument();
  });

  it('fails closed with the forbidden page for signed-in non-admins', async () => {
    renderRoute(['/admin/projects'], {
      auth: makeTestAuth({
        status: 'authenticated',
        user: makeAuthUser(),
        role: 'user',
        roleStatus: 'ready',
      }),
    });

    expect(
      await screen.findByRole('heading', { name: /this area is for the site owner/i }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /all projects/i })).not.toBeInTheDocument();
  });
});
