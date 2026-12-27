import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { notificationQueryKeys } from '@/features/notifications/hooks';
import { profileQueryKeys } from '@/features/profile/hooks';
import { projectQueryKeys } from '@/features/projects/hooks';
import { getOptionalSupabaseClient } from '@/lib/supabase';
import { AdminDataError } from '@/services/admin-error';
import {
  createAdminCategory,
  deleteAdminCategory,
  fetchAdminCategories,
  reassignAndDeleteCategory,
  updateAdminCategory,
} from '@/services/admin-categories.service';
import { fetchAdminOverview } from '@/services/admin-overview.service';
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
import { deleteProjectImageObjects, uploadProjectImage } from '@/services/storage.service';
import type {
  AdminCategoryInput,
  AdminProjectImageInput,
  AdminProjectInput,
  AdminProjectListParams,
} from '@/types/admin';

export const adminQueryKeys = {
  all: ['admin'] as const,
  projects: () => [...adminQueryKeys.all, 'projects'] as const,
  projectLists: () => [...adminQueryKeys.projects(), 'list'] as const,
  projectList: (params: Required<Pick<AdminProjectListParams, 'page'>> & AdminProjectListParams) =>
    [
      ...adminQueryKeys.projectLists(),
      params.search ?? '',
      params.status ?? 'all',
      params.categoryId ?? null,
      params.page,
    ] as const,
  project: (projectId: string) => [...adminQueryKeys.projects(), 'detail', projectId] as const,
  categories: () => [...adminQueryKeys.all, 'categories'] as const,
  overview: () => [...adminQueryKeys.all, 'overview'] as const,
};

function getAdminClientOrThrow() {
  const client = getOptionalSupabaseClient();
  if (!client) {
    throw new AdminDataError(
      'not-configured',
      'Administrator tools aren’t connected yet. Add your Supabase URL and public key to .env.local and restart the dev server.',
    );
  }
  return client;
}

function shouldRetry(failureCount: number, error: Error): boolean {
  if (error instanceof AdminDataError && error.code === 'not-configured') return false;
  return failureCount < 1;
}

function invalidateContentQueries(queryClient: ReturnType<typeof useQueryClient>) {
  void queryClient.invalidateQueries({ queryKey: adminQueryKeys.all });
  void queryClient.invalidateQueries({ queryKey: projectQueryKeys.all });
  void queryClient.invalidateQueries({ queryKey: profileQueryKeys.all });
  void queryClient.invalidateQueries({ queryKey: notificationQueryKeys.all });
}

export function useAdminProjects(params: AdminProjectListParams) {
  const normalized = { ...params, page: Math.max(1, params.page ?? 1) };
  return useQuery({
    queryKey: adminQueryKeys.projectList(normalized),
    queryFn: () => fetchAdminProjects(getAdminClientOrThrow(), normalized),
    placeholderData: keepPreviousData,
    retry: shouldRetry,
  });
}

export function useAdminProject(projectId: string) {
  return useQuery({
    queryKey: adminQueryKeys.project(projectId),
    queryFn: () => fetchAdminProject(getAdminClientOrThrow(), projectId),
    enabled: Boolean(projectId),
    retry: shouldRetry,
  });
}

export function useCreateAdminProject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: AdminProjectInput) => createAdminProject(getAdminClientOrThrow(), input),
    onSuccess: (project) => {
      queryClient.setQueryData(adminQueryKeys.project(project.id), project);
      invalidateContentQueries(queryClient);
    },
  });
}

export function useUpdateAdminProject(projectId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: AdminProjectInput) =>
      updateAdminProject(getAdminClientOrThrow(), projectId, input),
    onSuccess: (project) => {
      queryClient.setQueryData(adminQueryKeys.project(projectId), project);
      invalidateContentQueries(queryClient);
    },
  });
}

export function useDeleteAdminProject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (projectId: string) => deleteAdminProject(getAdminClientOrThrow(), projectId),
    onSuccess: (_result, projectId) => {
      queryClient.removeQueries({ queryKey: adminQueryKeys.project(projectId) });
      invalidateContentQueries(queryClient);
    },
  });
}

export function useUploadProjectImage() {
  return useMutation({
    mutationFn: (variables: { folderId: string; file: File; kind: 'cover' | 'screenshot' }) =>
      uploadProjectImage(getAdminClientOrThrow(), variables),
  });
}

export function useRemoveProjectImageObjects() {
  return useMutation({
    mutationFn: (storagePaths: string[]) =>
      deleteProjectImageObjects(getAdminClientOrThrow(), storagePaths),
  });
}

export function useCreateAdminProjectImage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: AdminProjectImageInput) =>
      createAdminProjectImage(getAdminClientOrThrow(), input),
    onSuccess: () => invalidateContentQueries(queryClient),
  });
}

export function useUpdateAdminProjectImage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (variables: { imageId: string; altText: string | null; displayOrder: number }) =>
      updateAdminProjectImage(getAdminClientOrThrow(), variables.imageId, {
        altText: variables.altText,
        displayOrder: variables.displayOrder,
      }),
    onSuccess: () => invalidateContentQueries(queryClient),
  });
}

export function useDeleteAdminProjectImage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (imageId: string) => deleteAdminProjectImage(getAdminClientOrThrow(), imageId),
    onSuccess: () => invalidateContentQueries(queryClient),
  });
}

export function useAdminCategories() {
  return useQuery({
    queryKey: adminQueryKeys.categories(),
    queryFn: () => fetchAdminCategories(getAdminClientOrThrow()),
    retry: shouldRetry,
  });
}

export function useCreateAdminCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: AdminCategoryInput) => createAdminCategory(getAdminClientOrThrow(), input),
    onSuccess: () => invalidateContentQueries(queryClient),
  });
}

export function useUpdateAdminCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (variables: { categoryId: string; input: AdminCategoryInput }) =>
      updateAdminCategory(getAdminClientOrThrow(), variables.categoryId, variables.input),
    onSuccess: () => invalidateContentQueries(queryClient),
  });
}

export function useDeleteAdminCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (categoryId: string) => deleteAdminCategory(getAdminClientOrThrow(), categoryId),
    onSuccess: () => invalidateContentQueries(queryClient),
  });
}

export function useReassignAndDeleteCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (variables: { categoryId: string; targetCategoryId: string }) =>
      reassignAndDeleteCategory(
        getAdminClientOrThrow(),
        variables.categoryId,
        variables.targetCategoryId,
      ),
    onSuccess: () => invalidateContentQueries(queryClient),
  });
}

export function useAdminOverview() {
  return useQuery({
    queryKey: adminQueryKeys.overview(),
    queryFn: () => fetchAdminOverview(getAdminClientOrThrow()),
    retry: shouldRetry,
  });
}
