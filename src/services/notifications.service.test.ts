import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';

import {
  fetchNotifications,
  fetchUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
} from '@/services/notifications.service';
import type { Database } from '@/types/database';
import {
  createFakeQueryClient,
  type FakeQueryOperation,
  type FakeQueryResult,
} from '@/test/fake-supabase';

function methodArgs(operations: FakeQueryOperation[], method: string) {
  return operations.find((operation) => operation.method === method)?.args;
}

function rawNotification(overrides: Record<string, unknown> = {}) {
  return {
    id: 'notification-1',
    recipient_id: 'admin-1',
    actor_id: 'user-1',
    project_id: 'project-1',
    like_id: 'like-1',
    type: 'project_like',
    message: 'owner_one liked your project Atlas Notes.',
    is_read: false,
    created_at: '2026-04-03T11:15:00Z',
    project: { slug: 'atlas-notes', title: 'Atlas Notes', status: 'published' },
    ...overrides,
  };
}

describe('notifications.service', () => {
  it('fetches the recipient notification history with project details', async () => {
    const resolver = vi.fn((table: string, operations: FakeQueryOperation[]): FakeQueryResult => {
      expect(table).toBe('notifications');
      expect(methodArgs(operations, 'eq')).toEqual(['recipient_id', 'admin-1']);
      expect(methodArgs(operations, 'limit')).toEqual([25]);
      return {
        data: [
          rawNotification(),
          rawNotification({
            id: 'notification-2',
            project_id: null,
            project: null,
            is_read: true,
            message: 'owner_one liked your project Deleted Project.',
          }),
          rawNotification({
            id: 'notification-3',
            project: [{ slug: 'array-join', title: 'Array Join', status: null }],
          }),
        ],
        error: null,
      };
    });
    const fake = createFakeQueryClient(resolver);

    const notifications = await fetchNotifications(fake.client, 'admin-1', 25);

    expect(notifications[0]).toEqual({
      id: 'notification-1',
      recipientId: 'admin-1',
      actorId: 'user-1',
      projectId: 'project-1',
      project: { slug: 'atlas-notes', title: 'Atlas Notes', status: 'published' },
      likeId: 'like-1',
      type: 'project_like',
      message: 'owner_one liked your project Atlas Notes.',
      isRead: false,
      createdAt: '2026-04-03T11:15:00Z',
    });
    expect(notifications[1]).toMatchObject({ project: null, isRead: true });
    expect(notifications[2]?.project).toEqual({
      slug: 'array-join',
      title: 'Array Join',
      status: 'draft',
    });
  });

  it('clamps notification limits and maps load errors', async () => {
    const resolver = vi.fn((_table: string, operations: FakeQueryOperation[]): FakeQueryResult => {
      expect(methodArgs(operations, 'limit')).toEqual([200]);
      return { data: null, error: { message: 'relation "public.notifications" does not exist' } };
    });
    const fake = createFakeQueryClient(resolver);

    await expect(fetchNotifications(fake.client, 'admin-1', 9999)).rejects.toMatchObject({
      code: 'load-failed',
      message: 'We couldn’t load notifications. Please try again.',
    });
  });

  it('counts unread notifications for the recipient only', async () => {
    const resolver = vi.fn((_table: string, operations: FakeQueryOperation[]): FakeQueryResult => {
      expect(operations.filter((operation) => operation.method === 'eq')).toEqual([
        { method: 'eq', args: ['recipient_id', 'admin-1'] },
        { method: 'eq', args: ['is_read', false] },
      ]);
      expect(methodArgs(operations, 'select')).toEqual(['id', { count: 'exact', head: true }]);
      return { data: null, error: null, count: 3 };
    });
    const fake = createFakeQueryClient(resolver);

    await expect(fetchUnreadNotificationCount(fake.client, 'admin-1')).resolves.toBe(3);
  });

  it('falls back to zero when unread count metadata is unavailable or errors', async () => {
    const fakeZero = createFakeQueryClient(() => ({ data: null, error: null, count: null }));
    await expect(fetchUnreadNotificationCount(fakeZero.client, 'admin-1')).resolves.toBe(0);

    const fakeError = createFakeQueryClient(() => ({
      data: null,
      error: { message: 'offline' },
    }));
    await expect(fetchUnreadNotificationCount(fakeError.client, 'admin-1')).rejects.toMatchObject({
      code: 'load-failed',
      message: 'We couldn’t load your unread notifications. Please try again.',
    });
  });

  it('marks one notification read through the trusted RPC', async () => {
    const rpc = vi
      .fn()
      .mockResolvedValueOnce({ data: true, error: null })
      .mockResolvedValueOnce({ data: false, error: null });
    const client = { rpc } as unknown as SupabaseClient<Database>;

    await expect(markNotificationRead(client, 'notification-1')).resolves.toBe(true);
    expect(rpc).toHaveBeenCalledWith('mark_notification_read', {
      p_notification_id: 'notification-1',
    });
    await expect(markNotificationRead(client, 'notification-2')).resolves.toBe(false);
  });

  it('marks all notifications read and returns the updated row count', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: 4, error: null });
    const client = { rpc } as unknown as SupabaseClient<Database>;

    await expect(markAllNotificationsRead(client)).resolves.toBe(4);
    expect(rpc).toHaveBeenCalledWith('mark_all_notifications_read');
  });

  it('maps RPC errors to safe messages and defaults bad counts to zero', async () => {
    const rpc = vi
      .fn()
      .mockResolvedValueOnce({ data: null, error: { code: '28000', message: 'raw auth detail' } })
      .mockResolvedValueOnce({ data: null, error: { code: 'XX000', message: 'raw db detail' } })
      .mockResolvedValueOnce({ data: 'not-a-number', error: null });
    const client = { rpc } as unknown as SupabaseClient<Database>;

    await expect(markNotificationRead(client, 'n1')).rejects.toMatchObject({
      code: 'action-failed',
      message: 'Your session has expired. Sign in again.',
    });
    await expect(markAllNotificationsRead(client)).rejects.toMatchObject({
      code: 'action-failed',
      message: 'We couldn’t update your notifications. Please try again.',
    });
    await expect(markAllNotificationsRead(client)).resolves.toBe(0);
  });
});
