import type { User } from '@supabase/supabase-js';

import { makeProjectSummary } from '@/test/project-fixtures';
import type { ProjectSummary } from '@/types/project';
import type { LikedProject, UserProfile } from '@/types/profile';

export function makeAuthUser(overrides: Partial<User> = {}): User {
  return {
    id: 'user-1',
    email: 'owner@example.com',
    created_at: '2026-01-02T03:04:05Z',
    ...overrides,
  } as User;
}

export function makeUserProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    id: 'user-1',
    username: 'owner_one',
    avatarUrl: 'https://images.example.com/avatar.webp',
    bio: 'Building calm tools for busy people.',
    createdAt: '2026-01-02T03:04:05Z',
    updatedAt: '2026-02-03T04:05:06Z',
    ...overrides,
  };
}

export function makeLikedProject(
  overrides: Partial<Omit<LikedProject, 'project'>> & { project?: Partial<ProjectSummary> } = {},
): LikedProject {
  const { project: projectOverrides, ...rest } = overrides;
  return {
    likeId: 'like-1',
    likedAt: '2026-04-01T10:00:00Z',
    project: makeProjectSummary(projectOverrides),
    ...rest,
  };
}
