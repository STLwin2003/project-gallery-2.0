import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import type * as AdminCategoriesServiceModule from '@/services/admin-categories.service';
import type * as NotificationsServiceModule from '@/services/notifications.service';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AdminDataError } from '@/services/admin-error';
import {
  createAdminCategory,
  deleteAdminCategory,
  fetchAdminCategories,
  reassignAndDeleteCategory,
  updateAdminCategory,
} from '@/services/admin-categories.service';
import { fetchNotifications, fetchUnreadNotificationCount } from '@/services/notifications.service';
import { makeAdminCategory } from '@/test/admin-fixtures';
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

vi.mock('@/services/admin-categories.service', async (importOriginal) => {
  const actual = await importOriginal<typeof AdminCategoriesServiceModule>();
  return {
    ...actual,
    fetchAdminCategories: vi.fn(),
    createAdminCategory: vi.fn(),
    updateAdminCategory: vi.fn(),
    deleteAdminCategory: vi.fn(),
    reassignAndDeleteCategory: vi.fn(),
  };
});

vi.mock('@/services/notifications.service', async (importOriginal) => {
  const actual = await importOriginal<typeof NotificationsServiceModule>();
  return {
    ...actual,
    fetchUnreadNotificationCount: vi.fn().mockResolvedValue(0),
    fetchNotifications: vi.fn().mockResolvedValue([]),
  };
});

const fetchCategoriesMock = vi.mocked(fetchAdminCategories);
const createCategoryMock = vi.mocked(createAdminCategory);
const updateCategoryMock = vi.mocked(updateAdminCategory);
const deleteCategoryMock = vi.mocked(deleteAdminCategory);
const reassignMock = vi.mocked(reassignAndDeleteCategory);
const unreadMock = vi.mocked(fetchUnreadNotificationCount);
const notificationsMock = vi.mocked(fetchNotifications);

const webCategory = makeAdminCategory({
  id: 'cat-web',
  name: 'Web Apps',
  slug: 'web-apps',
  projectCount: 2,
});
const toolsCategory = makeAdminCategory({
  id: 'cat-tools',
  name: 'Tools',
  slug: 'tools',
  description: 'Small utilities.',
  projectCount: 0,
});

beforeEach(() => {
  fetchCategoriesMock.mockReset();
  createCategoryMock.mockReset();
  updateCategoryMock.mockReset();
  deleteCategoryMock.mockReset();
  reassignMock.mockReset();
  unreadMock.mockReset();
  notificationsMock.mockReset();
  fetchCategoriesMock.mockResolvedValue([webCategory, toolsCategory]);
  createCategoryMock.mockResolvedValue(
    makeAdminCategory({ id: 'cat-new', name: 'Experiments', slug: 'experiments', projectCount: 0 }),
  );
  updateCategoryMock.mockResolvedValue({ ...webCategory, name: 'Web Products' });
  deleteCategoryMock.mockResolvedValue(undefined);
  reassignMock.mockResolvedValue({ movedProjects: 2 });
  unreadMock.mockResolvedValue(0);
  notificationsMock.mockResolvedValue([]);
});

describe('AdminCategoriesPage', () => {
  it('lists categories with project counts and links to filtered projects', async () => {
    renderRoute(['/admin/categories'], { auth: makeAdminAuth() });

    expect(
      await screen.findByRole('heading', { level: 1, name: /manage categories\./i }),
    ).toBeInTheDocument();
    expect(await screen.findByRole('heading', { level: 2, name: 'Web Apps' })).toBeInTheDocument();
    expect(screen.getByText('2 projects — view in projects')).toHaveAttribute(
      'href',
      '/admin/projects?category=cat-web',
    );
    expect(screen.getByRole('button', { name: 'Edit Web Apps' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete Tools' })).toBeInTheDocument();
  });

  it('creates a category with an auto-suggested slug and reports duplicates', async () => {
    renderRoute(['/admin/categories'], { auth: makeAdminAuth() });
    await screen.findByRole('heading', { level: 2, name: 'Web Apps' });

    fireEvent.click(screen.getByRole('button', { name: /new category/i }));
    const form = screen.getByRole('form', { name: /create category/i });
    fireEvent.change(within(form).getByLabelText('Name'), {
      target: { value: 'Experiments' },
    });
    expect(within(form).getByLabelText('Slug')).toHaveValue('experiments');
    fireEvent.change(within(form).getByLabelText('Description'), {
      target: { value: 'Weekend prototypes.' },
    });
    fireEvent.click(within(form).getByRole('button', { name: /create category/i }));

    await waitFor(() => {
      expect(createCategoryMock).toHaveBeenCalledWith(expect.anything(), {
        name: 'Experiments',
        slug: 'experiments',
        description: 'Weekend prototypes.',
      });
    });
    expect(await screen.findByText('“Experiments” was created.')).toBeInTheDocument();

    createCategoryMock.mockRejectedValueOnce(
      new AdminDataError(
        'duplicate',
        'A category with that name or slug already exists. Choose another.',
      ),
    );
    fireEvent.click(screen.getByRole('button', { name: /new category/i }));
    const secondForm = screen.getByRole('form', { name: /create category/i });
    fireEvent.change(within(secondForm).getByLabelText('Name'), {
      target: { value: 'Tools' },
    });
    fireEvent.click(within(secondForm).getByRole('button', { name: /create category/i }));

    expect(
      await screen.findByText('A category with that name or slug already exists. Choose another.'),
    ).toBeInTheDocument();
  });

  it('validates and saves edits to an existing category', async () => {
    renderRoute(['/admin/categories'], { auth: makeAdminAuth() });
    await screen.findByRole('heading', { level: 2, name: 'Web Apps' });

    fireEvent.click(screen.getByRole('button', { name: 'Edit Web Apps' }));
    const form = screen.getByRole('form', { name: 'Edit Web Apps' });
    fireEvent.change(within(form).getByLabelText('Name'), {
      target: { value: 'Web Products' },
    });
    fireEvent.click(within(form).getByRole('button', { name: /save category/i }));

    await waitFor(() => {
      expect(updateCategoryMock).toHaveBeenCalledWith(expect.anything(), 'cat-web', {
        name: 'Web Products',
        slug: 'web-apps',
        description: 'Full-stack and frontend web applications.',
      });
    });
    expect(await screen.findByText('“Web Products” was updated.')).toBeInTheDocument();
  });

  it('deletes an unused category after confirmation', async () => {
    renderRoute(['/admin/categories'], { auth: makeAdminAuth() });
    await screen.findByRole('heading', { level: 2, name: 'Tools' });

    fireEvent.click(screen.getByRole('button', { name: 'Delete Tools' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent(/delete “tools”\?/i);
    fireEvent.click(within(dialog).getByRole('button', { name: /delete category/i }));

    await waitFor(() => {
      expect(deleteCategoryMock).toHaveBeenCalledWith(expect.anything(), 'cat-tools');
    });
    expect(await screen.findByText('“Tools” was deleted.')).toBeInTheDocument();
  });

  it('requires a reassignment target before deleting a category in use', async () => {
    renderRoute(['/admin/categories'], { auth: makeAdminAuth() });
    await screen.findByRole('heading', { level: 2, name: 'Web Apps' });

    fireEvent.click(screen.getByRole('button', { name: 'Delete Web Apps' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent(/reassign its projects/i);
    const confirm = within(dialog).getByRole('button', { name: /reassign and delete/i });
    expect(confirm).toBeDisabled();

    fireEvent.change(within(dialog).getByLabelText(/move projects to/i), {
      target: { value: 'cat-tools' },
    });
    expect(confirm).toBeEnabled();
    fireEvent.click(confirm);

    await waitFor(() => {
      expect(reassignMock).toHaveBeenCalledWith(expect.anything(), 'cat-web', 'cat-tools');
    });
    expect(
      await screen.findByText('“Web Apps” was deleted and 2 projects were reassigned.'),
    ).toBeInTheDocument();
  });

  it('explains when an in-use category cannot be reassigned because it is the only one', async () => {
    fetchCategoriesMock.mockResolvedValue([webCategory]);
    renderRoute(['/admin/categories'], { auth: makeAdminAuth() });
    await screen.findByRole('heading', { level: 2, name: 'Web Apps' });

    fireEvent.click(screen.getByRole('button', { name: 'Delete Web Apps' }));
    const dialog = screen.getByRole('dialog');

    expect(dialog).toHaveTextContent(/this is the only category/i);
    expect(within(dialog).getByRole('button', { name: /reassign and delete/i })).toBeDisabled();
    expect(reassignMock).not.toHaveBeenCalled();
  });

  it('keeps the delete dialog open with a safe error when deletion fails', async () => {
    deleteCategoryMock.mockRejectedValueOnce(
      new AdminDataError('delete-failed', 'We couldn’t delete this category. Please try again.'),
    );
    renderRoute(['/admin/categories'], { auth: makeAdminAuth() });
    await screen.findByRole('heading', { level: 2, name: 'Tools' });

    fireEvent.click(screen.getByRole('button', { name: 'Delete Tools' }));
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: /delete category/i }),
    );

    expect(
      await screen.findByText('We couldn’t delete this category. Please try again.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});
