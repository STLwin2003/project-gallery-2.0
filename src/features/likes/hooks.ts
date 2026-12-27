import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { profileQueryKeys } from '@/features/profile/hooks';
import { projectQueryKeys } from '@/features/projects/hooks';
import { getOptionalSupabaseClient } from '@/lib/supabase';
import {
  LikeActionError,
  fetchProjectLikeState,
  likeProject,
  unlikeProject,
  type LikeActionResult,
} from '@/services/likes.service';
import type { LikedProject } from '@/types/profile';
import type { PaginatedProjects, ProjectDetail, ProjectSummary } from '@/types/project';

export const likeQueryKeys = {
  all: ['likes'] as const,
  state: (userId: string, projectId: string) =>
    [...likeQueryKeys.all, 'state', userId, projectId] as const,
};

interface LikeMutationVariables {
  projectId: string;
  userId: string;
}

function getLikeClientOrThrow() {
  const client = getOptionalSupabaseClient();
  if (!client) {
    throw new LikeActionError(
      'not-configured',
      'Accounts aren’t connected yet. Add your Supabase URL and public key to .env.local and restart the dev server.',
    );
  }
  return client;
}

function shouldRetry(failureCount: number, error: Error): boolean {
  if (error instanceof LikeActionError && error.code === 'not-configured') return false;
  return failureCount < 1;
}

function updateSummaryCount(
  items: ProjectSummary[] | undefined,
  projectId: string,
  likeCount: number,
): ProjectSummary[] | undefined {
  if (!items) return items;

  let changed = false;
  const next = items.map((item) => {
    if (item.id !== projectId || item.likesCount === likeCount) return item;
    changed = true;
    return { ...item, likesCount: likeCount };
  });

  return changed ? next : items;
}

function updatePaginatedCount(
  current: PaginatedProjects | undefined,
  projectId: string,
  likeCount: number,
): PaginatedProjects | undefined {
  if (!current) return current;
  const items = updateSummaryCount(current.items, projectId, likeCount);
  return items === current.items ? current : { ...current, items: items ?? [] };
}

function updateLikedProjects(
  current: LikedProject[] | undefined,
  projectId: string,
  likeCount: number,
  liked: boolean,
): LikedProject[] | undefined {
  if (!current) return current;

  if (!liked) {
    const filtered = current.filter((item) => item.project.id !== projectId);
    return filtered.length === current.length ? current : filtered;
  }

  let changed = false;
  const next = current.map((item) => {
    if (item.project.id !== projectId || item.project.likesCount === likeCount) return item;
    changed = true;
    return { ...item, project: { ...item.project, likesCount: likeCount } };
  });

  return changed ? next : current;
}

/**
 * Applies authoritative RPC like state/count to every cached view of a project
 * so public cards, detail, related work, profile preview, and `/my-likes` stay
 * consistent without a page reload.
 */
function applyLikeResult(
  queryClient: ReturnType<typeof useQueryClient>,
  variables: LikeMutationVariables,
  result: LikeActionResult,
) {
  const { projectId, userId } = variables;

  queryClient.setQueryData(likeQueryKeys.state(userId, projectId), result.liked);

  queryClient.setQueriesData<PaginatedProjects>({ queryKey: projectQueryKeys.lists() }, (current) =>
    updatePaginatedCount(current, projectId, result.likeCount),
  );

  for (const queryKey of [
    projectQueryKeys.featured(),
    projectQueryKeys.latest(),
    [...projectQueryKeys.all, 'related'],
  ]) {
    queryClient.setQueriesData<ProjectSummary[]>({ queryKey }, (current) =>
      updateSummaryCount(current, projectId, result.likeCount),
    );
  }

  queryClient.setQueriesData<ProjectDetail | null>(
    { queryKey: projectQueryKeys.details() },
    (current) =>
      current && current.id === projectId && current.likesCount !== result.likeCount
        ? { ...current, likesCount: result.likeCount }
        : current,
  );

  queryClient.setQueriesData<LikedProject[]>(
    { queryKey: profileQueryKeys.likes(userId) },
    (current) => updateLikedProjects(current, projectId, result.likeCount, result.liked),
  );

  // Lists ordered by most-liked and the user's liked-project rows can change
  // membership/order after a toggle, so let active observers reconcile.
  void queryClient.invalidateQueries({ queryKey: projectQueryKeys.all });
  void queryClient.invalidateQueries({ queryKey: profileQueryKeys.likes(userId) });
}

export function useProjectLikeState(projectId: string, userId: string | null, enabled = true) {
  return useQuery({
    queryKey: likeQueryKeys.state(userId ?? 'guest', projectId),
    queryFn: () => fetchProjectLikeState(getLikeClientOrThrow(), userId ?? '', projectId),
    enabled: Boolean(projectId && userId) && enabled,
    retry: shouldRetry,
  });
}

export function useLikeProject() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ projectId }: LikeMutationVariables) =>
      likeProject(getLikeClientOrThrow(), projectId),
    onSuccess: (result, variables) => applyLikeResult(queryClient, variables, result),
  });
}

export function useUnlikeProject() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ projectId }: LikeMutationVariables) =>
      unlikeProject(getLikeClientOrThrow(), projectId),
    onSuccess: (result, variables) => applyLikeResult(queryClient, variables, result),
  });
}
