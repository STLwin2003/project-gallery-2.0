import type { SupabaseClient } from '@supabase/supabase-js';

import { mapProjectSummaryRow, type RawProjectSummaryRow } from '@/services/projects.service';
import type { Database } from '@/types/database';
import type { LikedProject, ProfileUpdateInput, UserProfile } from '@/types/profile';

export type ProfileDataErrorCode =
  'not-configured' | 'load-failed' | 'update-failed' | 'username-taken';

/** User-safe error surfaced by profile and liked-project data access. */
export class ProfileDataError extends Error {
  readonly code: ProfileDataErrorCode;

  constructor(code: ProfileDataErrorCode, message: string) {
    super(message);
    this.name = 'ProfileDataError';
    this.code = code;
  }
}

const PROFILE_SELECT = 'id, username, avatar_url, bio, created_at, updated_at';
const LIKED_PROJECT_SELECT =
  'id, created_at, project:projects(id, slug, title, short_description, category_id, cover_image, technologies, status, is_featured, likes_count, published_at, created_at, category:categories(id,name,slug,description))';

interface RawProfileRow {
  id: string;
  username: string;
  avatar_url: string | null;
  bio: string | null;
  created_at: string;
  updated_at: string;
}

interface RawLikedProjectRow {
  id: string;
  created_at: string;
  project: RawProjectSummaryRow | RawProjectSummaryRow[] | null;
}

type ProfileClient = SupabaseClient<Database>;

function mapProfile(row: RawProfileRow): UserProfile {
  return {
    id: row.id,
    username: row.username,
    avatarUrl: row.avatar_url ?? null,
    bio: row.bio?.trim() ? row.bio : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Fetches the signed-in user's own profile row (RLS enforces ownership). */
export async function fetchProfile(
  client: ProfileClient,
  userId: string,
): Promise<UserProfile | null> {
  const { data, error } = await client
    .from('profiles')
    .select(PROFILE_SELECT)
    .eq('id', userId)
    .maybeSingle()
    .overrideTypes<RawProfileRow, { merge: false }>();

  if (error) {
    throw new ProfileDataError('load-failed', 'We couldn’t load your profile. Please try again.');
  }

  return data ? mapProfile(data) : null;
}

/**
 * Updates the signed-in user's editable profile fields. Column grants and RLS
 * restrict writes to username, avatar_url, and bio for the owner only.
 */
export async function updateProfile(
  client: ProfileClient,
  userId: string,
  input: ProfileUpdateInput,
): Promise<UserProfile> {
  const { data, error } = await client
    .from('profiles')
    .update({
      username: input.username,
      bio: input.bio,
      avatar_url: input.avatarUrl,
    })
    .eq('id', userId)
    .select(PROFILE_SELECT)
    .single()
    .overrideTypes<RawProfileRow, { merge: false }>();

  if (error) {
    if (error.code === '23505') {
      throw new ProfileDataError(
        'username-taken',
        'That username is already taken. Try another one.',
      );
    }
    throw new ProfileDataError(
      'update-failed',
      'We couldn’t save your profile changes. Please try again.',
    );
  }

  if (!data) {
    throw new ProfileDataError(
      'update-failed',
      'We couldn’t save your profile changes. Please try again.',
    );
  }

  return mapProfile(data);
}

/**
 * Lists the signed-in user's liked published projects. RLS limits `likes` to
 * the owner and hides unpublished projects from regular users; status is also
 * filtered here so admin accounts only see published items in this view.
 */
export async function fetchMyLikedProjects(
  client: ProfileClient,
  userId: string,
): Promise<LikedProject[]> {
  const { data, error } = await client
    .from('likes')
    .select(LIKED_PROJECT_SELECT)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .overrideTypes<RawLikedProjectRow[], { merge: false }>();

  if (error) {
    throw new ProfileDataError(
      'load-failed',
      'We couldn’t load your liked projects. Please try again.',
    );
  }

  const liked: LikedProject[] = [];
  for (const row of data ?? []) {
    const rawProject = Array.isArray(row.project) ? row.project[0] : row.project;
    if (!rawProject) continue;

    const project = mapProjectSummaryRow(rawProject);
    if (project.status !== 'published') continue;

    liked.push({ likeId: row.id, likedAt: row.created_at, project });
  }
  return liked;
}
