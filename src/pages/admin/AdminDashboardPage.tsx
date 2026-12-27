import {
  ArrowRight,
  BarChart3,
  Bell,
  ExternalLink,
  FolderKanban,
  Heart,
  Layers3,
  Plus,
  Tags,
  UsersRound,
} from 'lucide-react';
import { Link } from 'react-router';

import { buttonStyles } from '@/components/common/buttonStyles';
import {
  AdminErrorState,
  AdminLoadingPanel,
  AdminPageHeader,
} from '@/features/admin/components/AdminStates';
import { useAdminOverview } from '@/features/admin/hooks';
import { useNotifications, useUnreadNotificationCount } from '@/features/notifications/hooks';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useAuth } from '@/hooks/useAuth';
import { formatDate } from '@/utils/date';

const metricCards = [
  { key: 'totalProjects', label: 'Total projects', icon: FolderKanban, tone: 'bg-accent-soft' },
  { key: 'publishedProjects', label: 'Published', icon: Layers3, tone: 'bg-emerald-100' },
  { key: 'draftProjects', label: 'Drafts', icon: FolderKanban, tone: 'bg-amber-soft' },
  { key: 'registeredUsers', label: 'Registered users', icon: UsersRound, tone: 'bg-canvas' },
  { key: 'totalLikes', label: 'Total likes', icon: Heart, tone: 'bg-rose-100' },
] as const;

const quickLinks = [
  {
    to: '/admin/projects/new',
    label: 'New project',
    description: 'Create a draft or publish something new.',
    icon: Plus,
  },
  {
    to: '/admin/categories',
    label: 'Categories',
    description: 'Organize projects and reassign before deleting.',
    icon: Tags,
  },
  {
    to: '/admin/notifications',
    label: 'Notifications',
    description: 'Review likes from registered users.',
    icon: Bell,
  },
  {
    to: '/admin/analytics',
    label: 'Analytics',
    description: 'See status, category, and likes charts.',
    icon: BarChart3,
  },
] as const;

export function AdminDashboardPage() {
  useDocumentTitle('Admin overview');
  const auth = useAuth();
  const userId = auth.user?.id ?? '';
  const overviewQuery = useAdminOverview();
  const notificationsQuery = useNotifications(userId);
  const unreadQuery = useUnreadNotificationCount(userId);
  const recentNotifications = (notificationsQuery.data ?? []).slice(0, 5);

  return (
    <div className="space-y-8">
      <AdminPageHeader
        eyebrow="Owner workspace"
        title={
          <>
            Control{' '}
            <span className="font-display font-normal tracking-[-0.02em] italic">room.</span>
          </>
        }
        description="Overview of the portfolio, registered accounts, and recent likes. Changes here are authorized by administrator RLS policies in PostgreSQL."
        actions={
          <Link to="/admin/projects/new" className={buttonStyles({ size: 'sm' })}>
            <Plus className="size-3.5" aria-hidden="true" />
            New project
          </Link>
        }
      />

      {overviewQuery.isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {Array.from({ length: 5 }, (_, index) => (
            <AdminLoadingPanel key={index} label="Loading dashboard metrics…" />
          ))}
        </div>
      ) : overviewQuery.isError ? (
        <AdminErrorState
          error={overviewQuery.error}
          onRetry={() => void overviewQuery.refetch()}
          title="We couldn’t load the dashboard"
        />
      ) : (
        <>
          <section aria-labelledby="admin-metrics-heading">
            <h2 id="admin-metrics-heading" className="sr-only">
              Portfolio metrics
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
              {metricCards.map((card) => {
                const Icon = card.icon;
                const value = overviewQuery.data.metrics[card.key];
                return (
                  <div
                    key={card.key}
                    className="shadow-card rounded-[1.5rem] border border-ink/10 bg-surface p-5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[0.64rem] font-extrabold tracking-[0.14em] text-ink-muted uppercase">
                        {card.label}
                      </p>
                      <span
                        className={`grid size-8 place-items-center rounded-xl ${card.tone} text-ink`}
                      >
                        <Icon className="size-4" aria-hidden="true" />
                      </span>
                    </div>
                    <p className="mt-3 text-3xl font-bold tracking-[-0.04em] text-ink tabular-nums">
                      {value}
                    </p>
                  </div>
                );
              })}
            </div>
            <p className="mt-3 text-xs font-medium text-ink-muted">
              {overviewQuery.data.metrics.featuredProjects} featured ·{' '}
              {overviewQuery.data.metrics.archivedProjects} archived · {unreadQuery.data ?? 0}{' '}
              unread {(unreadQuery.data ?? 0) === 1 ? 'notification' : 'notifications'}
            </p>
          </section>

          <div className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
            <section
              aria-labelledby="dashboard-most-liked-heading"
              className="shadow-card rounded-[1.75rem] border border-ink/10 bg-surface p-6"
            >
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2
                    id="dashboard-most-liked-heading"
                    className="text-xl font-bold tracking-[-0.03em] text-ink"
                  >
                    Most-liked projects
                  </h2>
                  <p className="mt-1 text-sm text-ink-soft">
                    Ranked by total likes across all statuses.
                  </p>
                </div>
                <Link
                  to="/admin/analytics"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-accent-strong underline underline-offset-4"
                >
                  Open analytics
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              </div>

              {overviewQuery.data.mostLikedProjects.length === 0 ? (
                <p className="mt-5 rounded-2xl border border-dashed border-ink/15 p-5 text-sm text-ink-soft">
                  No projects yet. Create your first project to see ranking data here.
                </p>
              ) : (
                <ol className="mt-5 space-y-2.5">
                  {overviewQuery.data.mostLikedProjects.map((project, index) => (
                    <li
                      key={project.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-ink/10 bg-canvas/45 px-4 py-3"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-ink text-xs font-bold text-white">
                          {index + 1}
                        </span>
                        <div className="min-w-0">
                          <Link
                            to={`/projects/${project.slug}`}
                            className="block truncate text-sm font-bold text-ink hover:text-accent-strong"
                          >
                            {project.title}
                          </Link>
                          <p className="truncate text-xs text-ink-muted">
                            {project.category?.name ?? 'Uncategorized'}
                          </p>
                        </div>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1.5 text-sm font-bold text-ink">
                        <Heart
                          className="size-3.5 fill-rose-500 text-rose-500"
                          aria-hidden="true"
                        />
                        {project.likesCount}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </section>

            <div className="space-y-6">
              <section
                aria-labelledby="dashboard-notifications-heading"
                className="shadow-card rounded-[1.75rem] border border-ink/10 bg-surface p-6"
              >
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <h2
                      id="dashboard-notifications-heading"
                      className="text-xl font-bold tracking-[-0.03em] text-ink"
                    >
                      Recent notifications
                    </h2>
                    <p className="mt-1 text-sm text-ink-soft">
                      New likes from registered users appear here.
                    </p>
                  </div>
                  <Link
                    to="/admin/notifications"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-accent-strong underline underline-offset-4"
                  >
                    View all
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </Link>
                </div>

                {notificationsQuery.isPending ? (
                  <div className="mt-5">
                    <AdminLoadingPanel label="Loading recent notifications…" />
                  </div>
                ) : notificationsQuery.isError ? (
                  <p role="alert" className="mt-5 text-sm text-red-700">
                    Recent notifications are unavailable right now.
                  </p>
                ) : recentNotifications.length === 0 ? (
                  <p className="mt-5 rounded-2xl border border-dashed border-ink/15 p-5 text-sm text-ink-soft">
                    No notifications yet. When someone likes a published project, it will show up
                    here and in the notification history.
                  </p>
                ) : (
                  <ul className="mt-5 space-y-2.5">
                    {recentNotifications.map((notification) => (
                      <li
                        key={notification.id}
                        className="rounded-2xl border border-ink/10 bg-canvas/45 px-4 py-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <p className="text-sm leading-6 font-medium text-ink">
                            {notification.message}
                          </p>
                          {!notification.isRead && (
                            <span className="mt-1 shrink-0 rounded-full bg-accent px-2 py-0.5 text-[0.58rem] font-extrabold tracking-[0.08em] text-white uppercase">
                              New
                            </span>
                          )}
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
                          <span>{formatDate(notification.createdAt) ?? 'Date unavailable'}</span>
                          {notification.project && (
                            <Link
                              to={`/projects/${notification.project.slug}`}
                              className="inline-flex items-center gap-1 font-semibold text-accent-strong underline underline-offset-4"
                            >
                              Related project
                              <ExternalLink className="size-3" aria-hidden="true" />
                            </Link>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section
                aria-labelledby="dashboard-quick-links-heading"
                className="shadow-card rounded-[1.75rem] border border-ink/10 bg-surface p-6"
              >
                <h2
                  id="dashboard-quick-links-heading"
                  className="text-xl font-bold tracking-[-0.03em] text-ink"
                >
                  Quick links
                </h2>
                <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                  {quickLinks.map((link) => {
                    const Icon = link.icon;
                    return (
                      <Link
                        key={link.to}
                        to={link.to}
                        className="group rounded-2xl border border-ink/10 bg-canvas/45 p-4 transition hover:border-accent/30 hover:bg-accent-soft/40"
                      >
                        <span className="flex items-center gap-2 text-sm font-bold text-ink group-hover:text-accent-strong">
                          <Icon className="size-4" aria-hidden="true" />
                          {link.label}
                        </span>
                        <span className="mt-1.5 block text-xs leading-5 text-ink-soft">
                          {link.description}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </section>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
