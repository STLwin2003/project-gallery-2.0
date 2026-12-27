import type { ProjectSummary } from '@/types/project';

export interface UserProfile {
  id: string;
  username: string;
  avatarUrl: string | null;
  bio: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProfileUpdateInput {
  username: string;
  bio: string | null;
  avatarUrl: string | null;
}

export interface LikedProject {
  likeId: string;
  likedAt: string;
  project: ProjectSummary;
}
