import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';

import {
  createAdminCategory,
  deleteAdminCategory,
  fetchAdminCategories,
  isCategoryInUseError,
  reassignAndDeleteCategory,
  updateAdminCategory,
} from '@/services/admin-categories.service';
import { AdminDataError } from '@/services/admin-error';
import type { Database } from '@/types/database';
import {
  createFakeQueryClient,
  type FakeQueryOperation,
  type FakeQueryResult,
} from '@/test/fake-supabase';

function methodArgs(operations: FakeQueryOperation[], method: string) {
  return operations.find((operation) => operation.method === method)?.args;
}

describe('admin-categories.service', () => {
  it('lists categories with project counts from all admin-visible projects', async () => {
    const resolver = vi.fn((table: string): FakeQueryResult => {
      if (table === 'categories') {
        return {
          data: [
            {
              id: 'cat-web',
              name: 'Web Apps',
              slug: 'web-apps',
              description: null,
              created_at: '2026-01-05T08:00:00Z',
            },
            {
              id: 'cat-tools',
              name: 'Tools',
              slug: 'tools',
              description: 'Utilities.',
              created_at: '2026-01-06T08:00:00Z',
            },
          ],
          error: null,
        };
      }
      return {
        data: [{ category_id: 'cat-web' }, { category_id: 'cat-web' }, { category_id: null }],
        error: null,
      };
    });
    const fake = createFakeQueryClient(resolver);

    const categories = await fetchAdminCategories(fake.client);

    expect(categories).toEqual([
      {
        id: 'cat-web',
        name: 'Web Apps',
        slug: 'web-apps',
        description: null,
        createdAt: '2026-01-05T08:00:00Z',
        projectCount: 2,
      },
      {
        id: 'cat-tools',
        name: 'Tools',
        slug: 'tools',
        description: 'Utilities.',
        createdAt: '2026-01-06T08:00:00Z',
        projectCount: 0,
      },
    ]);
  });

  it('maps category load failures safely', async () => {
    const fake = createFakeQueryClient((table) => ({
      data: null,
      error: table === 'categories' ? { message: 'offline' } : null,
    }));

    await expect(fetchAdminCategories(fake.client)).rejects.toMatchObject({
      code: 'load-failed',
      message: 'We couldn’t load categories. Please try again.',
    });
  });

  it('creates and updates categories with normalized values', async () => {
    const resolver = vi.fn(
      (_table: string, _operations: FakeQueryOperation[]): FakeQueryResult => ({
        data: {
          id: 'cat-tools',
          name: 'Tools',
          slug: 'tools',
          description: 'Helpful utilities.',
          created_at: '2026-01-06T08:00:00Z',
        },
        error: null,
      }),
    );
    const fake = createFakeQueryClient(resolver);

    await createAdminCategory(fake.client, {
      name: ' Tools ',
      slug: ' Tools ',
      description: ' Helpful utilities. ',
    });
    const createOps = resolver.mock.calls[0]?.[1] ?? [];
    expect(methodArgs(createOps, 'insert')).toEqual([
      { name: 'Tools', slug: 'tools', description: 'Helpful utilities.' },
    ]);

    await updateAdminCategory(fake.client, 'cat-tools', {
      name: 'Tools',
      slug: 'tools',
      description: '   ',
    });
    const updateOps = resolver.mock.calls[1]?.[1] ?? [];
    expect(methodArgs(updateOps, 'update')).toEqual([
      { name: 'Tools', slug: 'tools', description: null },
    ]);
    expect(methodArgs(updateOps, 'eq')).toEqual(['id', 'cat-tools']);
  });

  it('maps duplicate, category-in-use, invalid, missing, and generic write errors', async () => {
    const resolver = vi
      .fn((_table: string, _operations: FakeQueryOperation[]): FakeQueryResult => ({
        data: null,
        error: { code: '23505' },
      }))
      .mockReturnValueOnce({ data: null, error: { code: '23505' } })
      .mockReturnValueOnce({ data: null, error: { code: '23503' } })
      .mockReturnValueOnce({ data: null, error: { code: '23514' } })
      .mockReturnValueOnce({ data: null, error: { code: 'PGRST116' } })
      .mockReturnValueOnce({ data: null, error: { code: 'XX000', message: 'raw' } });
    const fake = createFakeQueryClient(resolver);

    await expect(
      createAdminCategory(fake.client, { name: 'Tools', slug: 'tools', description: null }),
    ).rejects.toMatchObject({ code: 'duplicate' });
    await expect(deleteAdminCategory(fake.client, 'cat-1')).rejects.toMatchObject({
      code: 'category-in-use',
    });
    await expect(
      createAdminCategory(fake.client, { name: 'Tools', slug: 'tools', description: null }),
    ).rejects.toMatchObject({ code: 'invalid-input' });
    await expect(deleteAdminCategory(fake.client, 'cat-1')).rejects.toMatchObject({
      code: 'not-found',
    });
    await expect(deleteAdminCategory(fake.client, 'cat-1')).rejects.toMatchObject({
      code: 'save-failed',
      message: 'We couldn’t save this category. Please try again.',
    });
  });

  it('flags category-in-use errors for callers', () => {
    expect(isCategoryInUseError(new AdminDataError('category-in-use', 'In use'))).toBe(true);
    expect(isCategoryInUseError(new AdminDataError('save-failed', 'Failed'))).toBe(false);
    expect(isCategoryInUseError(new Error('nope'))).toBe(false);
  });

  it('reassigns projects and deletes a category through the atomic RPC', async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: {
        moved_projects: 3,
        deleted_category_id: 'cat-old',
        reassigned_to_category_id: 'cat-new',
      },
      error: null,
    });
    const client = { rpc } as unknown as SupabaseClient<Database>;

    await expect(reassignAndDeleteCategory(client, 'cat-old', 'cat-new')).resolves.toEqual({
      movedProjects: 3,
    });
    expect(rpc).toHaveBeenCalledWith('reassign_category_and_delete', {
      p_category_id: 'cat-old',
      p_reassign_to_category_id: 'cat-new',
    });
  });

  it('maps reassignment RPC errors and malformed payloads safely', async () => {
    const rpc = vi
      .fn()
      .mockResolvedValueOnce({ data: null, error: { code: '28000', message: 'auth required' } })
      .mockResolvedValueOnce({ data: null, error: { code: '42501', message: 'admin required' } })
      .mockResolvedValueOnce({ data: null, error: { code: 'P0002', message: 'not found' } })
      .mockResolvedValueOnce({ data: null, error: { code: '22023', message: 'same category' } })
      .mockResolvedValueOnce({ data: null, error: { code: 'XX000', message: 'db detail' } })
      .mockResolvedValueOnce({ data: { moved_projects: 'three' }, error: null });
    const client = { rpc } as unknown as SupabaseClient<Database>;

    await expect(reassignAndDeleteCategory(client, 'a', 'b')).rejects.toMatchObject({
      code: 'action-failed',
      message: 'Your session has expired. Sign in again.',
    });
    await expect(reassignAndDeleteCategory(client, 'a', 'b')).rejects.toMatchObject({
      code: 'action-failed',
      message: 'Administrator access is required.',
    });
    await expect(reassignAndDeleteCategory(client, 'a', 'b')).rejects.toMatchObject({
      code: 'not-found',
    });
    await expect(reassignAndDeleteCategory(client, 'a', 'b')).rejects.toMatchObject({
      code: 'invalid-input',
    });
    await expect(reassignAndDeleteCategory(client, 'a', 'b')).rejects.toMatchObject({
      code: 'action-failed',
      message: 'We couldn’t reassign projects and delete this category. Please try again.',
    });
    await expect(reassignAndDeleteCategory(client, 'a', 'b')).rejects.toMatchObject({
      code: 'action-failed',
      message:
        'The category change completed, but the result could not be read. Refresh to verify.',
    });
  });
});
