import type { SupabaseClient } from '@supabase/supabase-js';

import { AdminDataError } from '@/services/admin-error';
import type { Database } from '@/types/database';
import type { AppNotification, NotificationProjectRef } from '@/types/notification';
import type { ProjectStatus } from '@/types/project';

type NotificationClient = SupabaseClient<Database>;

interface RawNotificationProject {
  slug: string;
  title: string;
  status: string | null;
}

interface RawNotificationRow {
  id: string;
  recipient_id: string;
  actor_id: string | null;
  project_id: string | null;
  like_id: string | null;
  type: string;
  message: string;
  is_read: boolean;
  created_at: string;
  project: RawNotificationProject | RawNotificationProject[] | null;
}

const NOTIFICATION_SELECT =
  'id, recipient_id, actor_id, project_id, like_id, type, message, is_read, created_at, project:projects(slug, title, status)';

function normalizeStatus(value: string | null | undefined): ProjectStatus {
  if (value === 'published' || value === 'archived') return value;
  return 'draft';
}

function mapProjectRef(
  raw: RawNotificationProject | RawNotificationProject[] | null | undefined,
): NotificationProjectRef | null {
  const project = Array.isArray(raw) ? raw[0] : raw;
  if (!project) return null;
  return {
    slug: project.slug,
    title: project.title,
    status: normalizeStatus(project.status),
  };
}

function mapNotification(row: RawNotificationRow): AppNotification {
  return {
    id: row.id,
    recipientId: row.recipient_id,
    actorId: row.actor_id,
    projectId: row.project_id,
    project: mapProjectRef(row.project),
    likeId: row.like_id,
    type: row.type,
    message: row.message,
    isRead: row.is_read,
    createdAt: row.created_at,
  };
}

/** Fetches the signed-in admin's notification history (RLS enforces recipient). */
export async function fetchNotifications(
  client: NotificationClient,
  userId: string,
  limit = 100,
): Promise<AppNotification[]> {
  const safeLimit = Number.isFinite(limit) ? Math.min(200, Math.max(1, Math.floor(limit))) : 100;
  const { data, error } = await client
    .from('notifications')
    .select(NOTIFICATION_SELECT)
    .eq('recipient_id', userId)
    .order('created_at', { ascending: false })
    .limit(safeLimit)
    .overrideTypes<RawNotificationRow[], { merge: false }>();

  if (error) {
    throw new AdminDataError('load-failed', 'We couldn’t load notifications. Please try again.');
  }
  return (data ?? []).map(mapNotification);
}

export async function fetchUnreadNotificationCount(
  client: NotificationClient,
  userId: string,
): Promise<number> {
  const { count, error } = await client
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('recipient_id', userId)
    .eq('is_read', false);

  if (error) {
    throw new AdminDataError(
      'load-failed',
      'We couldn’t load your unread notifications. Please try again.',
    );
  }
  return typeof count === 'number' && Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
}

function mapNotificationRpcError(error: { code?: string | null }): AdminDataError {
  if (error.code === '28000' || error.code === 'PGRST301') {
    return new AdminDataError('action-failed', 'Your session has expired. Sign in again.');
  }
  return new AdminDataError(
    'action-failed',
    'We couldn’t update your notifications. Please try again.',
  );
}

export async function markNotificationRead(
  client: NotificationClient,
  notificationId: string,
): Promise<boolean> {
  const { data, error } = await client.rpc('mark_notification_read', {
    p_notification_id: notificationId,
  });
  if (error) throw mapNotificationRpcError(error);
  return data === true;
}

export async function markAllNotificationsRead(client: NotificationClient): Promise<number> {
  const { data, error } = await client.rpc('mark_all_notifications_read');
  if (error) throw mapNotificationRpcError(error);
  return typeof data === 'number' && Number.isFinite(data) ? Math.max(0, Math.floor(data)) : 0;
}
