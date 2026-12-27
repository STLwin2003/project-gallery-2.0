import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { getOptionalSupabaseClient } from '@/lib/supabase';
import { AdminDataError } from '@/services/admin-error';
import {
  fetchNotifications,
  fetchUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
} from '@/services/notifications.service';
import type { AppNotification } from '@/types/notification';

export const notificationQueryKeys = {
  all: ['notifications'] as const,
  list: (userId: string) => [...notificationQueryKeys.all, 'list', userId] as const,
  unreadCount: (userId: string) => [...notificationQueryKeys.all, 'unread', userId] as const,
};

function getNotificationClientOrThrow() {
  const client = getOptionalSupabaseClient();
  if (!client) {
    throw new AdminDataError(
      'not-configured',
      'Notifications aren’t connected yet. Add your Supabase URL and public key to .env.local and restart the dev server.',
    );
  }
  return client;
}

function shouldRetry(failureCount: number, error: Error): boolean {
  if (error instanceof AdminDataError && error.code === 'not-configured') return false;
  return failureCount < 1;
}

export function useNotifications(userId: string, enabled = true) {
  return useQuery({
    queryKey: notificationQueryKeys.list(userId),
    queryFn: () => fetchNotifications(getNotificationClientOrThrow(), userId),
    enabled: Boolean(userId) && enabled,
    retry: shouldRetry,
  });
}

export function useUnreadNotificationCount(userId: string, enabled = true) {
  return useQuery({
    queryKey: notificationQueryKeys.unreadCount(userId),
    queryFn: () => fetchUnreadNotificationCount(getNotificationClientOrThrow(), userId),
    enabled: Boolean(userId) && enabled,
    retry: shouldRetry,
  });
}

export function useMarkNotificationRead(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (notificationId: string) =>
      markNotificationRead(getNotificationClientOrThrow(), notificationId),
    onSuccess: (_result, notificationId) => {
      queryClient.setQueryData<AppNotification[]>(notificationQueryKeys.list(userId), (current) =>
        current?.map((notification) =>
          notification.id === notificationId ? { ...notification, isRead: true } : notification,
        ),
      );
      queryClient.setQueryData<number>(notificationQueryKeys.unreadCount(userId), (current) =>
        Math.max(0, (current ?? 1) - 1),
      );
      void queryClient.invalidateQueries({ queryKey: notificationQueryKeys.list(userId) });
      void queryClient.invalidateQueries({ queryKey: notificationQueryKeys.unreadCount(userId) });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
    },
  });
}

export function useMarkAllNotificationsRead(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => markAllNotificationsRead(getNotificationClientOrThrow()),
    onSuccess: () => {
      queryClient.setQueryData<AppNotification[]>(notificationQueryKeys.list(userId), (current) =>
        current?.map((notification) => ({ ...notification, isRead: true })),
      );
      queryClient.setQueryData<number>(notificationQueryKeys.unreadCount(userId), 0);
      void queryClient.invalidateQueries({ queryKey: notificationQueryKeys.list(userId) });
      void queryClient.invalidateQueries({ queryKey: notificationQueryKeys.unreadCount(userId) });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
    },
  });
}

/**
 * Subscribes to Postgres changes for the signed-in admin's notification rows.
 * Realtime respects the table's RLS policy, and the recipient filter keeps
 * channel traffic minimal. Any event invalidates notification queries.
 */
export function useNotificationRealtime(userId: string, enabled = true) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!userId || !enabled) return;
    const client = getOptionalSupabaseClient();
    if (!client || typeof client.channel !== 'function') return;

    const channel = client
      .channel(`admin-notifications:${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `recipient_id=eq.${userId}`,
        },
        () => {
          void queryClient.invalidateQueries({ queryKey: notificationQueryKeys.all });
        },
      )
      .subscribe();

    return () => {
      if (typeof client.removeChannel === 'function') {
        void client.removeChannel(channel);
      }
    };
  }, [enabled, queryClient, userId]);
}
