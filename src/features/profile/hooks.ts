import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { getOptionalSupabaseClient } from '@/lib/supabase';
import {
  ProfileDataError,
  fetchMyLikedProjects,
  fetchProfile,
  updateProfile,
} from '@/services/profile.service';
import type { ProfileUpdateInput } from '@/types/profile';

export const profileQueryKeys = {
  all: ['profile'] as const,
  detail: (userId: string) => [...profileQueryKeys.all, userId] as const,
  likes: (userId: string) => [...profileQueryKeys.all, userId, 'likes'] as const,
};

function getProfileClientOrThrow() {
  const client = getOptionalSupabaseClient();
  if (!client) {
    throw new ProfileDataError(
      'not-configured',
      'Accounts aren’t connected yet. Add your Supabase URL and public key to .env.local and restart the dev server.',
    );
  }
  return client;
}

function shouldRetry(failureCount: number, error: Error): boolean {
  if (error instanceof ProfileDataError && error.code === 'not-configured') return false;
  return failureCount < 1;
}

export function useProfile(userId: string) {
  return useQuery({
    queryKey: profileQueryKeys.detail(userId),
    queryFn: () => fetchProfile(getProfileClientOrThrow(), userId),
    enabled: Boolean(userId),
    retry: shouldRetry,
  });
}

export function useUpdateProfile(userId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: ProfileUpdateInput) =>
      updateProfile(getProfileClientOrThrow(), userId, input),
    onSuccess: (profile) => {
      queryClient.setQueryData(profileQueryKeys.detail(userId), profile);
    },
  });
}

export function useMyLikedProjects(userId: string) {
  return useQuery({
    queryKey: profileQueryKeys.likes(userId),
    queryFn: () => fetchMyLikedProjects(getProfileClientOrThrow(), userId),
    enabled: Boolean(userId),
    retry: shouldRetry,
  });
}
