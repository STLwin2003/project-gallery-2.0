import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';

import {
  createAdminProject,
  createAdminProjectImage,
  deleteAdminProject,
  deleteAdminProjectImage,
  fetchAdminProject,
  fetchAdminProjects,
  updateAdminProject,
  updateAdminProjectImage,
} from '@/services/admin-projects.service';
import type { AdminProjectInput } from '@/types/admin';
import type { Database } from '@/types/database';
import {
  createFakeQueryClient,
  type FakeQueryOperation,
  type FakeQueryResult,
} from '@/test/fake-supabase';

function rawProjectRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'project-1',
    slug: 'atlas-notes',
    title: 'Atlas Notes',
    short_description: 'A calm workspace for notes.',
    category_id: 'cat-web',
    cover_image: 'https://images.example.com/atlas.webp',
    technologies: ['React', 'TypeScript'],
    status: 'published',
    is_featured: true,
    likes_count: 7,
    published_at: '2026-03-15T12:00:00Z',
    created_at: '2026-03-01T12:00:00Z',
    updated_at: '2026-04-02T09:30:00Z',
    description: 'Full description.',
    objectives: 'Useful objectives.',
    cover_storage_path: 'projects/atlas/cover.webp',
    github_url: 'https://github.com/example/atlas-notes',
    demo_url: 'https://atlas.example.com',
    category: { id: 'cat-web', name: 'Web Apps', slug: 'web-apps', description: 'Web work.' },
    images: [
      {
        id: 'image-1',
        image_url: 'https://images.example.com/atlas-1.webp',
        storage_path: 'projects/atlas/1.webp',
        alt_text: ' Dashboard ',
        display_order: 1,
      },
    ],
    ...overrides,
  };
}

function makeProjectInput(overrides: Partial<AdminProjectInput> = {}): AdminProjectInput {
  return {
    title: '  Atlas Notes  ',
    slug: '  Atlas-Notes ',
    shortDescription: ' A calm workspace. ',
    description: ' Full description. ',
    objectives: '   ',
    categoryId: 'cat-web',
    coverImage: ' https://images.example.com/atlas.webp ',
    coverStoragePath: ' projects/atlas/cover.webp ',
    technologies: [' React ', 'react', 'TypeScript'],
    githubUrl: ' https://github.com/example/atlas-notes ',
    demoUrl: '',
    status: 'draft',
    isFeatured: true,
    ...overrides,
  };
}

function methodArgs(operations: FakeQueryOperation[], method: string) {
  return operations.find((operation) => operation.method === method)?.args;
}

describe('admin-projects.service', () => {
  it('lists all projects with escaped search, status/category filters, and pagination', async () => {
    const resolver = vi.fn((_table: string, _operations: FakeQueryOperation[]) => ({
      data: [rawProjectRow()],
      error: null,
      count: 1,
    }));
    const fake = createFakeQueryClient(resolver);

    const result = await fetchAdminProjects(fake.client, {
      search: '100%_notes',
      status: 'draft',
      categoryId: 'cat-web',
      page: 2,
      pageSize: 5,
    });

    expect(result.total).toBe(1);
    expect(result.page).toBe(2);
    expect(result.pageSize).toBe(5);
    expect(result.totalPages).toBe(1);
    expect(result.items[0]).toMatchObject({
      id: 'project-1',
      updatedAt: '2026-04-02T09:30:00Z',
      images: [{ altText: 'Dashboard', displayOrder: 1 }],
    });

    const [table, operations] = resolver.mock.calls[0]!;
    expect(table).toBe('projects');
    expect(methodArgs(operations, 'eq')).toEqual(['status', 'draft']);
    expect(operations.filter((operation) => operation.method === 'eq')).toEqual([
      { method: 'eq', args: ['status', 'draft'] },
      { method: 'eq', args: ['category_id', 'cat-web'] },
    ]);
    expect(methodArgs(operations, 'ilike')).toEqual(['title', '%100\\%\\_notes%']);
    expect(methodArgs(operations, 'range')).toEqual([5, 9]);
    expect(methodArgs(operations, 'order')).toEqual(['updated_at', { ascending: false }]);
  });

  it('skips optional filters and clamps bad pagination values', async () => {
    const resolver = vi.fn((_table: string, _operations: FakeQueryOperation[]) => ({
      data: [],
      error: null,
      count: 0,
    }));
    const fake = createFakeQueryClient(resolver);

    await fetchAdminProjects(fake.client, { status: 'all', page: -4, pageSize: 500 });
    const [, operations] = resolver.mock.calls[0]!;

    expect(methodArgs(operations, 'eq')).toBeUndefined();
    expect(methodArgs(operations, 'ilike')).toBeUndefined();
    expect(methodArgs(operations, 'range')).toEqual([0, 49]);
  });

  it('maps project load errors to a safe error', async () => {
    const fake = createFakeQueryClient(() => ({
      data: null,
      error: { message: 'relation "public.projects" does not exist', code: '42P01' },
    }));

    await expect(fetchAdminProjects(fake.client)).rejects.toMatchObject({
      code: 'load-failed',
      message: 'We couldn’t load project data. Please try again.',
    });
    await expect(fetchAdminProject(fake.client, 'project-1')).rejects.toMatchObject({
      code: 'load-failed',
    });
  });

  it('fetches one project and returns null when missing', async () => {
    const resolver = vi
      .fn()
      .mockReturnValueOnce({ data: rawProjectRow(), error: null })
      .mockReturnValueOnce({ data: null, error: null });
    const fake = createFakeQueryClient(resolver);

    await expect(fetchAdminProject(fake.client, 'project-1')).resolves.toMatchObject({
      slug: 'atlas-notes',
      updatedAt: '2026-04-02T09:30:00Z',
    });
    await expect(fetchAdminProject(fake.client, 'missing')).resolves.toBeNull();
    await expect(fetchAdminProject(fake.client, '   ')).resolves.toBeNull();
  });

  it('creates and updates projects with normalized payloads', async () => {
    const resolver = vi.fn((_table: string, _operations: FakeQueryOperation[]) => ({
      data: rawProjectRow(),
      error: null,
    }));
    const fake = createFakeQueryClient(resolver);

    await createAdminProject(fake.client, makeProjectInput());
    await updateAdminProject(fake.client, 'project-1', makeProjectInput({ status: 'published' }));

    const createOps = resolver.mock.calls[0]![1];
    expect(methodArgs(createOps, 'insert')).toEqual([
      {
        title: 'Atlas Notes',
        slug: 'atlas-notes',
        short_description: 'A calm workspace.',
        description: 'Full description.',
        objectives: null,
        category_id: 'cat-web',
        cover_image: 'https://images.example.com/atlas.webp',
        cover_storage_path: 'projects/atlas/cover.webp',
        technologies: ['React', 'TypeScript'],
        github_url: 'https://github.com/example/atlas-notes',
        demo_url: null,
        status: 'draft',
        is_featured: true,
      },
    ]);

    const updateOps = resolver.mock.calls[1]![1];
    expect(methodArgs(updateOps, 'update')).toEqual([
      expect.objectContaining({ status: 'published', slug: 'atlas-notes' }),
    ]);
    expect(methodArgs(updateOps, 'eq')).toEqual(['id', 'project-1']);
  });

  it('maps duplicate and invalid project write errors', async () => {
    const resolver = vi
      .fn()
      .mockReturnValueOnce({ data: null, error: { code: '23505' } })
      .mockReturnValueOnce({ data: null, error: { code: '23514' } })
      .mockReturnValueOnce({ data: null, error: { code: 'PGRST116' } })
      .mockReturnValueOnce({ data: null, error: { code: 'XX000', message: 'raw detail' } });
    const fake = createFakeQueryClient(resolver);

    await expect(createAdminProject(fake.client, makeProjectInput())).rejects.toMatchObject({
      code: 'duplicate',
      message: 'A project with that slug already exists.',
    });
    await expect(createAdminProject(fake.client, makeProjectInput())).rejects.toMatchObject({
      code: 'invalid-input',
    });
    await expect(
      updateAdminProject(fake.client, 'project-1', makeProjectInput()),
    ).rejects.toMatchObject({
      code: 'not-found',
    });
    await expect(
      updateAdminProject(fake.client, 'project-1', makeProjectInput()),
    ).rejects.toMatchObject({
      code: 'save-failed',
      message: 'We couldn’t save this project. Please try again.',
    });
  });

  it('deletes a project row first and best-effort removes storage objects', async () => {
    const remove = vi.fn().mockResolvedValue({ error: null });
    const resolver = vi
      .fn((_table: string, _operations: FakeQueryOperation[]): FakeQueryResult => ({
        data: null,
        error: null,
      }))
      .mockReturnValueOnce({
        data: {
          id: 'project-1',
          cover_storage_path: 'projects/atlas/cover.webp',
          images: [
            { storage_path: 'projects/atlas/1.webp' },
            { storage_path: 'projects/atlas/2.webp' },
          ],
        },
        error: null,
      })
      .mockReturnValueOnce({ data: null, error: null });
    const fake = createFakeQueryClient(resolver);
    const client = {
      ...fake.client,
      storage: { from: vi.fn(() => ({ remove })) },
    } as unknown as SupabaseClient<Database>;

    await expect(deleteAdminProject(client, 'project-1')).resolves.toEqual({
      storageCleanupFailed: false,
    });

    const [, deleteOps] = resolver.mock.calls[1]!;
    expect(methodArgs(deleteOps, 'delete')).toEqual([]);
    expect(remove).toHaveBeenCalledWith([
      'projects/atlas/cover.webp',
      'projects/atlas/1.webp',
      'projects/atlas/2.webp',
    ]);

    remove.mockResolvedValueOnce({ error: { message: 'storage down' } });
    resolver
      .mockReturnValueOnce({
        data: { id: 'project-1', cover_storage_path: null, images: [] },
        error: null,
      })
      .mockReturnValueOnce({ data: null, error: null });
    const secondFake = createFakeQueryClient(resolver);
    const secondClient = {
      ...secondFake.client,
      storage: { from: vi.fn(() => ({ remove })) },
    } as unknown as SupabaseClient<Database>;
    // No storage paths means no cleanup attempt; exercise a failed cleanup with one image.
    resolver.mockReset();
    resolver
      .mockReturnValueOnce({
        data: {
          id: 'project-1',
          cover_storage_path: 'projects/atlas/cover.webp',
          images: [],
        },
        error: null,
      })
      .mockReturnValueOnce({ data: null, error: null });
    await expect(deleteAdminProject(secondClient, 'project-1')).resolves.toEqual({
      storageCleanupFailed: true,
    });
  });

  it('maps project deletion failures and missing projects', async () => {
    const resolver = vi
      .fn()
      .mockReturnValueOnce({ data: null, error: null })
      .mockReturnValueOnce({ data: null, error: { message: 'rls denied' } })
      .mockReturnValueOnce({ data: { id: 'project-1' }, error: null })
      .mockReturnValueOnce({ data: null, error: { message: 'timeout' } });
    const fake = createFakeQueryClient(resolver);

    await expect(deleteAdminProject(fake.client, 'missing')).rejects.toMatchObject({
      code: 'not-found',
    });
    await expect(deleteAdminProject(fake.client, 'project-1')).rejects.toMatchObject({
      code: 'delete-failed',
    });
    await expect(deleteAdminProject(fake.client, 'project-1')).rejects.toMatchObject({
      code: 'delete-failed',
    });
  });

  it('creates, updates, and deletes project images with storage cleanup', async () => {
    const remove = vi.fn().mockResolvedValue({ error: null });
    const resolver = vi
      .fn()
      .mockReturnValueOnce({
        data: {
          id: 'image-2',
          image_url: 'https://images.example.com/2.webp',
          storage_path: 'projects/atlas/2.webp',
          alt_text: ' Gallery ',
          display_order: 2,
        },
        error: null,
      })
      .mockReturnValueOnce({
        data: {
          id: 'image-2',
          image_url: 'https://images.example.com/2.webp',
          storage_path: 'projects/atlas/2.webp',
          alt_text: null,
          display_order: 0,
        },
        error: null,
      })
      .mockReturnValueOnce({
        data: { id: 'image-2', storage_path: 'projects/atlas/2.webp' },
        error: null,
      })
      .mockReturnValueOnce({ data: null, error: null });
    const fake = createFakeQueryClient(resolver);
    const client = {
      ...fake.client,
      storage: { from: vi.fn(() => ({ remove })) },
    } as unknown as SupabaseClient<Database>;

    await expect(
      createAdminProjectImage(client, {
        projectId: 'project-1',
        imageUrl: 'https://images.example.com/2.webp',
        storagePath: 'projects/atlas/2.webp',
        altText: ' Gallery ',
        displayOrder: 2,
      }),
    ).resolves.toMatchObject({ id: 'image-2', altText: 'Gallery', displayOrder: 2 });

    await expect(
      updateAdminProjectImage(client, 'image-2', { altText: '  ', displayOrder: -3 }),
    ).resolves.toMatchObject({ altText: null, displayOrder: 0 });

    await expect(deleteAdminProjectImage(client, 'image-2')).resolves.toEqual({
      storageCleanupFailed: false,
    });
    expect(remove).toHaveBeenCalledWith(['projects/atlas/2.webp']);
  });

  it('maps image duplicate, missing, and delete/fetch failures', async () => {
    const resolver = vi
      .fn()
      .mockReturnValueOnce({ data: null, error: { code: '23505' } })
      .mockReturnValueOnce({ data: null, error: { code: 'XX000' } })
      .mockReturnValueOnce({ data: null, error: null })
      .mockReturnValueOnce({ data: { id: 'image-1', storage_path: 'x' }, error: null })
      .mockReturnValueOnce({ data: null, error: { message: 'denied' } })
      .mockReturnValueOnce({ data: null, error: { message: 'offline' } });
    const fake = createFakeQueryClient(resolver);

    await expect(
      createAdminProjectImage(fake.client, {
        projectId: 'project-1',
        imageUrl: 'https://images.example.com/1.webp',
        storagePath: 'projects/atlas/1.webp',
        altText: null,
        displayOrder: 0,
      }),
    ).rejects.toMatchObject({ code: 'duplicate' });

    await expect(
      createAdminProjectImage(fake.client, {
        projectId: 'project-1',
        imageUrl: 'https://images.example.com/1.webp',
        storagePath: 'projects/atlas/1.webp',
        altText: null,
        displayOrder: 0,
      }),
    ).rejects.toMatchObject({ code: 'save-failed' });

    await expect(deleteAdminProjectImage(fake.client, 'missing')).rejects.toMatchObject({
      code: 'not-found',
    });
    await expect(deleteAdminProjectImage(fake.client, 'image-1')).rejects.toMatchObject({
      code: 'delete-failed',
    });
    await expect(deleteAdminProjectImage(fake.client, 'image-1')).rejects.toMatchObject({
      code: 'delete-failed',
    });
  });
});
