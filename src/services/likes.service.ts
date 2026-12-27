import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/types/database';

export type LikeActionErrorCode =
  'not-configured' | 'auth-required' | 'project-unavailable' | 'action-failed' | 'status-failed';

/** User-safe error surfaced by like/unlike data access. */
export class LikeActionError extends Error {
  readonly code: LikeActionErrorCode;

  constructor(code: LikeActionErrorCode, message: string) {
    super(message);
    this.name = 'LikeActionError';
    this.code = code;
  }
}

export function isLikeActionError(error: unknown): error is LikeActionError {
  return error instanceof LikeActionError;
}

export interface LikeActionResult {
  liked: boolean;
  created: boolean;
  removed: boolean;
  likeCount: number;
}

interface RawRpcError {
  code?: string | null;
  message?: string | null;
}

type LikeClient = SupabaseClient<Database>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseLikeCount(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return Math.max(0, Math.floor(value));
}

function mapRpcError(error: RawRpcError, kind: 'like' | 'unlike'): LikeActionError {
  if (error.code === '28000' || error.code === 'PGRST301') {
    return new LikeActionError(
      'auth-required',
      'Your session has expired. Sign in again to update likes.',
    );
  }
  if (error.code === 'P0002') {
    return new LikeActionError(
      'project-unavailable',
      'This project isn’t available to like right now.',
    );
  }
  return new LikeActionError(
    'action-failed',
    kind === 'like'
      ? 'We couldn’t like this project. Please try again.'
      : 'We couldn’t remove your like. Please try again.',
  );
}

function parseLikeResult(data: unknown, expectedLiked: boolean): LikeActionResult | null {
  if (!isRecord(data)) return null;

  const likeCount = parseLikeCount(data.like_count);
  if (likeCount === null || data.liked !== expectedLiked) return null;

  return {
    liked: expectedLiked,
    created: data.created === true,
    removed: data.removed === true,
    likeCount,
  };
}

/** Reads whether the signed-in user has liked a project (RLS restricts rows). */
export async function fetchProjectLikeState(
  client: LikeClient,
  userId: string,
  projectId: string,
): Promise<boolean> {
  const { data, error } = await client
    .from('likes')
    .select('id')
    .eq('user_id', userId)
    .eq('project_id', projectId)
    .maybeSingle();

  if (error) {
    throw new LikeActionError(
      'status-failed',
      'We couldn’t check whether you liked this project. Please try again.',
    );
  }

  return data !== null;
}

/** Calls the transactional `like_project` RPC. Idempotent per user/project. */
export async function likeProject(
  client: LikeClient,
  projectId: string,
): Promise<LikeActionResult> {
  const { data, error } = await client.rpc('like_project', { p_project_id: projectId });
  if (error) throw mapRpcError(error, 'like');

  const result = parseLikeResult(data, true);
  if (!result) {
    throw new LikeActionError('action-failed', 'We couldn’t like this project. Please try again.');
  }
  return result;
}

/** Calls the transactional `unlike_project` RPC. Notifications are untouched. */
export async function unlikeProject(
  client: LikeClient,
  projectId: string,
): Promise<LikeActionResult> {
  const { data, error } = await client.rpc('unlike_project', { p_project_id: projectId });
  if (error) throw mapRpcError(error, 'unlike');

  const result = parseLikeResult(data, false);
  if (!result) {
    throw new LikeActionError('action-failed', 'We couldn’t remove your like. Please try again.');
  }
  return result;
}
