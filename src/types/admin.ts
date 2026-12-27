import type { Category, ProjectDetail, ProjectStatus, ProjectSummary } from '@/types/project';

export type AdminProjectStatusFilter = 'all' | ProjectStatus;

export interface AdminProject extends ProjectDetail {
  updatedAt: string;
}

export interface AdminProjectListParams {
  search?: string;
  status?: AdminProjectStatusFilter;
  categoryId?: string | null;
  page?: number;
  pageSize?: number;
}

export interface PaginatedAdminProjects {
  items: AdminProject[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface AdminProjectInput {
  title: string;
  slug: string;
  shortDescription: string;
  description: string;
  objectives: string | null;
  categoryId: string | null;
  coverImage: string | null;
  coverStoragePath: string | null;
  technologies: string[];
  githubUrl: string | null;
  demoUrl: string | null;
  status: ProjectStatus;
  isFeatured: boolean;
}

export interface AdminProjectImageInput {
  projectId: string;
  imageUrl: string;
  storagePath: string;
  altText: string | null;
  displayOrder: number;
}

export interface AdminCategory extends Category {
  projectCount: number;
  createdAt: string;
}

export interface AdminCategoryInput {
  name: string;
  slug: string;
  description: string | null;
}

export interface AdminMetrics {
  totalProjects: number;
  publishedProjects: number;
  draftProjects: number;
  archivedProjects: number;
  featuredProjects: number;
  registeredUsers: number;
  totalLikes: number;
}

export interface AdminStatusCount {
  status: ProjectStatus;
  count: number;
}

export interface AdminCategoryBreakdown {
  categoryId: string | null;
  name: string;
  slug: string | null;
  count: number;
}

export interface AdminMonthlyLikes {
  month: string;
  label: string;
  count: number;
  cumulative: number;
}

export interface AdminOverview {
  metrics: AdminMetrics;
  statusCounts: AdminStatusCount[];
  categoryBreakdown: AdminCategoryBreakdown[];
  mostLikedProjects: ProjectSummary[];
  recentProjects: ProjectSummary[];
  monthlyLikes: AdminMonthlyLikes[];
}
