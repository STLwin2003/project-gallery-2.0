import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import type * as NotificationsServiceModule from '@/services/notifications.service';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AdminDataError } from '@/services/admin-error';
import {
  fetchNotifications,
  fetchUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
} from '@/services/notifications.service';
import { makeAdminAuth, renderRoute } from '@/test/render-route';
import { makeAppNotification } from '@/test/admin-fixtures';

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

vi.mock('@/services/notifications.service', async (importOriginal) => {
  const actual = await importOriginal<typeof NotificationsServiceModule>();
  return {
    ...actual,
    fetchNotifications: vi.fn(),
    fetchUnreadNotificationCount: vi.fn(),
    markNotificationRead: vi.fn(),
    markAllNotificationsRead: vi.fn(),
  };
});

const fetchNotificationsMock = vi.mocked(fetchNotifications);
const unreadCountMock = vi.mocked(fetchUnreadNotificationCount);
const markReadMock = vi.mocked(markNotificationRead);
const markAllMock = vi.mocked(markAllNotificationsRead);

const unreadNotification = makeAppNotification({
  id: 'n1',
  message: 'alice liked your project Atlas Notes.',
  isRead: false,
  createdAt: '2026-04-03T11:15:00Z',
});
const readDeletedProjectNotification = makeAppNotification({
  id: 'n2',
  recipientId: 'admin-1',
  message: 'bob liked your project Deleted Project.',
  isRead: true,
  projectId: null,
  project: null,
  likeId: null,
  createdAt: '2026-04-01T09:00:00Z',
});

beforeEach(() => {
  fetchNotificationsMock.mockReset();
  unreadCountMock.mockReset();
  markReadMock.mockReset();
  markAllMock.mockReset();
  fetchNotificationsMock.mockResolvedValue([unreadNotification, readDeletedProjectNotification]);
  unreadCountMock.mockResolvedValue(1);
  markReadMock.mockResolvedValue(true);
  markAllMock.mockResolvedValue(1);
});

describe('AdminNotificationsPage', () => {
  it('shows notification history, unread state, project links, and deleted-project snapshots', async () => {
    renderRoute(['/admin/notifications'], { auth: makeAdminAuth() });

    expect(
      await screen.findByRole('heading', { level: 1, name: /notifications & activity\./i }),
    ).toBeInTheDocument();
    expect(document.title).toBe('Notifications — ProjectHub');
    expect(await screen.findByText('alice liked your project Atlas Notes.')).toBeInTheDocument();
    expect(screen.getByText('bob liked your project Deleted Project.')).toBeInTheDocument();
    const history = screen.getByRole('list', { name: 'Notification history' });
    expect(within(history).getByText('Unread')).toBeInTheDocument();
    expect(screen.getByText('1 unread notification')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /view atlas notes/i })).toHaveAttribute(
      'href',
      '/projects/atlas-notes',
    );
    expect(screen.getByText('Project no longer available')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /mark all as read/i })).toBeEnabled();
  });

  it('filters to unread notifications and back to all', async () => {
    renderRoute(['/admin/notifications'], { auth: makeAdminAuth() });
    await screen.findByText('alice liked your project Atlas Notes.');

    fireEvent.click(screen.getByRole('button', { name: /^unread/i }));

    expect(screen.getByText('alice liked your project Atlas Notes.')).toBeInTheDocument();
    expect(screen.queryByText('bob liked your project Deleted Project.')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^all/i }));
    expect(screen.getByText('bob liked your project Deleted Project.')).toBeInTheDocument();
  });

  it('marks one notification as read through the service', async () => {
    renderRoute(['/admin/notifications'], { auth: makeAdminAuth() });
    await screen.findByText('alice liked your project Atlas Notes.');

    fireEvent.click(screen.getByRole('button', { name: /mark as read/i }));

    await waitFor(() => {
      expect(markReadMock).toHaveBeenCalledWith(expect.anything(), 'n1');
    });
  });

  it('marks all notifications as read and reports the updated count', async () => {
    markAllMock.mockResolvedValue(2);
    renderRoute(['/admin/notifications'], { auth: makeAdminAuth() });
    await screen.findByText('alice liked your project Atlas Notes.');

    fireEvent.click(screen.getByRole('button', { name: /mark all as read/i }));

    await waitFor(() => {
      expect(markAllMock).toHaveBeenCalledWith(expect.anything());
    });
    expect(await screen.findByText('2 notifications marked as read.')).toBeInTheDocument();
  });

  it('surfaces safe action errors and keeps the history visible', async () => {
    markReadMock.mockRejectedValue(
      new AdminDataError(
        'action-failed',
        'We couldn’t update your notifications. Please try again.',
      ),
    );
    renderRoute(['/admin/notifications'], { auth: makeAdminAuth() });
    await screen.findByText('alice liked your project Atlas Notes.');

    fireEvent.click(screen.getByRole('button', { name: /mark as read/i }));

    expect(
      await screen.findByText('We couldn’t update your notifications. Please try again.'),
    ).toBeInTheDocument();
    expect(screen.getByText('alice liked your project Atlas Notes.')).toBeInTheDocument();
  });

  it('shows an empty unread state with a way back to all history', async () => {
    fetchNotificationsMock.mockResolvedValue([readDeletedProjectNotification]);
    unreadCountMock.mockResolvedValue(0);
    renderRoute(['/admin/notifications'], { auth: makeAdminAuth() });
    await screen.findByText('bob liked your project Deleted Project.');

    expect(screen.getByRole('button', { name: /mark all as read/i })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: /^unread/i }));

    expect(
      await screen.findByRole('heading', { level: 2, name: /no unread notifications/i }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /view all notifications/i }));
    expect(screen.getByText('bob liked your project Deleted Project.')).toBeInTheDocument();
  });

  it('shows a recoverable error when history cannot load', async () => {
    fetchNotificationsMock.mockRejectedValue(
      new AdminDataError('load-failed', 'We couldn’t load notifications. Please try again.'),
    );
    renderRoute(['/admin/notifications'], { auth: makeAdminAuth() });

    expect(
      await screen.findByRole(
        'heading',
        { level: 2, name: /we couldn’t load notifications/i },
        { timeout: 3000 },
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
  });
});
