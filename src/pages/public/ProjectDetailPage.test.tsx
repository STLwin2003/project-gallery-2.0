import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import type * as LikesServiceModule from '@/services/likes.service';
import type * as ProjectsServiceModule from '@/services/projects.service';
import type { User } from '@supabase/supabase-js';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  LikeActionError,
  fetchProjectLikeState,
  likeProject,
  unlikeProject,
} from '@/services/likes.service';
import {
  PortfolioDataError,
  fetchProjectBySlug,
  fetchRelatedProjects,
} from '@/services/projects.service';
import { makeAuthUser } from '@/test/profile-fixtures';
import { makeAdminAuth, makeTestAuth, renderRoute } from '@/test/render-route';
import { makeProjectDetail, makeProjectSummary } from '@/test/project-fixtures';
import { formatDate } from '@/utils/date';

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

vi.mock('@/services/projects.service', async (importOriginal) => {
  const actual = await importOriginal<typeof ProjectsServiceModule>();
  return {
    ...actual,
    fetchProjectBySlug: vi.fn(),
    fetchRelatedProjects: vi.fn(),
  };
});

vi.mock('@/services/likes.service', async (importOriginal) => {
  const actual = await importOriginal<typeof LikesServiceModule>();
  return {
    ...actual,
    fetchProjectLikeState: vi.fn(),
    likeProject: vi.fn(),
    unlikeProject: vi.fn(),
  };
});

const fetchProjectMock = vi.mocked(fetchProjectBySlug);
const fetchRelatedMock = vi.mocked(fetchRelatedProjects);
const likeStateMock = vi.mocked(fetchProjectLikeState);
const likeMock = vi.mocked(likeProject);
const unlikeMock = vi.mocked(unlikeProject);

function makeSignedInAuth() {
  return makeTestAuth({
    status: 'authenticated',
    user: makeAuthUser(),
    role: 'user',
    roleStatus: 'ready',
  });
}

describe('ProjectDetailPage', () => {
  beforeEach(() => {
    fetchProjectMock.mockReset();
    fetchRelatedMock.mockReset();
    likeStateMock.mockReset();
    likeMock.mockReset();
    unlikeMock.mockReset();
    fetchRelatedMock.mockResolvedValue([]);
    likeStateMock.mockResolvedValue(false);
    likeMock.mockResolvedValue({ liked: true, created: true, removed: false, likeCount: 8 });
    unlikeMock.mockResolvedValue({ liked: false, created: false, removed: true, likeCount: 6 });
  });

  it('renders a published project with details, media, safe links, and related work', async () => {
    const project = makeProjectDetail();
    const related = makeProjectSummary({
      id: 'related-1',
      slug: 'related-one',
      title: 'Related One',
    });
    fetchProjectMock.mockResolvedValue(project);
    fetchRelatedMock.mockResolvedValue([related]);

    renderRoute(['/projects/atlas-notes']);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Atlas Notes' }),
    ).toBeInTheDocument();
    expect(document.title).toBe('Atlas Notes — ProjectHub');

    expect(screen.getByText(/stays fast and focused\./i)).toBeInTheDocument();
    expect(screen.getByText(/keep every note easy to find\./i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Objectives' })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: 'About this project' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Technologies' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Screenshots' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Project details' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Links' })).toBeInTheDocument();

    expect(screen.getByAltText('Atlas Notes cover image')).toBeInTheDocument();
    expect(screen.getByAltText('Dashboard view')).toBeInTheDocument();
    expect(screen.getByAltText('Graph view')).toBeInTheDocument();

    const formattedDate = formatDate(project.publishedAt);
    expect(formattedDate).not.toBeNull();
    expect(screen.getAllByText(formattedDate as string).length).toBeGreaterThan(0);

    expect(screen.getAllByLabelText('7 likes').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: /^like 7 this project$/i })).toBeInTheDocument();
    expect(likeStateMock).not.toHaveBeenCalled();

    const source = screen.getByRole('link', { name: /view source/i });
    expect(source).toHaveAttribute('href', 'https://github.com/example/atlas-notes');
    expect(source).toHaveAttribute('target', '_blank');
    expect(source).toHaveAttribute('rel', 'noreferrer');

    const demo = screen.getByRole('link', { name: /live demo/i });
    expect(demo).toHaveAttribute('href', 'https://atlas.example.com/');
    expect(demo).toHaveAttribute('target', '_blank');

    expect(fetchProjectMock).toHaveBeenCalledWith(expect.anything(), 'atlas-notes');
    expect(fetchRelatedMock).toHaveBeenCalledWith(
      expect.anything(),
      { id: project.id, categoryId: project.categoryId },
      3,
    );
    expect(
      await screen.findByRole('heading', { level: 3, name: 'Related One' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: /related projects\./i }),
    ).toBeInTheDocument();
  });

  it('omits unsafe external links and handles projects without related work', async () => {
    fetchProjectMock.mockResolvedValue(
      makeProjectDetail({
        githubUrl: 'javascript:alert(1)',
        demoUrl: 'data:text/html,<h1>demo</h1>',
      }),
    );

    renderRoute(['/projects/atlas-notes']);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Atlas Notes' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /view source/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /live demo/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2, name: 'Links' })).not.toBeInTheDocument();

    expect(await screen.findByText(/no related projects to show yet\./i)).toBeInTheDocument();
  });

  it('renders the not-found page when the project does not exist', async () => {
    fetchProjectMock.mockResolvedValue(null);

    renderRoute(['/projects/missing-project']);

    expect(
      await screen.findByRole('heading', { level: 1, name: /we couldn’t find that page\./i }),
    ).toBeInTheDocument();
    expect(document.title).toBe('Project not found — ProjectHub');
    expect(fetchRelatedMock).not.toHaveBeenCalled();
  });

  it.each([
    ['a guest', makeTestAuth()],
    [
      'a signed-in regular user',
      makeTestAuth({
        status: 'authenticated',
        user: { id: 'user-1' } as User,
        role: 'user',
        roleStatus: 'ready',
      }),
    ],
  ])('hides draft projects from %s', async (_label, auth) => {
    fetchProjectMock.mockResolvedValue(
      makeProjectDetail({
        title: 'Draft Secret',
        status: 'draft',
        publishedAt: null,
      }),
    );

    renderRoute(['/projects/draft-secret'], { auth });

    expect(
      await screen.findByRole('heading', { level: 1, name: /we couldn’t find that page\./i }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Draft Secret' })).not.toBeInTheDocument();
    expect(fetchRelatedMock).not.toHaveBeenCalled();
  });

  it('waits for role verification before deciding whether to show a draft preview', async () => {
    fetchProjectMock.mockResolvedValue(
      makeProjectDetail({ title: 'Draft Secret', status: 'draft', publishedAt: null }),
    );

    renderRoute(['/projects/draft-secret'], {
      auth: makeTestAuth({
        status: 'authenticated',
        user: { id: 'admin-1' } as User,
        role: null,
        roleStatus: 'loading',
      }),
    });

    expect(await screen.findByText('Checking preview access…')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Draft Secret' })).not.toBeInTheDocument();
  });

  it('allows administrators to preview draft projects with a clear banner', async () => {
    const draft = makeProjectDetail({
      title: 'Draft Secret',
      status: 'draft',
      publishedAt: null,
    });
    fetchProjectMock.mockResolvedValue(draft);

    renderRoute(['/projects/draft-secret'], { auth: makeAdminAuth() });

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Draft Secret' }),
    ).toBeInTheDocument();
    expect(document.title).toBe('Draft Secret — ProjectHub');
    expect(screen.getByText(/admin preview · draft/i)).toBeInTheDocument();
    expect(screen.getByText(/isn’t visible to visitors until it’s published/i)).toBeInTheDocument();
    expect(screen.getByText('Draft')).toBeInTheDocument();
    expect(fetchRelatedMock).toHaveBeenCalledWith(
      expect.anything(),
      { id: draft.id, categoryId: draft.categoryId },
      3,
    );
  });

  it('invites guests to sign in or register and returns them to this project', async () => {
    fetchProjectMock.mockResolvedValue(makeProjectDetail());

    renderRoute(['/projects/atlas-notes']);

    const likeButton = await screen.findByRole('button', { name: /^like 7 this project$/i });
    fireEvent.click(likeButton);

    const prompt = screen.getByRole('dialog', { name: /sign in to like this project/i });
    expect(prompt).toHaveFocus();
    expect(within(prompt).getByRole('link', { name: /^log in$/i })).toHaveAttribute(
      'href',
      '/login?next=%2Fprojects%2Fatlas-notes',
    );
    expect(within(prompt).getByRole('link', { name: /create account/i })).toHaveAttribute(
      'href',
      '/register?next=%2Fprojects%2Fatlas-notes',
    );
    expect(likeMock).not.toHaveBeenCalled();
    expect(unlikeMock).not.toHaveBeenCalled();

    fireEvent.keyDown(prompt, { key: 'Escape' });
    expect(
      screen.queryByRole('dialog', { name: /sign in to like this project/i }),
    ).not.toBeInTheDocument();

    fireEvent.click(likeButton);
    fireEvent.click(screen.getByRole('button', { name: /close like prompt/i }));
    expect(
      screen.queryByRole('dialog', { name: /sign in to like this project/i }),
    ).not.toBeInTheDocument();
  });

  it('explains unconfigured accounts when a guest tries to like', async () => {
    fetchProjectMock.mockResolvedValue(makeProjectDetail());

    renderRoute(['/projects/atlas-notes'], {
      auth: makeTestAuth({ status: 'unconfigured' }),
    });

    fireEvent.click(await screen.findByRole('button', { name: /^like 7 this project$/i }));

    const prompt = screen.getByRole('dialog', { name: /accounts aren’t connected yet/i });
    expect(within(prompt).getByRole('link', { name: /view setup details/i })).toHaveAttribute(
      'href',
      '/about#setup',
    );
    expect(within(prompt).queryByRole('link', { name: /^log in$/i })).not.toBeInTheDocument();
    expect(likeMock).not.toHaveBeenCalled();
  });

  it('likes a published project, updates the count, and shows liked state', async () => {
    const project = makeProjectDetail();
    fetchProjectMock.mockResolvedValue(project);

    renderRoute(['/projects/atlas-notes'], { auth: makeSignedInAuth() });

    const likeButton = await screen.findByRole('button', { name: /^like 7 this project$/i });
    await waitFor(() => expect(likeButton).toBeEnabled());
    expect(likeStateMock).toHaveBeenCalledWith(expect.anything(), 'user-1', project.id);
    expect(likeButton).toHaveAttribute('aria-pressed', 'false');

    // The invalidated detail query refetches authoritative server state.
    fetchProjectMock.mockResolvedValue({ ...project, likesCount: 8 });
    fireEvent.click(likeButton);

    await waitFor(() => {
      expect(likeMock).toHaveBeenCalledWith(expect.anything(), project.id);
    });
    expect(
      await screen.findByRole('button', {
        name: /^liked 8 — remove your like from this project$/i,
      }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(unlikeMock).not.toHaveBeenCalled();
    expect(screen.getByLabelText('8 likes')).toBeInTheDocument();
  });

  it('unlikes a project the signed-in user already liked', async () => {
    const project = makeProjectDetail();
    likeStateMock.mockResolvedValue(true);
    fetchProjectMock.mockResolvedValue(project);

    renderRoute(['/projects/atlas-notes'], { auth: makeSignedInAuth() });

    const likedButton = await screen.findByRole('button', {
      name: /^liked 7 — remove your like from this project$/i,
    });
    await waitFor(() => expect(likedButton).toBeEnabled());
    expect(likedButton).toHaveAttribute('aria-pressed', 'true');

    fetchProjectMock.mockResolvedValue({ ...project, likesCount: 6 });
    fireEvent.click(likedButton);

    await waitFor(() => {
      expect(unlikeMock).toHaveBeenCalledWith(expect.anything(), project.id);
    });
    expect(await screen.findByRole('button', { name: /^like 6 this project$/i })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(likeMock).not.toHaveBeenCalled();
    expect(screen.getByLabelText('6 likes')).toBeInTheDocument();
  });

  it('keeps the previous like state and shows an error when the RPC fails', async () => {
    const project = makeProjectDetail();
    fetchProjectMock.mockResolvedValue(project);
    likeMock.mockRejectedValueOnce(
      new LikeActionError('action-failed', 'We couldn’t like this project. Please try again.'),
    );

    renderRoute(['/projects/atlas-notes'], { auth: makeSignedInAuth() });

    const likeButton = await screen.findByRole('button', { name: /^like 7 this project$/i });
    await waitFor(() => expect(likeButton).toBeEnabled());
    fireEvent.click(likeButton);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'We couldn’t like this project. Please try again.',
    );
    expect(screen.getByRole('button', { name: /^like 7 this project$/i })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(screen.getByLabelText('7 likes')).toBeInTheDocument();
  });

  it('disables the like control while the session or like state is loading', async () => {
    fetchProjectMock.mockResolvedValue(makeProjectDetail());

    const first = renderRoute(['/projects/atlas-notes'], {
      auth: makeTestAuth({ status: 'loading' }),
    });
    expect(await screen.findByRole('button', { name: /checking…/i })).toBeDisabled();
    first.unmount();

    likeStateMock.mockReturnValue(new Promise(() => {}));
    renderRoute(['/projects/atlas-notes'], { auth: makeSignedInAuth() });
    expect(await screen.findByRole('button', { name: /checking…/i })).toBeDisabled();
  });

  it('shows a read-only like count for unpublished admin previews', async () => {
    fetchProjectMock.mockResolvedValue(
      makeProjectDetail({
        title: 'Draft Secret',
        status: 'draft',
        publishedAt: null,
        likesCount: 2,
      }),
    );

    renderRoute(['/projects/draft-secret'], { auth: makeAdminAuth() });

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Draft Secret' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Likes open once published')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /like/i })).not.toBeInTheDocument();
    expect(likeStateMock).not.toHaveBeenCalled();
  });

  it('shows a recoverable error state when the project fails to load', async () => {
    fetchProjectMock.mockRejectedValue(
      new PortfolioDataError('load-failed', 'Portfolio data could not be loaded.'),
    );

    renderRoute(['/projects/atlas-notes']);

    expect(
      await screen.findByRole('heading', { level: 2, name: /couldn’t load this project/i }),
    ).toBeInTheDocument();

    fetchProjectMock.mockResolvedValue(makeProjectDetail());

    fireEvent.click(screen.getByRole('button', { name: /try again/i }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Atlas Notes' }),
    ).toBeInTheDocument();
  });
});
