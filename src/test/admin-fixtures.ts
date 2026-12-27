import type { AdminCategory, AdminOverview, AdminProject } from '@/types/admin';
import type { AppNotification } from '@/types/notification';
import { makeProjectDetail, makeProjectSummary } from '@/test/project-fixtures';

export function makeAdminProject(overrides: Partial<AdminProject> = {}): AdminProject {
  return {
    ...makeProjectDetail(),
    status: 'draft',
    isFeatured: false,
    updatedAt: '2026-04-02T09:30:00Z',
    ...overrides,
  };
}

export function makeAdminCategory(overrides: Partial<AdminCategory> = {}): AdminCategory {
  return {
    id: 'cat-web',
    name: 'Web Apps',
    slug: 'web-apps',
    description: 'Full-stack and frontend web applications.',
    projectCount: 2,
    createdAt: '2026-01-05T08:00:00Z',
    ...overrides,
  };
}

export function makeAppNotification(overrides: Partial<AppNotification> = {}): AppNotification {
  return {
    id: 'notification-1',
    recipientId: 'admin-1',
    actorId: 'user-1',
    projectId: 'project-1',
    project: { slug: 'atlas-notes', title: 'Atlas Notes', status: 'published' },
    likeId: 'like-1',
    type: 'project_like',
    message: 'owner_one liked your project Atlas Notes.',
    isRead: false,
    createdAt: '2026-04-03T11:15:00Z',
    ...overrides,
  };
}

export function makeAdminOverview(overrides: Partial<AdminOverview> = {}): AdminOverview {
  const published = makeProjectSummary({
    id: 'project-1',
    slug: 'atlas-notes',
    title: 'Atlas Notes',
    likesCount: 7,
  });
  const draft = makeProjectSummary({
    id: 'project-2',
    slug: 'draft-build',
    title: 'Draft Build',
    status: 'draft',
    isFeatured: false,
    likesCount: 1,
    publishedAt: null,
    categoryId: null,
    category: null,
  });
  return {
    metrics: {
      totalProjects: 2,
      publishedProjects: 1,
      draftProjects: 1,
      archivedProjects: 0,
      featuredProjects: 1,
      registeredUsers: 4,
      totalLikes: 8,
    },
    statusCounts: [
      { status: 'published', count: 1 },
      { status: 'draft', count: 1 },
      { status: 'archived', count: 0 },
    ],
    categoryBreakdown: [
      { categoryId: 'cat-web', name: 'Web Apps', slug: 'web-apps', count: 1 },
      { categoryId: null, name: 'Uncategorized', slug: null, count: 1 },
    ],
    mostLikedProjects: [published, draft],
    recentProjects: [draft, published],
    monthlyLikes: [
      { month: '2026-03', label: 'Mar 2026', count: 3, cumulative: 3 },
      { month: '2026-04', label: 'Apr 2026', count: 5, cumulative: 8 },
    ],
    ...overrides,
  };
}
