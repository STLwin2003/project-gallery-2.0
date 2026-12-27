import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { PROJECTS_PAGE_SIZE } from '@/features/projects/list-params';
import { getOptionalSupabaseClient } from '@/lib/supabase';
import {
  PortfolioDataError,
  fetchCategories,
  fetchProjectBySlug,
  fetchPublishedProjects,
  fetchRelatedProjects,
} from '@/services/projects.service';
import type { ProjectSort } from '@/types/project';

export const projectQueryKeys = {
  all: ['projects'] as const,
  categories: () => [...projectQueryKeys.all, 'categories'] as const,
  lists: () => [...projectQueryKeys.all, 'list'] as const,
  list: (params: PublishedProjectsQuery) =>
    [
      ...projectQueryKeys.lists(),
      params.search,
      params.categoryId,
      params.sort,
      params.page,
    ] as const,
  featured: () => [...projectQueryKeys.all, 'featured'] as const,
  latest: () => [...projectQueryKeys.all, 'latest'] as const,
  details: () => [...projectQueryKeys.all, 'detail'] as const,
  detail: (slug: string) => [...projectQueryKeys.details(), slug] as const,
  related: (projectId: string, categoryId: string | null) =>
    [...projectQueryKeys.all, 'related', projectId, categoryId] as const,
};

export interface PublishedProjectsQuery {
  search: string;
  categoryId: string | null;
  sort: ProjectSort;
  page: number;
}

export interface PublishedProjectsOptions {
  enabled?: boolean;
  pageSize?: number;
}

function getClientOrThrow() {
  const client = getOptionalSupabaseClient();
  if (!client) {
    throw new PortfolioDataError(
      'not-configured',
      'Supabase is not configured. Add your project URL and public key to .env.local.',
    );
  }
  return client;
}

function shouldRetry(failureCount: number, error: Error): boolean {
  if (error instanceof PortfolioDataError && error.code === 'not-configured') return false;
  return failureCount < 1;
}

export function useCategories() {
  return useQuery({
    queryKey: projectQueryKeys.categories(),
    queryFn: () => fetchCategories(getClientOrThrow()),
    retry: shouldRetry,
  });
}

export function useFeaturedProjects() {
  return useQuery({
    queryKey: projectQueryKeys.featured(),
    queryFn: async () => {
      const result = await fetchPublishedProjects(getClientOrThrow(), {
        featuredOnly: true,
        sort: 'newest',
        page: 1,
        pageSize: 3,
      });
      return result.items;
    },
    retry: shouldRetry,
  });
}

export function useLatestProjects() {
  return useQuery({
    queryKey: projectQueryKeys.latest(),
    queryFn: async () => {
      const result = await fetchPublishedProjects(getClientOrThrow(), {
        sort: 'newest',
        page: 1,
        pageSize: 3,
      });
      return result.items;
    },
    retry: shouldRetry,
  });
}

export function usePublishedProjects(
  params: PublishedProjectsQuery,
  options: PublishedProjectsOptions = {},
) {
  const pageSize = options.pageSize ?? PROJECTS_PAGE_SIZE;

  return useQuery({
    queryKey: projectQueryKeys.list(params),
    queryFn: () =>
      fetchPublishedProjects(getClientOrThrow(), {
        search: params.search,
        categoryId: params.categoryId,
        sort: params.sort,
        page: params.page,
        pageSize,
      }),
    enabled: options.enabled ?? true,
    placeholderData: keepPreviousData,
    retry: shouldRetry,
  });
}

export function useProjectBySlug(slug: string) {
  return useQuery({
    queryKey: projectQueryKeys.detail(slug),
    queryFn: () => fetchProjectBySlug(getClientOrThrow(), slug),
    enabled: Boolean(slug),
    retry: shouldRetry,
  });
}

export function useRelatedProjects(project: { id: string; categoryId: string | null } | null) {
  return useQuery({
    queryKey: projectQueryKeys.related(project?.id ?? 'none', project?.categoryId ?? null),
    queryFn: () =>
      fetchRelatedProjects(getClientOrThrow(), project ?? { id: '', categoryId: null }, 3),
    enabled: project !== null,
    retry: shouldRetry,
  });
}
