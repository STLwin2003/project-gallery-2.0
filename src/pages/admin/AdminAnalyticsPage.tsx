import { BarChart3, FolderKanban, Heart, Layers3, Plus, UsersRound } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { buttonStyles } from '@/components/common/buttonStyles';
import {
  AdminErrorState,
  AdminLoadingPanel,
  AdminPageHeader,
  StatusBadge,
} from '@/features/admin/components/AdminStates';
import { useAdminOverview } from '@/features/admin/hooks';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import type { AdminMonthlyLikes, AdminOverview } from '@/types/admin';
import { cn } from '@/utils/cn';

const statusLabels = {
  published: 'Published',
  draft: 'Draft',
  archived: 'Archived',
} as const;

const statusBarTones = {
  published: 'bg-emerald-500',
  draft: 'bg-amber-400',
  archived: 'bg-ink/40',
} as const;

function Panel({
  title,
  description,
  children,
  className,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
}) {
  const headingId = `analytics-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  return (
    <section
      aria-labelledby={headingId}
      className={cn('shadow-card rounded-[1.75rem] border border-ink/10 bg-surface p-6', className)}
    >
      <h2 id={headingId} className="text-xl font-bold tracking-[-0.03em] text-ink">
        {title}
      </h2>
      {description && <p className="mt-1 text-sm leading-6 text-ink-soft">{description}</p>}
      {children}
    </section>
  );
}

function MonthlyLikesChart({ data }: { data: AdminMonthlyLikes[] }) {
  const maxCount = Math.max(1, ...data.map((item) => item.count));
  const summary = data.map((item) => `${item.label}: ${item.count}`).join(', ');

  return (
    <figure className="mt-6">
      <div
        role="img"
        aria-label={`Likes per month over the last six months. ${summary}.`}
        className="flex h-56 items-end gap-3 border-b border-ink/10 pb-2 sm:gap-5"
      >
        {data.map((item) => {
          const heightPercent = item.count === 0 ? 0 : Math.max(6, (item.count / maxCount) * 100);
          return (
            <div key={item.month} className="flex h-full min-w-0 flex-1 flex-col justify-end gap-2">
              <span
                aria-hidden="true"
                className="text-center text-xs font-bold text-ink-soft tabular-nums"
              >
                {item.count}
              </span>
              <div
                aria-hidden="true"
                className="mx-auto w-full max-w-14 rounded-t-xl bg-accent transition-[height]"
                style={{ height: `${heightPercent}%` }}
              />
            </div>
          );
        })}
      </div>
      <div aria-hidden="true" className="mt-2 flex gap-3 sm:gap-5">
        {data.map((item) => (
          <div key={item.month} className="min-w-0 flex-1 text-center">
            <p className="truncate text-[0.68rem] font-bold text-ink-soft">
              {item.label.split(' ')[0]}
            </p>
            <p className="text-[0.6rem] font-medium text-ink-muted">{item.label.split(' ')[1]}</p>
          </div>
        ))}
      </div>
      <figcaption className="sr-only">
        Cumulative likes through the latest month are shown in the summary below.
      </figcaption>
      <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-ink-soft">
        {data.map((item) => (
          <li key={item.month}>
            <span className="font-bold text-ink">{item.label}:</span> {item.count}{' '}
            {item.count === 1 ? 'like' : 'likes'}
          </li>
        ))}
      </ul>
    </figure>
  );
}

export function AdminAnalyticsPage() {
  useDocumentTitle('Analytics');
  const overviewQuery = useAdminOverview();

  return (
    <div className="space-y-7">
      <AdminPageHeader
        eyebrow="Insights"
        title={
          <>
            Portfolio{' '}
            <span className="font-display font-normal tracking-[-0.02em] italic">analytics.</span>
          </>
        }
        description="Status, category, engagement, and likes activity across the portfolio. Charts are rendered with accessible CSS and SVG-free markup so they stay fast and keyboard/screen-reader friendly."
        actions={
          <Link to="/admin/projects/new" className={buttonStyles({ size: 'sm' })}>
            <Plus className="size-3.5" aria-hidden="true" />
            New project
          </Link>
        }
      />

      {overviewQuery.isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <AdminLoadingPanel key={index} label="Loading analytics…" />
          ))}
        </div>
      ) : overviewQuery.isError ? (
        <AdminErrorState
          error={overviewQuery.error}
          onRetry={() => void overviewQuery.refetch()}
          title="We couldn’t load analytics"
        />
      ) : (
        <AnalyticsContent data={overviewQuery.data} />
      )}
    </div>
  );
}

function AnalyticsContent({ data }: { data: AdminOverview }) {
  const { metrics, statusCounts, categoryBreakdown, monthlyLikes, mostLikedProjects } = data;
  const totalStatus = Math.max(1, metrics.totalProjects);
  const maxCategoryCount = Math.max(1, ...categoryBreakdown.map((item) => item.count));

  const summaryCards = [
    {
      label: 'Total projects',
      value: metrics.totalProjects,
      icon: FolderKanban,
      tone: 'bg-accent-soft',
    },
    {
      label: 'Published',
      value: metrics.publishedProjects,
      icon: Layers3,
      tone: 'bg-emerald-100',
    },
    { label: 'Total likes', value: metrics.totalLikes, icon: Heart, tone: 'bg-rose-100' },
    {
      label: 'Registered users',
      value: metrics.registeredUsers,
      icon: UsersRound,
      tone: 'bg-canvas',
    },
  ] as const;

  return (
    <>
      <section aria-label="Analytics summary">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {summaryCards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.label}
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
                  {card.value}
                </p>
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-xs font-medium text-ink-muted">
          {metrics.draftProjects} {metrics.draftProjects === 1 ? 'draft' : 'drafts'} ·{' '}
          {metrics.archivedProjects} archived · {metrics.featuredProjects} featured
        </p>
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Projects by status" description="Distribution across every project record.">
          <ul className="mt-5 space-y-4">
            {statusCounts.map((item) => {
              const percentage = Math.round((item.count / totalStatus) * 100);
              return (
                <li key={item.status}>
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="font-semibold text-ink">{statusLabels[item.status]}</span>
                    <span className="font-bold text-ink-soft tabular-nums">
                      {item.count} · {percentage}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-ink/5">
                    <div
                      className={cn('h-full rounded-full', statusBarTones[item.status])}
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </Panel>

        <Panel title="Projects by category" description="Where the portfolio is concentrated.">
          {categoryBreakdown.length === 0 ? (
            <p className="mt-5 rounded-2xl border border-dashed border-ink/15 p-5 text-sm text-ink-soft">
              No projects or categories yet. Create a project to populate this chart.
            </p>
          ) : (
            <ul className="mt-5 space-y-4">
              {categoryBreakdown.map((item) => {
                const widthPercent =
                  item.count === 0 ? 0 : Math.max(4, (item.count / maxCategoryCount) * 100);
                return (
                  <li key={item.categoryId ?? 'uncategorized'}>
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="truncate font-semibold text-ink">{item.name}</span>
                      <span className="shrink-0 font-bold text-ink-soft tabular-nums">
                        {item.count}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-ink/5">
                      <div
                        className="h-full rounded-full bg-accent"
                        style={{ width: `${widthPercent}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </div>

      <Panel
        title="Likes activity"
        description="New likes per month over the last six months (UTC), counting every like row."
      >
        <MonthlyLikesChart data={monthlyLikes} />
      </Panel>

      <Panel
        title="Most-liked projects"
        description="Ranked by total likes across all publication statuses."
      >
        {mostLikedProjects.length === 0 ? (
          <p className="mt-5 rounded-2xl border border-dashed border-ink/15 p-5 text-sm text-ink-soft">
            No projects yet. Like activity will appear here once projects are published.
          </p>
        ) : (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[34rem] border-collapse text-left text-sm">
              <caption className="sr-only">Most-liked projects ranked by likes</caption>
              <thead>
                <tr className="border-b border-ink/10 text-[0.64rem] tracking-[0.14em] text-ink-muted uppercase">
                  <th scope="col" className="w-12 py-2 pr-3 font-extrabold">
                    Rank
                  </th>
                  <th scope="col" className="py-2 pr-3 font-extrabold">
                    Project
                  </th>
                  <th scope="col" className="py-2 pr-3 font-extrabold">
                    Category
                  </th>
                  <th scope="col" className="py-2 pr-3 font-extrabold">
                    Status
                  </th>
                  <th scope="col" className="py-2 text-right font-extrabold">
                    Likes
                  </th>
                </tr>
              </thead>
              <tbody>
                {mostLikedProjects.map((project, index) => (
                  <tr key={project.id} className="border-b border-ink/5 last:border-0">
                    <td className="py-3 pr-3 font-bold text-ink-muted tabular-nums">{index + 1}</td>
                    <td className="py-3 pr-3">
                      <Link
                        to={`/projects/${project.slug}`}
                        className="font-bold text-ink underline-offset-4 hover:text-accent-strong hover:underline"
                      >
                        {project.title}
                      </Link>
                    </td>
                    <td className="py-3 pr-3 text-ink-soft">
                      {project.category?.name ?? 'Uncategorized'}
                    </td>
                    <td className="py-3 pr-3">
                      <StatusBadge status={project.status} />
                    </td>
                    <td className="py-3 text-right font-bold text-ink tabular-nums">
                      <span className="inline-flex items-center gap-1.5">
                        <Heart
                          className="size-3.5 fill-rose-500 text-rose-500"
                          aria-hidden="true"
                        />
                        {project.likesCount}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <p className="flex items-center gap-2 text-xs font-medium text-ink-muted">
        <BarChart3 className="size-3.5" aria-hidden="true" />
        Metrics are computed from the rows your administrator RLS policies allow you to read.
      </p>
    </>
  );
}
