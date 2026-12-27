import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import type * as AdminCategoriesServiceModule from '@/services/admin-categories.service';
import type * as AdminProjectsServiceModule from '@/services/admin-projects.service';
import type * as NotificationsServiceModule from '@/services/notifications.service';
import type * as StorageServiceModule from '@/services/storage.service';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AdminDataError } from '@/services/admin-error';
import { deleteAdminProject, fetchAdminProjects } from '@/services/admin-projects.service';
import { fetchAdminCategories } from '@/services/admin-categories.service';
import { fetchUnreadNotificationCount } from '@/services/notifications.service';
import { deleteProjectImageObjects } from '@/services/storage.service';
import { makeAdminCategory, makeAdminProject } from '@/test/admin-fixtures';
import { makeAdminAuth, renderRoute } from '@/test/render-route';

vi.mock('@/lib/env', () => ({
  isSupabaseConfigured: true,
  supabaseKeyIssue: false,
  supabaseEnv: { url: 'https://demo.supabase.co', anonKey: 'sb_publishable_demo' },
  appEnv: {
    supabaseUrl: 'https://demo.supabase.co',
    supabaseAnonKey: 'sb_publishable_demo',
    siteUrl: 'http://localhost:5173',
  },
  envIssues: [],
}));

vi.mock('@/lib/supabase', () => ({
  getOptionalSupabaseClient: () => ({}) as never,
}));

vi.mock('@/services/admin-projects.service', async (importOriginal) => {
  const actual = await importOriginal<typeof AdminProjectsServiceModule>();
  return {
    ...actual,
    fetchAdminProjects: vi.fn(),
    deleteAdminProject: vi.fn(),
  };
});

vi.mock('@/services/admin-categories.service', async (importOriginal) => {
  const actual = await importOriginal<typeof AdminCategoriesServiceModule>();
  return { ...actual, fetchAdminCategories: vi.fn() };
});

vi.mock('@/services/storage.service', async (importOriginal) => {
  const actual = await importOriginal<typeof StorageServiceModule>();
  return { ...actual, deleteProjectImageObjects: vi.fn() };
});

vi.mock('@/services/notifications.service', async (importOriginal) => {
  const actual = await importOriginal<typeof NotificationsServiceModule>();
  return {
    ...actual,
    fetchUnreadNotificationCount: vi.fn().mockResolvedValue(2),
    fetchNotifications: vi.fn().mockResolvedValue([]),
  };
});

const fetchProjectsMock = vi.mocked(fetchAdminProjects);
const deleteProjectMock = vi.mocked(deleteAdminProject);
const fetchCategoriesMock = vi.mocked(fetchAdminCategories);
const deleteObjectsMock = vi.mocked(deleteProjectImageObjects);
const unreadCountMock = vi.mocked(fetchUnreadNotificationCount);

beforeEach(() => {
  fetchProjectsMock.mockReset();
  deleteProjectMock.mockReset();
  fetchCategoriesMock.mockReset();
  deleteObjectsMock.mockReset();
  unreadCountMock.mockReset();
  fetchCategoriesMock.mockResolvedValue([
    makeAdminCategory(),
    makeAdminCategory({ id: 'cat-tools', name: 'Tools', slug: 'tools', projectCount: 1 }),
  ]);
  fetchProjectsMock.mockResolvedValue({
    items: [
      makeAdminProject({
        id: 'project-1',
        slug: 'atlas-notes',
        title: 'Atlas Notes',
        status: 'published',
        isFeatured: true,
      }),
      makeAdminProject({
        id: 'project-2',
        slug: 'draft-build',
        title: 'Draft Build',
        status: 'draft',
        isFeatured: false,
        likesCount: 2,
      }),
    ],
    total: 2,
    page: 1,
    pageSize: 8,
    totalPages: 1,
  });
  deleteProjectMock.mockResolvedValue({ storageCleanupFailed: false });
  deleteObjectsMock.mockResolvedValue(true);
  unreadCountMock.mockResolvedValue(2);
});

describe('AdminProjectsPage', () => {
  it('lists projects with status, metadata, actions, and sidebar badges', async () => {
    renderRoute(['/admin/projects'], { auth: makeAdminAuth() });

    expect(
      await screen.findByRole('heading', { level: 1, name: /all projects\./i }),
    ).toBeInTheDocument();
    expect(document.title).toBe('Manage projects — ProjectHub');
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Atlas Notes' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/2 projects/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Draft Build' })).toBeInTheDocument();
    expect(screen.getByText('Featured')).toBeInTheDocument();
    expect(screen.getAllByText('Published').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Draft').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByRole('link', { name: /preview/i })[0]).toHaveAttribute(
      'href',
      '/projects/atlas-notes',
    );
    expect(screen.getAllByRole('link', { name: /^edit$/i })[0]).toHaveAttribute(
      'href',
      '/admin/projects/project-1/edit',
    );

    const adminNav = screen.getByRole('navigation', { name: 'Administrator' });
    expect(within(adminNav).getByRole('link', { name: 'Overview' })).toHaveAttribute(
      'href',
      '/admin',
    );
    expect(within(adminNav).getByRole('link', { name: /notifications/i })).toBeInTheDocument();
    expect(await within(adminNav).findByLabelText('2 unread notifications')).toHaveTextContent('2');
  });

  it('passes URL filters to the query and updates them from the filter form', async () => {
    const { router } = renderRoute(
      ['/admin/projects?q=atlas&status=draft&category=cat-web&page=2'],
      { auth: makeAdminAuth() },
    );

    await screen.findByRole('heading', { level: 1, name: /all projects\./i });
    expect(fetchProjectsMock).toHaveBeenCalledWith(expect.anything(), {
      search: 'atlas',
      status: 'draft',
      categoryId: 'cat-web',
      page: 2,
      pageSize: 8,
    });

    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'published' } });
    await waitFor(() => {
      expect(router.state.location.search).toContain('status=published');
      expect(router.state.location.search).not.toContain('page=2');
    });

    fireEvent.click(screen.getByRole('button', { name: /reset filters/i }));
    await waitFor(() => {
      expect(router.state.location.search).toBe('');
    });
  });

  it('confirms and deletes a project, then reports success', async () => {
    renderRoute(['/admin/projects'], { auth: makeAdminAuth() });

    await screen.findByRole('heading', { level: 2, name: 'Atlas Notes' });
    fireEvent.click(screen.getAllByRole('button', { name: /^delete$/i })[0]!);

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent(/delete “atlas notes”\?/i);
    fireEvent.click(within(dialog).getByRole('button', { name: /delete project/i }));

    await waitFor(() => {
      expect(deleteProjectMock).toHaveBeenCalledWith(expect.anything(), 'project-1');
    });
    expect(await screen.findByText('“Atlas Notes” was deleted.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('mentions storage cleanup failures and keeps the dialog open on errors', async () => {
    deleteProjectMock.mockRejectedValueOnce(
      new AdminDataError('delete-failed', 'We couldn’t delete this project. Please try again.'),
    );
    renderRoute(['/admin/projects'], { auth: makeAdminAuth() });

    await screen.findByRole('heading', { level: 2, name: 'Atlas Notes' });
    fireEvent.click(screen.getAllByRole('button', { name: /^delete$/i })[0]!);
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: /delete project/i }),
    );

    expect(
      await screen.findByText('We couldn’t delete this project. Please try again.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /cancel/i }));

    deleteProjectMock.mockResolvedValueOnce({ storageCleanupFailed: true });
    fireEvent.click(screen.getAllByRole('button', { name: /^delete$/i })[0]!);
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: /delete project/i }),
    );
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(
      await screen.findByText(/was deleted, but one or more storage files could not be removed/i),
    ).toBeInTheDocument();
  });

  it('shows helpful empty and error states', async () => {
    fetchProjectsMock.mockResolvedValueOnce({
      items: [],
      total: 0,
      page: 1,
      pageSize: 8,
      totalPages: 0,
    });
    const view = renderRoute(['/admin/projects?q=missing'], { auth: makeAdminAuth() });

    expect(
      await screen.findByRole('heading', { level: 2, name: /no projects match these filters/i }),
    ).toBeInTheDocument();
    view.unmount();

    fetchProjectsMock.mockRejectedValue(
      new AdminDataError('load-failed', 'We couldn’t load project data. Please try again.'),
    );
    renderRoute(['/admin/projects'], { auth: makeAdminAuth() });

    expect(
      await screen.findByRole(
        'heading',
        { level: 2, name: /we couldn’t load projects/i },
        { timeout: 3000 },
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
  });
});
