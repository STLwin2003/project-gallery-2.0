export type ProjectStatus = 'draft' | 'published' | 'archived';
export type ProjectSort = 'newest' | 'most-liked';

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
}

export interface ProjectImage {
  id: string;
  imageUrl: string;
  storagePath: string;
  altText: string | null;
  displayOrder: number;
}

export interface ProjectSummary {
  id: string;
  slug: string;
  title: string;
  shortDescription: string;
  categoryId: string | null;
  category: Category | null;
  coverImage: string | null;
  technologies: string[];
  status: ProjectStatus;
  isFeatured: boolean;
  likesCount: number;
  publishedAt: string | null;
  createdAt: string;
}

export interface ProjectDetail extends ProjectSummary {
  description: string;
  objectives: string | null;
  coverStoragePath: string | null;
  githubUrl: string | null;
  demoUrl: string | null;
  images: ProjectImage[];
}

export interface ProjectListParams {
  search?: string;
  categoryId?: string | null;
  sort?: ProjectSort;
  page?: number;
  pageSize?: number;
  featuredOnly?: boolean;
}

export interface PaginatedProjects {
  items: ProjectSummary[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
