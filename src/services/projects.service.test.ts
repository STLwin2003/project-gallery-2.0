import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';

import {
  PortfolioDataError,
  escapeLikePattern,
  fetchCategories,
  fetchProjectBySlug,
  fetchPublishedProjects,
  fetchRelatedProjects,
} from '@/services/projects.service';
import type { Database } from '@/types/database';

interface RecordedCall {
  method: string;
  args: unknown[];
}

interface FakeResult {
  data: unknown;
  error: { message: string } | null;
  count?: number | null;
}

interface FakeQueryBuilder {
  select: (...args: unknown[]) => FakeQueryBuilder;
  eq: (...args: unknown[]) => FakeQueryBuilder;
  neq: (...args: unknown[]) => FakeQueryBuilder;
  ilike: (...args: unknown[]) => FakeQueryBuilder;
  order: (...args: unknown[]) => FakeQueryBuilder;
  range: (...args: unknown[]) => FakeQueryBuilder;
  limit: (...args: unknown[]) => FakeQueryBuilder;
  maybeSingle: (...args: unknown[]) => FakeQueryBuilder;
  overrideTypes: () => Promise<FakeResult>;
}

interface RecordedQuery {
  table: string;
  calls: RecordedCall[];
}

function createFakeSupabase() {
  const queued: FakeResult[] = [];
  const queries: RecordedQuery[] = [];

  const from = vi.fn((table: string) => {
    const result: FakeResult = queued.shift() ?? { data: null, error: null, count: 0 };
    const query: RecordedQuery = { table, calls: [] };
    queries.push(query);

    const builder = {} as FakeQueryBuilder;
    const record =
      (method: string) =>
      (...args: unknown[]) => {
        query.calls.push({ method, args });
        return builder;
      };

    builder.select = record('select');
    builder.eq = record('eq');
    builder.neq = record('neq');
    builder.ilike = record('ilike');
    builder.order = record('order');
    builder.range = record('range');
    builder.limit = record('limit');
    builder.maybeSingle = record('maybeSingle');
    builder.overrideTypes = () => {
      query.calls.push({ method: 'overrideTypes', args: [] });
      return Promise.resolve(result);
    };

    return builder;
  });

  return {
    client: { from } as unknown as SupabaseClient<Database>,
    from,
    queries,
    queue(...results: FakeResult[]) {
      queued.push(...results);
    },
  };
}

function rawProjectRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'project-1',
    slug: 'atlas-notes',
    title: 'Atlas Notes',
    short_description: 'A calm workspace for research notes.',
    category_id: 'cat-web',
    cover_image: 'https://images.example.com/atlas.webp',
    technologies: ['React', 'TypeScript'],
    status: 'published',
    is_featured: true,
    likes_count: 4,
    published_at: '2026-03-15T12:00:00Z',
    created_at: '2026-03-01T12:00:00Z',
    category: {
      id: 'cat-web',
      name: 'Web Apps',
      slug: 'web-apps',
      description: 'Full-stack and frontend web applications.',
    },
    ...overrides,
  };
}

function rawDetailRow(overrides: Record<string, unknown> = {}) {
  return rawProjectRow({
    description: 'Full project description.',
    objectives: '  Clear objectives.  ',
    cover_storage_path: 'projects/atlas/cover.webp',
    github_url: 'https://github.com/example/atlas',
    demo_url: 'https://atlas.example.com',
    images: [
      {
        id: 'image-2',
        image_url: 'https://images.example.com/atlas-2.webp',
        storage_path: 'projects/atlas/2.webp',
        alt_text: '  Graph view  ',
        display_order: 2,
      },
      {
        id: 'image-1',
        image_url: 'https://images.example.com/atlas-1.webp',
        storage_path: 'projects/atlas/1.webp',
        alt_text: '   ',
        display_order: 1,
      },
    ],
    ...overrides,
  });
}

describe('escapeLikePattern', () => {
  it('escapes SQL LIKE and PostgREST wildcard characters', () => {
    expect(escapeLikePattern('50% off_now*\\')).toBe('50\\% off\\_now\\*\\\\');
    expect(escapeLikePattern('plain text')).toBe('plain text');
  });
});

describe('fetchCategories', () => {
  it('fetches categories ordered by name and maps them to the domain model', async () => {
    const supabase = createFakeSupabase();
    supabase.queue({
      data: [
        { id: 'cat-1', name: 'AI & ML', slug: 'ai-ml', description: null },
        { id: 'cat-2', name: 'Web Apps', slug: 'web-apps', description: 'Web things' },
      ],
      error: null,
    });

    const categories = await fetchCategories(supabase.client);

    expect(categories).toEqual([
      { id: 'cat-1', name: 'AI & ML', slug: 'ai-ml', description: null },
      { id: 'cat-2', name: 'Web Apps', slug: 'web-apps', description: 'Web things' },
    ]);
    expect(supabase.queries[0]?.table).toBe('categories');
    expect(supabase.queries[0]?.calls).toContainEqual({
      method: 'select',
      args: ['id, name, slug, description'],
    });
    expect(supabase.queries[0]?.calls).toContainEqual({
      method: 'order',
      args: ['name', { ascending: true }],
    });
  });

  it('throws a safe load error when the query fails', async () => {
    const supabase = createFakeSupabase();
    supabase.queue({ data: null, error: { message: 'relation "categories" does not exist' } });

    await expect(fetchCategories(supabase.client)).rejects.toMatchObject({
      name: 'PortfolioDataError',
      code: 'load-failed',
      message: 'Portfolio data could not be loaded. Please try again.',
    });
  });
});

describe('fetchPublishedProjects', () => {
  it('queries published projects with defaults and maps rows and pagination', async () => {
    const supabase = createFakeSupabase();
    supabase.queue({
      data: [
        rawProjectRow(),
        rawProjectRow({
          id: 'project-2',
          status: 'unexpected',
          technologies: null,
          likes_count: null,
          is_featured: null,
          category: null,
        }),
      ],
      error: null,
      count: 8,
    });

    const result = await fetchPublishedProjects(supabase.client);

    expect(result).toEqual({
      items: [
        {
          id: 'project-1',
          slug: 'atlas-notes',
          title: 'Atlas Notes',
          shortDescription: 'A calm workspace for research notes.',
          categoryId: 'cat-web',
          category: {
            id: 'cat-web',
            name: 'Web Apps',
            slug: 'web-apps',
            description: 'Full-stack and frontend web applications.',
          },
          coverImage: 'https://images.example.com/atlas.webp',
          technologies: ['React', 'TypeScript'],
          status: 'published',
          isFeatured: true,
          likesCount: 4,
          publishedAt: '2026-03-15T12:00:00Z',
          createdAt: '2026-03-01T12:00:00Z',
        },
        {
          id: 'project-2',
          slug: 'atlas-notes',
          title: 'Atlas Notes',
          shortDescription: 'A calm workspace for research notes.',
          categoryId: 'cat-web',
          category: null,
          coverImage: 'https://images.example.com/atlas.webp',
          technologies: [],
          status: 'draft',
          isFeatured: false,
          likesCount: 0,
          publishedAt: '2026-03-15T12:00:00Z',
          createdAt: '2026-03-01T12:00:00Z',
        },
      ],
      total: 8,
      page: 1,
      pageSize: 6,
      totalPages: 2,
    });

    const query = supabase.queries[0];
    expect(query?.table).toBe('projects');
    expect(query?.calls).toContainEqual({
      method: 'select',
      args: [
        expect.stringContaining('category:categories(id,name,slug,description)'),
        { count: 'exact' },
      ],
    });
    expect(query?.calls).toContainEqual({ method: 'eq', args: ['status', 'published'] });
    expect(query?.calls).toContainEqual({
      method: 'order',
      args: ['published_at', { ascending: false, nullsFirst: false }],
    });
    expect(query?.calls).toContainEqual({
      method: 'order',
      args: ['created_at', { ascending: false }],
    });
    expect(query?.calls).toContainEqual({ method: 'range', args: [0, 5] });
  });

  it('applies search, category, featured, sorting, and pagination filters', async () => {
    const supabase = createFakeSupabase();
    supabase.queue({ data: [], error: null, count: 0 });

    const result = await fetchPublishedProjects(supabase.client, {
      search: '  100% off*  ',
      categoryId: 'cat-web',
      featuredOnly: true,
      sort: 'most-liked',
      page: 2,
      pageSize: 6,
    });

    expect(result).toEqual({ items: [], total: 0, page: 2, pageSize: 6, totalPages: 0 });

    const calls = supabase.queries[0]?.calls ?? [];
    expect(calls).toContainEqual({ method: 'eq', args: ['status', 'published'] });
    expect(calls).toContainEqual({ method: 'eq', args: ['is_featured', true] });
    expect(calls).toContainEqual({ method: 'eq', args: ['category_id', 'cat-web'] });
    expect(calls).toContainEqual({ method: 'ilike', args: ['title', '%100\\% off\\*%'] });
    expect(calls).toContainEqual({
      method: 'order',
      args: ['likes_count', { ascending: false }],
    });
    expect(calls).toContainEqual({
      method: 'order',
      args: ['published_at', { ascending: false, nullsFirst: false }],
    });
    expect(calls).toContainEqual({
      method: 'order',
      args: ['created_at', { ascending: false }],
    });
    expect(calls).toContainEqual({ method: 'range', args: [6, 11] });
  });

  it('clamps page size, page, and search length before building the query', async () => {
    const supabase = createFakeSupabase();
    supabase.queue({ data: [], error: null, count: 25 });
    supabase.queue({ data: [], error: null, count: 1 });

    const large = await fetchPublishedProjects(supabase.client, {
      page: 0,
      pageSize: 1000,
      search: 'a'.repeat(100),
    });

    expect(large.page).toBe(1);
    expect(large.pageSize).toBe(24);
    expect(large.totalPages).toBe(2);
    expect(supabase.queries[0]?.calls).toContainEqual({ method: 'range', args: [0, 23] });
    expect(supabase.queries[0]?.calls).toContainEqual({
      method: 'ilike',
      args: ['title', `%${'a'.repeat(80)}%`],
    });

    const tiny = await fetchPublishedProjects(supabase.client, {
      page: 3,
      pageSize: -5,
    });

    expect(tiny.page).toBe(3);
    expect(tiny.pageSize).toBe(1);
    expect(tiny.totalPages).toBe(1);
    expect(supabase.queries[1]?.calls).toContainEqual({ method: 'range', args: [2, 2] });
  });

  it('throws a safe load error when the query fails', async () => {
    const supabase = createFakeSupabase();
    supabase.queue({ data: null, error: { message: 'permission denied' } });

    await expect(fetchPublishedProjects(supabase.client)).rejects.toBeInstanceOf(
      PortfolioDataError,
    );
  });
});

describe('fetchProjectBySlug', () => {
  it('returns null for blank slugs without querying the database', async () => {
    const supabase = createFakeSupabase();

    await expect(fetchProjectBySlug(supabase.client, '   ')).resolves.toBeNull();
    expect(supabase.from).not.toHaveBeenCalled();
  });

  it('maps project details and sorts screenshots by display order', async () => {
    const supabase = createFakeSupabase();
    supabase.queue({ data: rawDetailRow(), error: null });

    const project = await fetchProjectBySlug(supabase.client, '  atlas-notes  ');

    expect(project).toMatchObject({
      id: 'project-1',
      slug: 'atlas-notes',
      title: 'Atlas Notes',
      description: 'Full project description.',
      objectives: 'Clear objectives.',
      coverStoragePath: 'projects/atlas/cover.webp',
      githubUrl: 'https://github.com/example/atlas',
      demoUrl: 'https://atlas.example.com',
      images: [
        {
          id: 'image-1',
          imageUrl: 'https://images.example.com/atlas-1.webp',
          storagePath: 'projects/atlas/1.webp',
          altText: null,
          displayOrder: 1,
        },
        {
          id: 'image-2',
          imageUrl: 'https://images.example.com/atlas-2.webp',
          storagePath: 'projects/atlas/2.webp',
          altText: 'Graph view',
          displayOrder: 2,
        },
      ],
    });
    expect(supabase.queries[0]?.calls).toContainEqual({
      method: 'eq',
      args: ['slug', 'atlas-notes'],
    });
    expect(supabase.queries[0]?.calls).toContainEqual({ method: 'maybeSingle', args: [] });
  });

  it('normalizes missing optional detail fields', async () => {
    const supabase = createFakeSupabase();
    supabase.queue({
      data: rawDetailRow({ objectives: '   ', github_url: null, demo_url: null, images: null }),
      error: null,
    });

    const project = await fetchProjectBySlug(supabase.client, 'atlas-notes');

    expect(project?.objectives).toBeNull();
    expect(project?.githubUrl).toBeNull();
    expect(project?.demoUrl).toBeNull();
    expect(project?.images).toEqual([]);
  });

  it('returns null when no project matches and throws on query errors', async () => {
    const supabase = createFakeSupabase();
    supabase.queue({ data: null, error: null });

    await expect(fetchProjectBySlug(supabase.client, 'missing')).resolves.toBeNull();

    supabase.queue({ data: null, error: { message: 'boom' } });
    await expect(fetchProjectBySlug(supabase.client, 'broken')).rejects.toMatchObject({
      code: 'load-failed',
    });
  });
});

describe('fetchRelatedProjects', () => {
  it('prefers same-category projects and fills remaining slots without duplicates', async () => {
    const supabase = createFakeSupabase();
    supabase.queue({
      data: [rawProjectRow({ id: 'project-2' }), rawProjectRow({ id: 'project-3' })],
      error: null,
    });
    supabase.queue({
      data: [
        rawProjectRow({ id: 'project-3' }),
        rawProjectRow({ id: 'project-4' }),
        rawProjectRow({ id: 'project-5' }),
      ],
      error: null,
    });

    const related = await fetchRelatedProjects(supabase.client, {
      id: 'project-1',
      categoryId: 'cat-web',
    });

    expect(related.map((project) => project.id)).toEqual(['project-2', 'project-3', 'project-4']);
    expect(supabase.queries).toHaveLength(2);

    const first = supabase.queries[0]?.calls ?? [];
    expect(first).toContainEqual({ method: 'eq', args: ['status', 'published'] });
    expect(first).toContainEqual({ method: 'neq', args: ['id', 'project-1'] });
    expect(first).toContainEqual({ method: 'eq', args: ['category_id', 'cat-web'] });
    expect(first).toContainEqual({ method: 'limit', args: [4] });

    const second = supabase.queries[1]?.calls ?? [];
    expect(second).toContainEqual({ method: 'eq', args: ['status', 'published'] });
    expect(second).toContainEqual({ method: 'neq', args: ['id', 'project-1'] });
    expect(second.some((call) => call.method === 'eq' && call.args[0] === 'category_id')).toBe(
      false,
    );
    expect(second).toContainEqual({ method: 'limit', args: [7] });
  });

  it('stops after same-category results fill the limit', async () => {
    const supabase = createFakeSupabase();
    supabase.queue({
      data: [
        rawProjectRow({ id: 'project-2' }),
        rawProjectRow({ id: 'project-3' }),
        rawProjectRow({ id: 'project-4' }),
        rawProjectRow({ id: 'project-5' }),
      ],
      error: null,
    });

    const related = await fetchRelatedProjects(
      supabase.client,
      { id: 'project-1', categoryId: 'cat-web' },
      3,
    );

    expect(related.map((project) => project.id)).toEqual(['project-2', 'project-3', 'project-4']);
    expect(supabase.queries).toHaveLength(1);
  });

  it('uses the fallback query directly for uncategorized projects and clamps limits', async () => {
    const supabase = createFakeSupabase();
    supabase.queue({
      data: [
        rawProjectRow({ id: 'project-1' }),
        rawProjectRow({ id: 'project-2' }),
        rawProjectRow({ id: 'project-3' }),
      ],
      error: null,
    });

    const related = await fetchRelatedProjects(
      supabase.client,
      { id: 'project-1', categoryId: null },
      99,
    );

    expect(related.map((project) => project.id)).toEqual(['project-2', 'project-3']);
    expect(supabase.queries).toHaveLength(1);
    expect(supabase.queries[0]?.calls).toContainEqual({ method: 'limit', args: [8] });
    expect(supabase.queries[0]?.calls).toContainEqual({
      method: 'order',
      args: ['is_featured', { ascending: false }],
    });
  });

  it('throws a safe load error when a related query fails', async () => {
    const supabase = createFakeSupabase();
    supabase.queue({ data: null, error: { message: 'boom' } });

    await expect(
      fetchRelatedProjects(supabase.client, { id: 'project-1', categoryId: null }),
    ).rejects.toMatchObject({ code: 'load-failed' });
  });
});
