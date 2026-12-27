import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';

import {
  LikeActionError,
  fetchProjectLikeState,
  likeProject,
  unlikeProject,
} from '@/services/likes.service';
import type { Database } from '@/types/database';

function createFakeClient() {
  const query = {
    select: vi.fn(() => query),
    eq: vi.fn(() => query),
    maybeSingle: vi.fn(),
  };
  const from = vi.fn(() => query);
  const rpc = vi.fn();
  const client = { from, rpc } as unknown as SupabaseClient<Database>;
  return { client, from, rpc, query };
}

describe('likes.service', () => {
  it('checks own like state with explicit user and project filters', async () => {
    const fake = createFakeClient();
    fake.query.maybeSingle.mockResolvedValueOnce({ data: { id: 'like-1' }, error: null });

    await expect(fetchProjectLikeState(fake.client, 'user-1', 'project-1')).resolves.toBe(true);
    expect(fake.from).toHaveBeenCalledWith('likes');
    expect(fake.query.select).toHaveBeenCalledWith('id');
    expect(fake.query.eq).toHaveBeenNthCalledWith(1, 'user_id', 'user-1');
    expect(fake.query.eq).toHaveBeenNthCalledWith(2, 'project_id', 'project-1');

    fake.query.maybeSingle.mockResolvedValueOnce({ data: null, error: null });
    await expect(fetchProjectLikeState(fake.client, 'user-1', 'project-1')).resolves.toBe(false);
  });

  it('maps like-state failures to a safe error', async () => {
    const fake = createFakeClient();
    fake.query.maybeSingle.mockResolvedValueOnce({
      data: null,
      error: { message: 'relation "public.likes" does not exist', code: '42P01' },
    });

    const error = await fetchProjectLikeState(fake.client, 'user-1', 'project-1').catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(LikeActionError);
    expect((error as LikeActionError).code).toBe('status-failed');
    expect((error as LikeActionError).message).toBe(
      'We couldn’t check whether you liked this project. Please try again.',
    );
  });

  it('calls like_project and parses the authoritative result', async () => {
    const fake = createFakeClient();
    fake.rpc.mockResolvedValueOnce({
      data: { liked: true, created: true, like_count: 8 },
      error: null,
    });

    await expect(likeProject(fake.client, 'project-1')).resolves.toEqual({
      liked: true,
      created: true,
      removed: false,
      likeCount: 8,
    });
    expect(fake.rpc).toHaveBeenCalledWith('like_project', { p_project_id: 'project-1' });
  });

  it('calls unlike_project and parses the authoritative result', async () => {
    const fake = createFakeClient();
    fake.rpc.mockResolvedValueOnce({
      data: { liked: false, removed: false, like_count: 0 },
      error: null,
    });

    await expect(unlikeProject(fake.client, 'project-1')).resolves.toEqual({
      liked: false,
      created: false,
      removed: false,
      likeCount: 0,
    });
    expect(fake.rpc).toHaveBeenCalledWith('unlike_project', { p_project_id: 'project-1' });
  });

  it('maps RPC auth and unpublished errors to friendly codes', async () => {
    const fake = createFakeClient();
    fake.rpc.mockResolvedValueOnce({
      data: null,
      error: { code: '28000', message: 'Authentication is required to like a project.' },
    });

    await expect(likeProject(fake.client, 'project-1')).rejects.toMatchObject({
      code: 'auth-required',
      message: 'Your session has expired. Sign in again to update likes.',
    });

    fake.rpc.mockResolvedValueOnce({
      data: null,
      error: { code: 'P0002', message: 'Project not found or not published.' },
    });

    await expect(unlikeProject(fake.client, 'project-1')).rejects.toMatchObject({
      code: 'project-unavailable',
      message: 'This project isn’t available to like right now.',
    });
  });

  it('rejects malformed RPC payloads and generic failures safely', async () => {
    const fake = createFakeClient();
    fake.rpc.mockResolvedValueOnce({ data: { liked: true }, error: null });

    await expect(likeProject(fake.client, 'project-1')).rejects.toMatchObject({
      code: 'action-failed',
      message: 'We couldn’t like this project. Please try again.',
    });

    fake.rpc.mockResolvedValueOnce({
      data: null,
      error: { code: 'XX000', message: 'unexpected server failure detail' },
    });

    const error = await unlikeProject(fake.client, 'project-1').catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(LikeActionError);
    expect((error as LikeActionError).code).toBe('action-failed');
    expect((error as LikeActionError).message).toBe(
      'We couldn’t remove your like. Please try again.',
    );
    expect((error as LikeActionError).message).not.toContain('unexpected server failure');
  });
});
