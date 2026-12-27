import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import type * as NotificationsServiceModule from '@/services/notifications.service';
import type * as ProjectsServiceModule from '@/services/projects.service';
import { describe, expect, it, vi } from 'vitest';

import { fetchUnreadNotificationCount } from '@/services/notifications.service';
import { makeAuthUser } from '@/test/profile-fixtures';
import { makeAdminAuth, makeTestAuth, renderRoute } from '@/test/render-route';

vi.mock('@/lib/env', () => ({
  isSupabaseConfigured: true,
  supabaseKeyIssue: false,
  supabaseEnv: { url: 'https://demo.supabase.co', anonKey: 'sb_publishable_demo' },
  appEnv: {
    supabaseUrl: 'https://demo.supabase.co',
    supabaseAnonKey: 'sb_publishable_demo',
    siteUrl: 'http://localhost:5173',
  },
  envIssues: [],
}));

vi.mock('@/lib/supabase', () => ({
  getOptionalSupabaseClient: () => ({}) as never,
}));

vi.mock('@/services/projects.service', async (importOriginal) => {
  const actual = await importOriginal<typeof ProjectsServiceModule>();
  return {
    ...actual,
    fetchCategories: vi.fn(() => Promise.resolve([])),
    fetchPublishedProjects: vi.fn(() =>
      Promise.resolve({ items: [], total: 0, page: 1, pageSize: 6, totalPages: 0 }),
    ),
  };
});

vi.mock('@/services/notifications.service', async (importOriginal) => {
  const actual = await importOriginal<typeof NotificationsServiceModule>();
  return {
    ...actual,
    fetchUnreadNotificationCount: vi.fn().mockResolvedValue(0),
  };
});

function makeSignedInAuth() {
  return makeTestAuth({
    status: 'authenticated',
    user: makeAuthUser(),
    role: 'user',
    roleStatus: 'ready',
  });
}

describe('Header account navigation', () => {
  it('shows guest account links for unauthenticated and unconfigured visitors', () => {
    const first = renderRoute(['/about'], { auth: makeTestAuth() });
    const banner = screen.getByRole('banner');

    expect(within(banner).getByRole('link', { name: /log in/i })).toHaveAttribute('href', '/login');
    expect(within(banner).getByRole('link', { name: /create account/i })).toHaveAttribute(
      'href',
      '/register',
    );
    first.unmount();

    renderRoute(['/about'], { auth: makeTestAuth({ status: 'unconfigured' }) });
    expect(
      within(screen.getByRole('banner')).getByRole('link', { name: /log in/i }),
    ).toHaveAttribute('href', '/login');
  });

  it('does not show guest links while the session is still loading', () => {
    renderRoute(['/about'], { auth: makeTestAuth({ status: 'loading' }) });
    const banner = screen.getByRole('banner');

    expect(within(banner).queryByRole('link', { name: /log in/i })).not.toBeInTheDocument();
    expect(within(banner).queryByRole('link', { name: /create account/i })).not.toBeInTheDocument();
  });

  it('shows account links and signs out authenticated users', async () => {
    const auth = makeSignedInAuth();
    const { router } = renderRoute(['/about'], { auth });
    const banner = screen.getByRole('banner');

    expect(within(banner).getByRole('link', { name: /profile/i })).toHaveAttribute(
      'href',
      '/profile',
    );
    expect(within(banner).getByRole('link', { name: /liked/i })).toHaveAttribute(
      'href',
      '/my-likes',
    );

    fireEvent.click(within(banner).getByRole('button', { name: /sign out/i }));

    await waitFor(() => {
      expect(auth.signOut).toHaveBeenCalledTimes(1);
      expect(router.state.location.pathname).toBe('/');
    });
  });

  it('surfaces sign-out failures without leaving the page', async () => {
    const auth = makeSignedInAuth();
    auth.signOut = vi
      .fn<() => Promise<void>>()
      .mockRejectedValue(new Error('We could not sign you out. Please try again.'));
    const { router } = renderRoute(['/about'], { auth });

    fireEvent.click(within(screen.getByRole('banner')).getByRole('button', { name: /sign out/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'We could not sign you out. Please try again.',
    );
    expect(router.state.location.pathname).toBe('/about');
  });

  it('includes account actions in the mobile menu', () => {
    renderRoute(['/about'], { auth: makeSignedInAuth() });

    fireEvent.click(screen.getByRole('button', { name: /open navigation menu/i }));
    const mobileNav = document.getElementById('mobile-navigation');
    expect(mobileNav).not.toBeNull();
    const mobile = within(mobileNav as HTMLElement);

    expect(mobile.getByText('owner@example.com')).toBeInTheDocument();
    expect(mobile.getByRole('link', { name: /your profile/i })).toHaveAttribute('href', '/profile');
    expect(mobile.getByRole('link', { name: /liked projects/i })).toHaveAttribute(
      'href',
      '/my-likes',
    );
    expect(mobile.getByRole('button', { name: /sign out/i })).toBeInTheDocument();
  });

  it('shows admin navigation with an unread notification badge for administrators', async () => {
    vi.mocked(fetchUnreadNotificationCount).mockResolvedValueOnce(4);
    renderRoute(['/about'], { auth: makeAdminAuth() });
    const banner = screen.getByRole('banner');

    const adminLink = await within(banner).findByRole('link', { name: /admin/i });
    expect(adminLink).toHaveAttribute('href', '/admin');
    expect(await within(adminLink).findByLabelText('4 unread notifications')).toHaveTextContent(
      '4',
    );
    expect(within(banner).getByRole('link', { name: /profile/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /open navigation menu/i }));
    const mobile = within(document.getElementById('mobile-navigation') as HTMLElement);
    expect(mobile.getByRole('link', { name: /admin dashboard/i })).toHaveAttribute(
      'href',
      '/admin',
    );
    expect(mobile.getByLabelText('4 unread notifications')).toHaveTextContent('4');
  });

  it('shows guest account actions in the mobile menu and closes on navigation', () => {
    renderRoute(['/about'], { auth: makeTestAuth() });

    fireEvent.click(screen.getByRole('button', { name: /open navigation menu/i }));
    const mobile = within(document.getElementById('mobile-navigation') as HTMLElement);

    const loginLink = mobile.getByRole('link', { name: /log in/i });
    expect(loginLink).toHaveAttribute('href', '/login');
    expect(mobile.getByRole('link', { name: /create account/i })).toHaveAttribute(
      'href',
      '/register',
    );

    fireEvent.click(loginLink);
    expect(document.getElementById('mobile-navigation')).not.toBeInTheDocument();
  });
});
