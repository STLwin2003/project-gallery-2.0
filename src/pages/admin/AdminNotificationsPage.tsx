import { Bell, BellOff, Check, CheckCheck, ExternalLink, Heart, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';

import { buttonStyles } from '@/components/common/buttonStyles';
import { FormAlert } from '@/components/common/FormAlert';
import {
  AdminErrorState,
  AdminLoadingPanel,
  AdminPageHeader,
} from '@/features/admin/components/AdminStates';
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
  useUnreadNotificationCount,
} from '@/features/notifications/hooks';
import { EmptyState } from '@/features/projects/components/PortfolioStates';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useAuth } from '@/hooks/useAuth';
import { isAdminDataError } from '@/services/admin-error';
import type { AppNotification } from '@/types/notification';
import { cn } from '@/utils/cn';
import { formatDateTime } from '@/utils/date';

type NotificationFilter = 'all' | 'unread';

function actionErrorMessage(error: unknown): string {
  return isAdminDataError(error)
    ? error.message
    : 'We couldn’t update your notifications. Please try again.';
}

function NotificationRow({
  notification,
  onMarkRead,
  isMarking,
}: {
  notification: AppNotification;
  onMarkRead: (notification: AppNotification) => void;
  isMarking: boolean;
}) {
  const createdLabel = formatDateTime(notification.createdAt);

  return (
    <li
      className={cn(
        'shadow-card rounded-[1.5rem] border p-4 transition sm:p-5',
        notification.isRead ? 'border-ink/10 bg-surface' : 'border-accent/30 bg-accent-soft/35',
      )}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span
            className={cn(
              'mt-0.5 grid size-10 shrink-0 place-items-center rounded-2xl',
              notification.isRead ? 'bg-canvas text-ink-muted' : 'bg-accent text-white',
            )}
          >
            <Heart className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm leading-6 font-semibold text-ink">{notification.message}</p>
              {!notification.isRead && (
                <span className="rounded-full bg-accent px-2 py-0.5 text-[0.58rem] font-extrabold tracking-[0.08em] text-white uppercase">
                  Unread
                </span>
              )}
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
              <span>
                {createdLabel ? (
                  <time dateTime={notification.createdAt}>{createdLabel}</time>
                ) : (
                  'Date unavailable'
                )}
              </span>
              {notification.project ? (
                <Link
                  to={`/projects/${notification.project.slug}`}
                  className="inline-flex items-center gap-1 font-semibold text-accent-strong underline underline-offset-4"
                >
                  View {notification.project.title}
                  <ExternalLink className="size-3" aria-hidden="true" />
                </Link>
              ) : (
                <span>Project no longer available</span>
              )}
            </div>
          </div>
        </div>

        {!notification.isRead && (
          <button
            type="button"
            onClick={() => onMarkRead(notification)}
            disabled={isMarking}
            className={buttonStyles({
              variant: 'secondary',
              size: 'sm',
              className: 'shrink-0 self-start',
            })}
          >
            {isMarking ? (
              <RefreshCw className="size-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Check className="size-3.5" aria-hidden="true" />
            )}
            {isMarking ? 'Marking…' : 'Mark as read'}
          </button>
        )}
      </div>
    </li>
  );
}

export function AdminNotificationsPage() {
  useDocumentTitle('Notifications');
  const auth = useAuth();
  const userId = auth.user?.id ?? '';
  const [filter, setFilter] = useState<NotificationFilter>('all');
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const notificationsQuery = useNotifications(userId);
  const unreadQuery = useUnreadNotificationCount(userId);
  const markReadMutation = useMarkNotificationRead(userId);
  const markAllMutation = useMarkAllNotificationsRead(userId);

  const notifications = notificationsQuery.data ?? [];
  const unreadCount =
    unreadQuery.data ?? notifications.filter((notification) => !notification.isRead).length;
  const visibleNotifications =
    filter === 'unread'
      ? notifications.filter((notification) => !notification.isRead)
      : notifications;

  const handleMarkRead = (notification: AppNotification) => {
    setActionError(null);
    setNotice(null);
    markReadMutation.mutate(notification.id, {
      onError: (caught) => setActionError(actionErrorMessage(caught)),
    });
  };

  const handleMarkAll = () => {
    setActionError(null);
    setNotice(null);
    markAllMutation.mutate(undefined, {
      onSuccess: (updated) => {
        setNotice(
          updated > 0
            ? `${updated} ${updated === 1 ? 'notification' : 'notifications'} marked as read.`
            : 'There were no unread notifications to update.',
        );
      },
      onError: (caught) => setActionError(actionErrorMessage(caught)),
    });
  };

  return (
    <div className="space-y-7">
      <AdminPageHeader
        eyebrow="Inbox"
        title={
          <>
            Notifications{' '}
            <span className="font-display font-normal tracking-[-0.02em] italic">& activity.</span>
          </>
        }
        description="Likes on published projects create a durable notification for every administrator. History is stored in PostgreSQL and updates in realtime while this workspace is open."
        actions={
          <button
            type="button"
            onClick={handleMarkAll}
            disabled={markAllMutation.isPending || unreadCount === 0}
            className={buttonStyles({ variant: 'secondary', size: 'sm' })}
          >
            {markAllMutation.isPending ? (
              <RefreshCw className="size-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <CheckCheck className="size-3.5" aria-hidden="true" />
            )}
            {markAllMutation.isPending ? 'Marking all…' : 'Mark all as read'}
          </button>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Filter notifications"
          className="inline-flex rounded-full border border-ink/10 bg-surface p-1"
        >
          {(
            [
              { value: 'all', label: 'All', count: notifications.length },
              { value: 'unread', label: 'Unread', count: unreadCount },
            ] as const
          ).map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={filter === option.value}
              onClick={() => setFilter(option.value)}
              className={cn(
                'inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition',
                filter === option.value
                  ? 'bg-ink text-white'
                  : 'text-ink-soft hover:bg-ink/5 hover:text-ink',
              )}
            >
              {option.label}
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.5 text-[0.64rem] tabular-nums',
                  filter === option.value ? 'bg-white/15 text-white' : 'bg-canvas text-ink-muted',
                )}
              >
                {option.count}
              </span>
            </button>
          ))}
        </div>
        <p className="text-xs font-medium text-ink-muted">
          {unreadCount === 0
            ? 'You’re all caught up.'
            : `${unreadCount} unread ${unreadCount === 1 ? 'notification' : 'notifications'}`}
        </p>
      </div>

      {notice && (
        <FormAlert tone="success" className="max-w-3xl">
          {notice}
        </FormAlert>
      )}
      {actionError && (
        <FormAlert tone="error" className="max-w-3xl">
          {actionError}
        </FormAlert>
      )}

      {notificationsQuery.isPending ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }, (_, index) => (
            <AdminLoadingPanel key={index} label="Loading notifications…" />
          ))}
        </div>
      ) : notificationsQuery.isError ? (
        <AdminErrorState
          error={notificationsQuery.error}
          onRetry={() => {
            void notificationsQuery.refetch();
            void unreadQuery.refetch();
          }}
          title="We couldn’t load notifications"
        />
      ) : visibleNotifications.length === 0 ? (
        <EmptyState
          icon={filter === 'unread' ? BellOff : Bell}
          title={filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
          description={
            filter === 'unread'
              ? 'Every notification has been read. Switch to All to review the history.'
              : 'When a registered user likes a published project, a notification appears here and in realtime.'
          }
          action={
            filter === 'unread' ? (
              <button
                type="button"
                onClick={() => setFilter('all')}
                className={buttonStyles({ variant: 'secondary', size: 'sm' })}
              >
                View all notifications
              </button>
            ) : (
              <Link to="/admin/projects" className={buttonStyles({ size: 'sm' })}>
                Manage projects
              </Link>
            )
          }
        />
      ) : (
        <ul className="space-y-3" aria-label="Notification history">
          {visibleNotifications.map((notification) => (
            <NotificationRow
              key={notification.id}
              notification={notification}
              onMarkRead={handleMarkRead}
              isMarking={
                markReadMutation.isPending && markReadMutation.variables === notification.id
              }
            />
          ))}
        </ul>
      )}
    </div>
  );
}
