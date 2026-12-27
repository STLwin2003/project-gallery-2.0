import type { SupabaseClient } from '@supabase/supabase-js';

import { AdminDataError } from '@/services/admin-error';
import {
  PROJECT_SUMMARY_SELECT,
  mapProjectSummaryRow,
  type RawProjectSummaryRow,
} from '@/services/projects.service';
import type {
  AdminCategoryBreakdown,
  AdminMonthlyLikes,
  AdminOverview,
  AdminStatusCount,
} from '@/types/admin';
import type { Database } from '@/types/database';
import type { ProjectStatus } from '@/types/project';

type AdminClient = SupabaseClient<Database>;

const STATUS_ORDER: readonly ProjectStatus[] = ['published', 'draft', 'archived'];
const MONTH_COUNT = 6;
const MONTH_LABELS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

interface RawCategoryRef {
  id: string;
  name: string;
  slug: string;
}

function monthKey(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** Builds the last six UTC calendar months (oldest first) for the likes chart. */
export function buildMonthlyLikes(
  likeDates: readonly string[],
  now: Date = new Date(),
): AdminMonthlyLikes[] {
  const buckets: { key: string; month: string; label: string; count: number }[] = [];
  const baseYear = now.getUTCFullYear();
  const baseMonth = now.getUTCMonth();

  for (let offset = MONTH_COUNT - 1; offset >= 0; offset -= 1) {
    const date = new Date(Date.UTC(baseYear, baseMonth - offset, 1));
    const month = MONTH_LABELS[date.getUTCMonth()] ?? '';
    buckets.push({
      key: monthKey(date),
      month: `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`,
      label: `${month} ${date.getUTCFullYear()}`,
      count: 0,
    });
  }

  const byKey = new Map(buckets.map((bucket) => [bucket.key, bucket]));
  for (const value of likeDates) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) continue;
    const bucket = byKey.get(monthKey(date));
    if (bucket) bucket.count += 1;
  }

  let cumulative = 0;
  return buckets.map(({ month, label, count }) => {
    cumulative += count;
    return { month, label, count, cumulative };
  });
}

/**
 * Loads administrator overview/analytics data in one pass. A personal
 * portfolio has a small number of rows, so computing aggregates client-side
 * keeps the database interface simple and testable while RLS protects reads.
 */
export async function fetchAdminOverview(client: AdminClient): Promise<AdminOverview> {
  const [projectsResult, categoriesResult, usersResult, likesResult] = await Promise.all([
    client
      .from('projects')
      .select(PROJECT_SUMMARY_SELECT)
      .order('updated_at', { ascending: false })
      .overrideTypes<RawProjectSummaryRow[], { merge: false }>(),
    client
      .from('categories')
      .select('id, name, slug')
      .order('name', { ascending: true })
      .overrideTypes<RawCategoryRef[], { merge: false }>(),
    client.from('profiles').select('id', { count: 'exact', head: true }),
    client
      .from('likes')
      .select('created_at', { count: 'exact' })
      .order('created_at', { ascending: false })
      .overrideTypes<{ created_at: string }[], { merge: false }>(),
  ]);

  if (projectsResult.error || categoriesResult.error || usersResult.error || likesResult.error) {
    throw new AdminDataError('load-failed', 'We couldn’t load dashboard data. Please try again.');
  }

  const projects = (projectsResult.data ?? []).map(mapProjectSummaryRow);
  const categories = categoriesResult.data ?? [];
  const likeRows = likesResult.data ?? [];

  const statusCountsMap = new Map<ProjectStatus, number>([
    ['published', 0],
    ['draft', 0],
    ['archived', 0],
  ]);
  for (const project of projects) {
    statusCountsMap.set(project.status, (statusCountsMap.get(project.status) ?? 0) + 1);
  }
  const statusCounts: AdminStatusCount[] = STATUS_ORDER.map((status) => ({
    status,
    count: statusCountsMap.get(status) ?? 0,
  }));

  const categoryCounts = new Map<string | null, number>();
  for (const category of categories) categoryCounts.set(category.id, 0);
  for (const project of projects) {
    categoryCounts.set(project.categoryId, (categoryCounts.get(project.categoryId) ?? 0) + 1);
  }

  const categoryBreakdown: AdminCategoryBreakdown[] = categories.map((category) => ({
    categoryId: category.id,
    name: category.name,
    slug: category.slug,
    count: categoryCounts.get(category.id) ?? 0,
  }));
  const uncategorizedCount = categoryCounts.get(null) ?? 0;
  if (uncategorizedCount > 0) {
    categoryBreakdown.push({
      categoryId: null,
      name: 'Uncategorized',
      slug: null,
      count: uncategorizedCount,
    });
  }
  categoryBreakdown.sort(
    (left, right) => right.count - left.count || left.name.localeCompare(right.name),
  );

  const totalLikes =
    typeof likesResult.count === 'number' && Number.isFinite(likesResult.count)
      ? Math.max(0, Math.floor(likesResult.count))
      : likeRows.length;

  return {
    metrics: {
      totalProjects: projects.length,
      publishedProjects: statusCountsMap.get('published') ?? 0,
      draftProjects: statusCountsMap.get('draft') ?? 0,
      archivedProjects: statusCountsMap.get('archived') ?? 0,
      featuredProjects: projects.filter((project) => project.isFeatured).length,
      registeredUsers:
        typeof usersResult.count === 'number' && Number.isFinite(usersResult.count)
          ? Math.max(0, Math.floor(usersResult.count))
          : 0,
      totalLikes,
    },
    statusCounts,
    categoryBreakdown,
    mostLikedProjects: [...projects]
      .sort(
        (left, right) =>
          right.likesCount - left.likesCount || right.title.localeCompare(left.title),
      )
      .slice(0, 5),
    recentProjects: projects.slice(0, 5),
    monthlyLikes: buildMonthlyLikes(likeRows.map((row) => row.created_at)),
  };
}
