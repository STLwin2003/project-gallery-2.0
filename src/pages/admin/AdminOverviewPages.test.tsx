import { fireEvent, screen, within } from '@testing-library/react';
import type * as AdminOverviewServiceModule from '@/services/admin-overview.service';
import type * as NotificationsServiceModule from '@/services/notifications.service';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AdminDataError } from '@/services/admin-error';
import { fetchAdminOverview } from '@/services/admin-overview.service';
import { fetchNotifications, fetchUnreadNotificationCount } from '@/services/notifications.service';
import { makeAdminOverview, makeAppNotification } from '@/test/admin-fixtures';
import { makeAdminAuth, renderRoute } from '@/test/render-route';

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

vi.mock('@/services/admin-overview.service', async (importOriginal) => {
  const actual = await importOriginal<typeof AdminOverviewServiceModule>();
  return { ...actual, fetchAdminOverview: vi.fn() };
});

vi.mock('@/services/notifications.service', async (importOriginal) => {
  const actual = await importOriginal<typeof NotificationsServiceModule>();
  return {
    ...actual,
    fetchNotifications: vi.fn(),
    fetchUnreadNotificationCount: vi.fn(),
  };
});

const fetchOverviewMock = vi.mocked(fetchAdminOverview);
const fetchNotificationsMock = vi.mocked(fetchNotifications);
const unreadCountMock = vi.mocked(fetchUnreadNotificationCount);

beforeEach(() => {
  fetchOverviewMock.mockReset();
  fetchNotificationsMock.mockReset();
  unreadCountMock.mockReset();
  fetchOverviewMock.mockResolvedValue(makeAdminOverview());
  fetchNotificationsMock.mockResolvedValue([
    makeAppNotification({ id: 'n1', message: 'alice liked your project Atlas Notes.' }),
  ]);
  unreadCountMock.mockResolvedValue(3);
});

describe('AdminDashboardPage', () => {
  it('shows metrics, most-liked projects, recent notifications, and quick links', async () => {
    renderRoute(['/admin'], { auth: makeAdminAuth() });

    expect(
      await screen.findByRole('heading', { level: 1, name: /control room\./i }),
    ).toBeInTheDocument();
    expect(document.title).toBe('Admin overview — ProjectHub');
    expect(await screen.findByText('Total projects')).toBeInTheDocument();
    expect(screen.getByText('Published')).toBeInTheDocument();
    expect(screen.getByText('Drafts')).toBeInTheDocument();
    expect(screen.getByText('Registered users')).toBeInTheDocument();
    expect(screen.getByText('Total likes')).toBeInTheDocument();
    expect(
      screen.getByText(/1 featured · 0 archived · 3 unread notifications/i),
    ).toBeInTheDocument();

    const mostLiked = screen.getByRole('region', { name: /most-liked projects/i });
    expect(within(mostLiked).getByRole('link', { name: 'Atlas Notes' })).toHaveAttribute(
      'href',
      '/projects/atlas-notes',
    );
    expect(within(mostLiked).getByText('7')).toBeInTheDocument();

    const recent = screen.getByRole('region', { name: /recent notifications/i });
    expect(
      await within(recent).findByText('alice liked your project Atlas Notes.'),
    ).toBeInTheDocument();
    expect(within(recent).getByRole('link', { name: /related project/i })).toHaveAttribute(
      'href',
      '/projects/atlas-notes',
    );

    const quickLinks = screen.getByRole('region', { name: /quick links/i });
    expect(within(quickLinks).getByRole('link', { name: /new project/i })).toHaveAttribute(
      'href',
      '/admin/projects/new',
    );
    expect(within(quickLinks).getByRole('link', { name: /analytics/i })).toHaveAttribute(
      'href',
      '/admin/analytics',
    );

    const adminNav = screen.getByRole('navigation', { name: 'Administrator' });
    expect(within(adminNav).getByRole('link', { name: /projects/i })).toHaveAttribute(
      'href',
      '/admin/projects',
    );
    expect(within(adminNav).getByRole('link', { name: /categories/i })).toHaveAttribute(
      'href',
      '/admin/categories',
    );
    expect(await within(adminNav).findByLabelText('3 unread notifications')).toHaveTextContent('3');
  });

  it('opens and closes the mobile administrator menu', async () => {
    renderRoute(['/admin'], { auth: makeAdminAuth() });
    await screen.findByRole('heading', { level: 1, name: /control room\./i });

    const toggle = screen.getByRole('button', { name: /open administrator menu/i });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(toggle);

    const mobileNav = screen.getByRole('navigation', { name: 'Administrator mobile' });
    expect(within(mobileNav).getByRole('link', { name: /overview/i })).toHaveAttribute(
      'href',
      '/admin',
    );
    expect(screen.getByRole('button', { name: /close administrator menu/i })).toHaveAttribute(
      'aria-expanded',
      'true',
    );

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(
      screen.queryByRole('navigation', { name: 'Administrator mobile' }),
    ).not.toBeInTheDocument();
  });

  it('shows a recoverable dashboard error state', async () => {
    fetchOverviewMock.mockRejectedValue(
      new AdminDataError('load-failed', 'We couldn’t load dashboard data. Please try again.'),
    );
    renderRoute(['/admin'], { auth: makeAdminAuth() });

    expect(
      await screen.findByRole(
        'heading',
        { level: 2, name: /we couldn’t load the dashboard/i },
        { timeout: 3000 },
      ),
    ).toBeInTheDocument();
    fetchOverviewMock.mockResolvedValueOnce(makeAdminOverview());
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(await screen.findByText('Total projects')).toBeInTheDocument();
  });
});

describe('AdminAnalyticsPage', () => {
  it('renders summary metrics, charts, monthly activity, and most-liked rankings', async () => {
    renderRoute(['/admin/analytics'], { auth: makeAdminAuth() });

    expect(
      await screen.findByRole('heading', { level: 1, name: /portfolio analytics\./i }),
    ).toBeInTheDocument();
    expect(document.title).toBe('Analytics — ProjectHub');
    expect(await screen.findByText('Total projects')).toBeInTheDocument();
    expect(screen.getByText(/1 draft · 0 archived · 1 featured/i)).toBeInTheDocument();

    const statusPanel = screen.getByRole('region', { name: /projects by status/i });
    expect(within(statusPanel).getByText('Published')).toBeInTheDocument();
    expect(within(statusPanel).getByText('Draft')).toBeInTheDocument();
    expect(within(statusPanel).getByText('Archived')).toBeInTheDocument();
    expect(within(statusPanel).getAllByText('1 · 50%')).toHaveLength(2);

    const categoryPanel = screen.getByRole('region', { name: /projects by category/i });
    expect(within(categoryPanel).getByText('Web Apps')).toBeInTheDocument();
    expect(within(categoryPanel).getByText('Uncategorized')).toBeInTheDocument();

    const likesPanel = screen.getByRole('region', { name: /likes activity/i });
    expect(
      within(likesPanel).getByRole('img', { name: /Mar 2026: 3, Apr 2026: 5/i }),
    ).toBeInTheDocument();
    expect(within(likesPanel).getByText(/Mar 2026:/i)).toBeInTheDocument();

    const ranking = screen.getByRole('region', { name: /most-liked projects/i });
    const rows = within(ranking).getAllByRole('row');
    expect(rows).toHaveLength(3);
    expect(within(rows[1]!).getByRole('link', { name: 'Atlas Notes' })).toHaveAttribute(
      'href',
      '/projects/atlas-notes',
    );
    expect(within(rows[1]!).getByText('Published')).toBeInTheDocument();
  });

  it('shows a recoverable analytics error state', async () => {
    fetchOverviewMock.mockRejectedValue(
      new AdminDataError('load-failed', 'We couldn’t load dashboard data. Please try again.'),
    );
    renderRoute(['/admin/analytics'], { auth: makeAdminAuth() });

    expect(
      await screen.findByRole(
        'heading',
        { level: 2, name: /we couldn’t load analytics/i },
        { timeout: 3000 },
      ),
    ).toBeInTheDocument();
  });
});
