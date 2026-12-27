import { describe, expect, it, vi } from 'vitest';

import { buildMonthlyLikes, fetchAdminOverview } from '@/services/admin-overview.service';
import { createFakeQueryClient, type FakeQueryResult } from '@/test/fake-supabase';

function rawSummary(overrides: Record<string, unknown> = {}) {
  return {
    id: 'project-1',
    slug: 'atlas-notes',
    title: 'Atlas Notes',
    short_description: 'A calm workspace.',
    category_id: 'cat-web',
    cover_image: null,
    technologies: ['React'],
    status: 'published',
    is_featured: true,
    likes_count: 7,
    published_at: '2026-03-15T12:00:00Z',
    created_at: '2026-03-01T12:00:00Z',
    category: { id: 'cat-web', name: 'Web Apps', slug: 'web-apps', description: null },
    ...overrides,
  };
}

describe('admin-overview.service', () => {
  it('builds the last six UTC months with counts and cumulative totals', () => {
    const months = buildMonthlyLikes(
      [
        '2026-04-02T10:00:00Z',
        '2026-04-18T10:00:00Z',
        '2026-02-14T10:00:00Z',
        '2025-12-31T23:59:59Z',
        'not-a-date',
      ],
      new Date('2026-04-25T12:00:00Z'),
    );

    expect(months).toEqual([
      { month: '2025-11', label: 'Nov 2025', count: 0, cumulative: 0 },
      { month: '2025-12', label: 'Dec 2025', count: 1, cumulative: 1 },
      { month: '2026-01', label: 'Jan 2026', count: 0, cumulative: 1 },
      { month: '2026-02', label: 'Feb 2026', count: 1, cumulative: 2 },
      { month: '2026-03', label: 'Mar 2026', count: 0, cumulative: 2 },
      { month: '2026-04', label: 'Apr 2026', count: 2, cumulative: 4 },
    ]);
  });

  it('computes metrics, distributions, rankings, and recent projects', async () => {
    const projects = [
      rawSummary(),
      rawSummary({
        id: 'project-2',
        slug: 'draft-build',
        title: 'Draft Build',
        status: 'draft',
        is_featured: false,
        likes_count: 2,
        category_id: null,
        category: null,
      }),
      rawSummary({
        id: 'project-3',
        slug: 'archive-build',
        title: 'Archive Build',
        status: 'archived',
        is_featured: false,
        likes_count: 10,
        category_id: 'cat-tools',
        category: { id: 'cat-tools', name: 'Tools', slug: 'tools', description: null },
      }),
    ];
    const resolver = vi.fn((table: string): FakeQueryResult => {
      if (table === 'projects') return { data: projects, error: null };
      if (table === 'categories') {
        return {
          data: [
            { id: 'cat-web', name: 'Web Apps', slug: 'web-apps' },
            { id: 'cat-tools', name: 'Tools', slug: 'tools' },
          ],
          error: null,
        };
      }
      if (table === 'profiles') return { data: null, error: null, count: 4 };
      const nowIso = new Date().toISOString();
      return {
        data: [{ created_at: nowIso }, { created_at: nowIso }],
        error: null,
        count: 2,
      };
    });
    const fake = createFakeQueryClient(resolver);

    const overview = await fetchAdminOverview(fake.client);

    expect(overview.metrics).toEqual({
      totalProjects: 3,
      publishedProjects: 1,
      draftProjects: 1,
      archivedProjects: 1,
      featuredProjects: 1,
      registeredUsers: 4,
      totalLikes: 2,
    });
    expect(overview.statusCounts).toEqual([
      { status: 'published', count: 1 },
      { status: 'draft', count: 1 },
      { status: 'archived', count: 1 },
    ]);
    expect(overview.categoryBreakdown).toEqual([
      { categoryId: 'cat-tools', name: 'Tools', slug: 'tools', count: 1 },
      { categoryId: null, name: 'Uncategorized', slug: null, count: 1 },
      { categoryId: 'cat-web', name: 'Web Apps', slug: 'web-apps', count: 1 },
    ]);
    expect(overview.mostLikedProjects.map((project) => project.slug)).toEqual([
      'archive-build',
      'atlas-notes',
      'draft-build',
    ]);
    expect(overview.recentProjects.map((project) => project.id)).toEqual([
      'project-1',
      'project-2',
      'project-3',
    ]);
    expect(overview.monthlyLikes.at(-1)).toMatchObject({ count: 2, cumulative: 2 });
  });

  it('falls back to row counts when exact count metadata is missing', async () => {
    const resolver = vi.fn((table: string): FakeQueryResult => {
      if (table === 'projects' || table === 'categories') return { data: [], error: null };
      if (table === 'profiles') return { data: null, error: null, count: null };
      return { data: [{ created_at: '2026-04-02T10:00:00Z' }], error: null, count: null };
    });
    const fake = createFakeQueryClient(resolver);

    const overview = await fetchAdminOverview(fake.client);

    expect(overview.metrics).toMatchObject({
      registeredUsers: 0,
      totalLikes: 1,
      totalProjects: 0,
    });
    expect(overview.categoryBreakdown).toEqual([]);
  });

  it('maps any overview query failure to a safe error', async () => {
    const fake = createFakeQueryClient((table) => ({
      data: null,
      error: table === 'likes' ? { message: 'permission denied' } : null,
    }));

    await expect(fetchAdminOverview(fake.client)).rejects.toMatchObject({
      code: 'load-failed',
      message: 'We couldn’t load dashboard data. Please try again.',
    });
  });
});
