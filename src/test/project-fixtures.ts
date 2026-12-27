import type {
  Category,
  PaginatedProjects,
  ProjectDetail,
  ProjectImage,
  ProjectSummary,
} from '@/types/project';

export function makeCategory(overrides: Partial<Category> = {}): Category {
  return {
    id: 'cat-web',
    name: 'Web Apps',
    slug: 'web-apps',
    description: 'Full-stack and frontend web applications.',
    ...overrides,
  };
}

export function makeProjectSummary(overrides: Partial<ProjectSummary> = {}): ProjectSummary {
  return {
    id: 'project-1',
    slug: 'atlas-notes',
    title: 'Atlas Notes',
    shortDescription: 'A calm workspace for research notes and linked ideas.',
    categoryId: 'cat-web',
    category: makeCategory(),
    coverImage: 'https://images.example.com/atlas-cover.webp',
    technologies: ['React', 'TypeScript', 'Supabase'],
    status: 'published',
    isFeatured: true,
    likesCount: 7,
    publishedAt: '2026-03-15T12:00:00Z',
    createdAt: '2026-03-01T12:00:00Z',
    ...overrides,
  };
}

export function makeProjectImage(overrides: Partial<ProjectImage> = {}): ProjectImage {
  return {
    id: 'image-1',
    imageUrl: 'https://images.example.com/atlas-1.webp',
    storagePath: 'projects/atlas/1.webp',
    altText: 'Dashboard view',
    displayOrder: 0,
    ...overrides,
  };
}

export function makeProjectDetail(overrides: Partial<ProjectDetail> = {}): ProjectDetail {
  const summary = makeProjectSummary();
  return {
    ...summary,
    description:
      'Atlas Notes helps researchers capture ideas and connect them.\nIt stays fast and focused.',
    objectives: 'Make research notes pleasant to revisit.\nKeep every note easy to find.',
    coverStoragePath: 'projects/atlas/cover.webp',
    githubUrl: 'https://github.com/example/atlas-notes',
    demoUrl: 'https://atlas.example.com',
    images: [
      makeProjectImage(),
      makeProjectImage({
        id: 'image-2',
        imageUrl: 'https://images.example.com/atlas-2.webp',
        storagePath: 'projects/atlas/2.webp',
        altText: 'Graph view',
        displayOrder: 1,
      }),
    ],
    ...overrides,
  };
}

export function makeProjectPage(overrides: Partial<PaginatedProjects> = {}): PaginatedProjects {
  return {
    items: [],
    total: 0,
    page: 1,
    pageSize: 6,
    totalPages: 0,
    ...overrides,
  };
}
