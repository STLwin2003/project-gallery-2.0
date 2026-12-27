import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';

import {
  ProfileDataError,
  fetchMyLikedProjects,
  fetchProfile,
  updateProfile,
} from '@/services/profile.service';
import type { RawProjectSummaryRow } from '@/services/projects.service';
import type { Database } from '@/types/database';

function createFakeClient() {
  const query = {
    select: vi.fn(() => query),
    update: vi.fn(() => query),
    eq: vi.fn(() => query),
    order: vi.fn(() => query),
    maybeSingle: vi.fn(() => query),
    single: vi.fn(() => query),
    overrideTypes: vi.fn(),
  };
  const from = vi.fn(() => query);
  const client = { from } as unknown as SupabaseClient<Database>;
  return { client, from, query };
}

const profileRow = {
  id: 'user-1',
  username: 'owner_one',
  avatar_url: 'https://images.example.com/avatar.webp',
  bio: '  Building useful things.  ',
  created_at: '2026-01-02T03:04:05Z',
  updated_at: '2026-02-03T04:05:06Z',
};

function rawProject(overrides: Partial<RawProjectSummaryRow> = {}): RawProjectSummaryRow {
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
    likes_count: 4,
    published_at: '2026-03-15T12:00:00Z',
    created_at: '2026-03-01T12:00:00Z',
    category: { id: 'cat-web', name: 'Web Apps', slug: 'web-apps', description: 'Web work.' },
    ...overrides,
  };
}

describe('profile.service', () => {
  it('loads and maps the signed-in user profile', async () => {
    const fake = createFakeClient();
    fake.query.overrideTypes.mockResolvedValueOnce({ data: profileRow, error: null });

    const profile = await fetchProfile(fake.client, 'user-1');

    expect(fake.from).toHaveBeenCalledWith('profiles');
    expect(fake.query.eq).toHaveBeenCalledWith('id', 'user-1');
    expect(profile).toEqual({
      id: 'user-1',
      username: 'owner_one',
      avatarUrl: 'https://images.example.com/avatar.webp',
      bio: '  Building useful things.  ',
      createdAt: '2026-01-02T03:04:05Z',
      updatedAt: '2026-02-03T04:05:06Z',
    });
  });

  it('returns null when no profile row exists and surfaces safe load errors', async () => {
    const fake = createFakeClient();
    fake.query.overrideTypes.mockResolvedValueOnce({ data: null, error: null });
    await expect(fetchProfile(fake.client, 'user-1')).resolves.toBeNull();

    fake.query.overrideTypes.mockResolvedValueOnce({
      data: null,
      error: { message: 'relation "public.profiles" does not exist', code: '42P01' },
    });
    await expect(fetchProfile(fake.client, 'user-1')).rejects.toMatchObject({
      name: 'ProfileDataError',
      code: 'load-failed',
      message: 'We couldn’t load your profile. Please try again.',
    });
  });

  it('updates only editable profile columns and maps duplicate usernames', async () => {
    const fake = createFakeClient();
    fake.query.overrideTypes.mockResolvedValueOnce({
      data: { ...profileRow, username: 'renamed_user', bio: null, avatar_url: null },
      error: null,
    });

    const updated = await updateProfile(fake.client, 'user-1', {
      username: 'renamed_user',
      bio: null,
      avatarUrl: null,
    });

    expect(fake.query.update).toHaveBeenCalledWith({
      username: 'renamed_user',
      bio: null,
      avatar_url: null,
    });
    expect(fake.query.eq).toHaveBeenCalledWith('id', 'user-1');
    expect(updated.username).toBe('renamed_user');
    expect(updated.avatarUrl).toBeNull();

    fake.query.overrideTypes.mockResolvedValueOnce({
      data: null,
      error: { code: '23505', message: 'duplicate key value violates unique constraint' },
    });
    try {
      await updateProfile(fake.client, 'user-1', {
        username: 'taken_name',
        bio: null,
        avatarUrl: null,
      });
      throw new Error('Expected updateProfile to reject');
    } catch (error) {
      expect(error).toBeInstanceOf(ProfileDataError);
      expect((error as ProfileDataError).code).toBe('username-taken');
      expect((error as ProfileDataError).message).not.toContain('duplicate key');
    }
  });

  it('maps other profile update failures to a safe message', async () => {
    const fake = createFakeClient();
    fake.query.overrideTypes.mockResolvedValueOnce({
      data: null,
      error: { code: '42501', message: 'permission denied for table profiles' },
    });

    const error = await updateProfile(fake.client, 'user-1', {
      username: 'owner_one',
      bio: 'Updated',
      avatarUrl: null,
    }).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ProfileDataError);
    expect((error as ProfileDataError).code).toBe('update-failed');
    expect((error as ProfileDataError).message).toBe(
      'We couldn’t save your profile changes. Please try again.',
    );
  });

  it('lists liked published projects newest first and skips hidden rows', async () => {
    const fake = createFakeClient();
    fake.query.overrideTypes.mockResolvedValueOnce({
      data: [
        {
          id: 'like-1',
          created_at: '2026-04-01T10:00:00Z',
          project: rawProject(),
        },
        {
          id: 'like-2',
          created_at: '2026-03-20T10:00:00Z',
          project: [rawProject({ id: 'project-2', slug: 'second', title: 'Second' })],
        },
        {
          id: 'like-3',
          created_at: '2026-03-01T10:00:00Z',
          project: rawProject({ id: 'project-draft', slug: 'draft', status: 'draft' }),
        },
        { id: 'like-4', created_at: '2026-02-01T10:00:00Z', project: null },
      ],
      error: null,
    });

    const liked = await fetchMyLikedProjects(fake.client, 'user-1');

    expect(fake.from).toHaveBeenCalledWith('likes');
    expect(fake.query.eq).toHaveBeenCalledWith('user_id', 'user-1');
    expect(fake.query.order).toHaveBeenCalledWith('created_at', { ascending: false });
    expect(liked).toHaveLength(2);
    expect(liked[0]).toMatchObject({
      likeId: 'like-1',
      likedAt: '2026-04-01T10:00:00Z',
      project: { id: 'project-1', slug: 'atlas-notes', likesCount: 4 },
    });
    expect(liked[1]?.project.title).toBe('Second');
  });

  it('maps liked-project query failures without leaking details', async () => {
    const fake = createFakeClient();
    fake.query.overrideTypes.mockResolvedValueOnce({
      data: null,
      error: { message: 'column likes.user_id does not exist' },
    });

    const error = await fetchMyLikedProjects(fake.client, 'user-1').catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(ProfileDataError);
    expect((error as ProfileDataError).code).toBe('load-failed');
    expect((error as ProfileDataError).message).toBe(
      'We couldn’t load your liked projects. Please try again.',
    );
  });
});
