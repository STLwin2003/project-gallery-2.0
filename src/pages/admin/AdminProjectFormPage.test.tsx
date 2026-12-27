import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import type * as AdminCategoriesServiceModule from '@/services/admin-categories.service';
import type * as AdminProjectsServiceModule from '@/services/admin-projects.service';
import type * as NotificationsServiceModule from '@/services/notifications.service';
import type * as StorageServiceModule from '@/services/storage.service';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AdminDataError } from '@/services/admin-error';
import { fetchAdminCategories } from '@/services/admin-categories.service';
import {
  createAdminProject,
  createAdminProjectImage,
  deleteAdminProjectImage,
  fetchAdminProject,
  updateAdminProject,
} from '@/services/admin-projects.service';
import { fetchNotifications, fetchUnreadNotificationCount } from '@/services/notifications.service';
import { deleteProjectImageObjects, uploadProjectImage } from '@/services/storage.service';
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
    fetchAdminProject: vi.fn(),
    createAdminProject: vi.fn(),
    updateAdminProject: vi.fn(),
    createAdminProjectImage: vi.fn(),
    updateAdminProjectImage: vi.fn(),
    deleteAdminProjectImage: vi.fn(),
  };
});

vi.mock('@/services/admin-categories.service', async (importOriginal) => {
  const actual = await importOriginal<typeof AdminCategoriesServiceModule>();
  return { ...actual, fetchAdminCategories: vi.fn() };
});

vi.mock('@/services/storage.service', async (importOriginal) => {
  const actual = await importOriginal<typeof StorageServiceModule>();
  return {
    ...actual,
    uploadProjectImage: vi.fn(),
    deleteProjectImageObjects: vi.fn(),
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

const fetchProjectMock = vi.mocked(fetchAdminProject);
const createProjectMock = vi.mocked(createAdminProject);
const updateProjectMock = vi.mocked(updateAdminProject);
const createImageMock = vi.mocked(createAdminProjectImage);
const deleteImageMock = vi.mocked(deleteAdminProjectImage);
const fetchCategoriesMock = vi.mocked(fetchAdminCategories);
const uploadImageMock = vi.mocked(uploadProjectImage);
const deleteObjectsMock = vi.mocked(deleteProjectImageObjects);
const unreadMock = vi.mocked(fetchUnreadNotificationCount);
const notificationsMock = vi.mocked(fetchNotifications);

function makeImageFile(name = 'cover.png', type = 'image/png') {
  return new File(['image-bytes'], name, { type });
}

function fillRequiredFields() {
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Atlas Notes' } });
  fireEvent.change(screen.getByLabelText('Short description'), {
    target: { value: 'A calm workspace for notes.' },
  });
  fireEvent.change(screen.getByLabelText('Full description'), {
    target: { value: 'Atlas Notes helps researchers connect ideas.' },
  });
}

beforeEach(() => {
  fetchProjectMock.mockReset();
  createProjectMock.mockReset();
  updateProjectMock.mockReset();
  createImageMock.mockReset();
  deleteImageMock.mockReset();
  fetchCategoriesMock.mockReset();
  uploadImageMock.mockReset();
  deleteObjectsMock.mockReset();
  unreadMock.mockReset();
  notificationsMock.mockReset();

  fetchCategoriesMock.mockResolvedValue([
    makeAdminCategory(),
    makeAdminCategory({ id: 'cat-tools', name: 'Tools', slug: 'tools', projectCount: 0 }),
  ]);
  uploadImageMock.mockResolvedValue({
    publicUrl: 'https://cdn.example.com/project-images/uploaded.png',
    storagePath: 'projects/folder/uploaded.png',
  });
  deleteObjectsMock.mockResolvedValue(true);
  createImageMock.mockResolvedValue({
    id: 'image-new',
    imageUrl: 'https://cdn.example.com/project-images/screenshot.webp',
    storagePath: 'projects/project-1/screenshots/screenshot.webp',
    altText: 'Graph hover',
    displayOrder: 2,
  });
  deleteImageMock.mockResolvedValue({ storageCleanupFailed: false });
  unreadMock.mockResolvedValue(0);
  notificationsMock.mockResolvedValue([]);
});

describe('AdminProjectFormPage', () => {
  it('validates a new project, uploads a cover, and creates it', async () => {
    const created = makeAdminProject({
      id: 'project-created',
      slug: 'atlas-notes',
      title: 'Atlas Notes',
      status: 'published',
      isFeatured: true,
      coverImage: 'https://cdn.example.com/project-images/uploaded.png',
      coverStoragePath: 'projects/folder/uploaded.png',
    });
    createProjectMock.mockResolvedValue(created);
    fetchProjectMock.mockResolvedValue(created);

    const { router } = renderRoute(['/admin/projects/new'], { auth: makeAdminAuth() });

    expect(
      await screen.findByRole('heading', { level: 1, name: /create a project\./i }),
    ).toBeInTheDocument();
    expect(document.title).toBe('New project — ProjectHub');

    fireEvent.click(screen.getByRole('button', { name: /create project/i }));
    expect(
      await screen.findByText('Title must be between 2 and 120 characters.'),
    ).toBeInTheDocument();
    expect(createProjectMock).not.toHaveBeenCalled();

    fillRequiredFields();
    expect(screen.getByLabelText('Slug')).toHaveValue('atlas-notes');
    await waitFor(() => {
      expect(screen.getByLabelText('Category')).toHaveValue('');
    });
    fireEvent.change(screen.getByLabelText('Category'), { target: { value: 'cat-web' } });
    fireEvent.change(screen.getByLabelText('Technologies'), {
      target: { value: 'React, TypeScript, react' },
    });
    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'published' } });
    fireEvent.click(screen.getByRole('checkbox', { name: /feature this project/i }));

    const coverFile = makeImageFile();
    fireEvent.change(screen.getByLabelText(/upload a cover image/i), {
      target: { files: [coverFile] },
    });
    expect(screen.getByText(/Selected: cover\.png/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /create project/i }));

    await waitFor(() => {
      expect(createProjectMock).toHaveBeenCalledWith(expect.anything(), {
        title: 'Atlas Notes',
        slug: 'atlas-notes',
        shortDescription: 'A calm workspace for notes.',
        description: 'Atlas Notes helps researchers connect ideas.',
        objectives: null,
        categoryId: 'cat-web',
        coverImage: 'https://cdn.example.com/project-images/uploaded.png',
        coverStoragePath: 'projects/folder/uploaded.png',
        technologies: ['React', 'TypeScript'],
        githubUrl: null,
        demoUrl: null,
        status: 'published',
        isFeatured: true,
      });
    });
    expect(uploadImageMock).toHaveBeenCalledTimes(1);
    const uploadOptions = uploadImageMock.mock.calls[0]![1];
    expect(uploadOptions.folderId).toEqual(expect.any(String));
    expect(uploadOptions.file).toBe(coverFile);
    expect(uploadOptions.kind).toBe('cover');
    expect(router.state.location.pathname).toBe('/admin/projects/project-created/edit');
    expect(
      await screen.findByText(/“Atlas Notes” was created\. Add screenshots below/i),
    ).toBeInTheDocument();
  });

  it('rejects invalid cover files before upload', async () => {
    renderRoute(['/admin/projects/new'], { auth: makeAdminAuth() });
    await screen.findByRole('heading', { level: 1, name: /create a project\./i });

    fireEvent.change(screen.getByLabelText(/upload a cover image/i), {
      target: { files: [makeImageFile('notes.txt', 'text/plain')] },
    });

    expect(await screen.findByText('Choose a JPEG, PNG, WebP, or AVIF image.')).toBeInTheDocument();
    expect(uploadImageMock).not.toHaveBeenCalled();
  });

  it('loads and updates an existing project, replacing and cleaning up the old cover', async () => {
    const project = makeAdminProject({
      id: 'project-1',
      title: 'Atlas Notes',
      coverImage: 'https://images.example.com/old.webp',
      coverStoragePath: 'projects/atlas/old.webp',
    });
    const updated = {
      ...project,
      title: 'Atlas Notes v2',
      coverImage: 'https://cdn.example.com/uploaded.png',
      coverStoragePath: 'projects/folder/uploaded.png',
      updatedAt: '2026-04-03T10:00:00Z',
    };
    fetchProjectMock.mockResolvedValueOnce(project).mockResolvedValue(updated);
    updateProjectMock.mockResolvedValue(updated);

    renderRoute(['/admin/projects/project-1/edit'], { auth: makeAdminAuth() });

    expect(
      await screen.findByRole('heading', { level: 1, name: /edit project\./i }),
    ).toBeInTheDocument();
    expect(await screen.findByLabelText('Title')).toHaveValue('Atlas Notes');
    expect(screen.getByLabelText('Slug')).toHaveValue('atlas-notes');

    fireEvent.change(screen.getByLabelText('Title'), { target: { value: '  Atlas Notes v2 ' } });
    fireEvent.change(screen.getByLabelText(/replace cover with an upload/i), {
      target: { files: [makeImageFile('new-cover.png')] },
    });
    fireEvent.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(updateProjectMock).toHaveBeenCalledWith(
        expect.anything(),
        'project-1',
        expect.objectContaining({
          title: 'Atlas Notes v2',
          coverImage: 'https://cdn.example.com/project-images/uploaded.png',
          coverStoragePath: 'projects/folder/uploaded.png',
        }),
      );
    });
    expect(deleteObjectsMock).toHaveBeenCalledWith(expect.anything(), ['projects/atlas/old.webp']);
    expect(await screen.findByText('“Atlas Notes v2” was saved.')).toBeInTheDocument();
    expect(screen.getByLabelText('Title')).toHaveValue('Atlas Notes v2');
  });

  it('keeps form values and shows a safe error when saving fails', async () => {
    const project = makeAdminProject({ id: 'project-1', title: 'Atlas Notes' });
    fetchProjectMock.mockResolvedValue(project);
    updateProjectMock.mockRejectedValue(
      new AdminDataError('duplicate', 'A project with that slug already exists.'),
    );

    renderRoute(['/admin/projects/project-1/edit'], { auth: makeAdminAuth() });
    await screen.findByRole('heading', { level: 1, name: /edit project\./i });
    await screen.findByLabelText('Title');

    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Renamed Project' } });
    fireEvent.click(screen.getByRole('button', { name: /save changes/i }));

    expect(await screen.findByText('A project with that slug already exists.')).toBeInTheDocument();
    expect(screen.getByLabelText('Title')).toHaveValue('Renamed Project');
  });

  it('cleans up an uploaded cover when the project save fails', async () => {
    createProjectMock.mockRejectedValue(new AdminDataError('save-failed', 'Could not save.'));
    renderRoute(['/admin/projects/new'], { auth: makeAdminAuth() });
    await screen.findByRole('heading', { level: 1, name: /create a project\./i });

    fillRequiredFields();
    fireEvent.change(screen.getByLabelText(/upload a cover image/i), {
      target: { files: [makeImageFile()] },
    });
    fireEvent.click(screen.getByRole('button', { name: /create project/i }));

    expect(await screen.findByText('Could not save.')).toBeInTheDocument();
    await waitFor(() => {
      expect(deleteObjectsMock).toHaveBeenCalledWith(expect.anything(), [
        'projects/folder/uploaded.png',
      ]);
    });
  });

  it('adds and removes screenshots on a saved project', async () => {
    const project = makeAdminProject({ id: 'project-1', slug: 'atlas-notes' });
    fetchProjectMock.mockResolvedValue(project);

    renderRoute(['/admin/projects/project-1/edit'], { auth: makeAdminAuth() });
    await screen.findByRole('heading', { level: 2, name: 'Screenshots' });

    fireEvent.change(screen.getByLabelText('Image file'), {
      target: { files: [makeImageFile('screen.webp', 'image/webp')] },
    });
    fireEvent.change(screen.getByLabelText(/alt text/i, { selector: '#new-screenshot-alt' }), {
      target: { value: 'Graph hover' },
    });
    fireEvent.click(screen.getByRole('button', { name: /add screenshot/i }));

    await waitFor(() => {
      expect(createImageMock).toHaveBeenCalledWith(expect.anything(), {
        projectId: 'project-1',
        imageUrl: 'https://cdn.example.com/project-images/uploaded.png',
        storagePath: 'projects/folder/uploaded.png',
        altText: 'Graph hover',
        displayOrder: 2,
      });
    });
    expect(await screen.findByText('Screenshot added.')).toBeInTheDocument();

    const removeButtons = screen.getAllByRole('button', { name: /^remove$/i });
    fireEvent.click(removeButtons[0]!);
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent(/remove this screenshot\?/i);
    fireEvent.click(within(dialog).getByRole('button', { name: /remove screenshot/i }));

    await waitFor(() => {
      expect(deleteImageMock).toHaveBeenCalledWith(expect.anything(), 'image-1');
    });
    expect(await screen.findByText('Screenshot removed.')).toBeInTheDocument();
  });

  it('shows a missing-project state for unknown edit links', async () => {
    fetchProjectMock.mockResolvedValue(null);
    renderRoute(['/admin/projects/missing/edit'], { auth: makeAdminAuth() });

    expect(
      await screen.findByRole('heading', { level: 2, name: /project not found/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /back to projects/i })).toHaveAttribute(
      'href',
      '/admin/projects',
    );
  });
});
