import { fireEvent, screen, waitFor } from '@testing-library/react';
import type * as LikesServiceModule from '@/services/likes.service';
import type * as ProfileServiceModule from '@/services/profile.service';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { LikeActionError, unlikeProject } from '@/services/likes.service';
import { ProfileDataError, fetchMyLikedProjects } from '@/services/profile.service';
import { makeAuthUser, makeLikedProject } from '@/test/profile-fixtures';
import { makeTestAuth, renderRoute } from '@/test/render-route';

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

vi.mock('@/services/profile.service', async (importOriginal) => {
  const actual = await importOriginal<typeof ProfileServiceModule>();
  return { ...actual, fetchMyLikedProjects: vi.fn() };
});

vi.mock('@/services/likes.service', async (importOriginal) => {
  const actual = await importOriginal<typeof LikesServiceModule>();
  return { ...actual, unlikeProject: vi.fn() };
});

const fetchLikesMock = vi.mocked(fetchMyLikedProjects);
const unlikeMock = vi.mocked(unlikeProject);

function makeSignedInAuth() {
  return makeTestAuth({
    status: 'authenticated',
    user: makeAuthUser(),
    role: 'user',
    roleStatus: 'ready',
  });
}

beforeEach(() => {
  fetchLikesMock.mockReset();
  unlikeMock.mockReset();
  unlikeMock.mockResolvedValue({ liked: false, created: false, removed: true, likeCount: 4 });
});

describe('MyLikesPage', () => {
  it('lists liked published projects with counts and safe profile navigation', async () => {
    fetchLikesMock.mockResolvedValue([
      makeLikedProject({
        likeId: 'like-1',
        project: { id: 'p1', slug: 'atlas-notes', title: 'Atlas Notes' },
      }),
      makeLikedProject({
        likeId: 'like-2',
        project: { id: 'p2', slug: 'second-build', title: 'Second Build' },
      }),
    ]);

    renderRoute(['/my-likes'], { auth: makeSignedInAuth() });

    expect(
      await screen.findByRole('heading', { level: 1, name: /projects you like\./i }),
    ).toBeInTheDocument();
    expect(document.title).toBe('My liked projects — ProjectHub');
    expect(await screen.findByText('2 liked projects')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Atlas Notes' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Second Build' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /atlas notes/i })).toHaveAttribute(
      'href',
      '/projects/atlas-notes',
    );
    expect(screen.getByRole('link', { name: /back to profile/i })).toHaveAttribute(
      'href',
      '/profile',
    );
    expect(fetchLikesMock).toHaveBeenCalledWith(expect.anything(), 'user-1');
  });

  it('uses singular wording for one liked project', async () => {
    fetchLikesMock.mockResolvedValue([
      makeLikedProject({ project: { id: 'p1', slug: 'only-one', title: 'Only One' } }),
    ]);

    renderRoute(['/my-likes'], { auth: makeSignedInAuth() });

    expect(await screen.findByText('1 liked project')).toBeInTheDocument();
  });

  it('shows a loading skeleton while liked projects are pending', () => {
    fetchLikesMock.mockReturnValue(new Promise(() => {}));

    renderRoute(['/my-likes'], { auth: makeSignedInAuth() });

    expect(screen.getByRole('status')).toHaveTextContent('Loading projects…');
  });

  it('shows an empty state linking to the public gallery', async () => {
    fetchLikesMock.mockResolvedValue([]);

    renderRoute(['/my-likes'], { auth: makeSignedInAuth() });

    expect(
      await screen.findByRole('heading', { level: 2, name: /no liked projects yet/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /browse projects/i })).toHaveAttribute(
      'href',
      '/projects',
    );
    expect(screen.queryByText(/liked project/i, { selector: 'p' })).not.toBeInTheDocument();
  });

  it('shows a recoverable error and retries', async () => {
    fetchLikesMock.mockRejectedValue(
      new ProfileDataError(
        'load-failed',
        'We couldn’t load your liked projects. Please try again.',
      ),
    );

    renderRoute(['/my-likes'], { auth: makeSignedInAuth() });

    expect(
      await screen.findByRole(
        'heading',
        { level: 2, name: /we couldn’t load your liked projects/i },
        { timeout: 3000 },
      ),
    ).toBeInTheDocument();
    const callsBeforeRetry = fetchLikesMock.mock.calls.length;

    fetchLikesMock.mockResolvedValueOnce([
      makeLikedProject({ project: { id: 'p1', slug: 'recovered', title: 'Recovered' } }),
    ]);
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));

    expect(await screen.findByRole('heading', { level: 3, name: 'Recovered' })).toBeInTheDocument();
    expect(fetchLikesMock.mock.calls.length).toBeGreaterThan(callsBeforeRetry);
  });

  it('explains the setup state when the profile client is unavailable', async () => {
    fetchLikesMock.mockRejectedValue(
      new ProfileDataError('not-configured', 'Accounts aren’t connected yet.'),
    );

    renderRoute(['/my-likes'], { auth: makeSignedInAuth() });

    expect(
      await screen.findByRole('heading', { level: 2, name: /accounts aren’t connected yet/i }),
    ).toBeInTheDocument();
  });

  it('removes a like from the list without a reload and updates the count', async () => {
    const first = makeLikedProject({
      likeId: 'like-1',
      project: { id: 'p1', slug: 'atlas-notes', title: 'Atlas Notes' },
    });
    const second = makeLikedProject({
      likeId: 'like-2',
      project: { id: 'p2', slug: 'second-build', title: 'Second Build' },
    });
    fetchLikesMock.mockResolvedValueOnce([first, second]);
    fetchLikesMock.mockResolvedValue([second]);

    renderRoute(['/my-likes'], { auth: makeSignedInAuth() });

    expect(await screen.findByText('2 liked projects')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /remove like from atlas notes/i }));

    await waitFor(() => {
      expect(unlikeMock).toHaveBeenCalledWith(expect.anything(), 'p1');
    });
    expect(await screen.findByText('1 liked project')).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { level: 3, name: 'Atlas Notes' }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Second Build' })).toBeInTheDocument();
  });

  it('keeps the like and shows an error when removing fails', async () => {
    fetchLikesMock.mockResolvedValue([
      makeLikedProject({ project: { id: 'p1', slug: 'atlas-notes', title: 'Atlas Notes' } }),
    ]);
    unlikeMock.mockRejectedValueOnce(
      new LikeActionError('action-failed', 'We couldn’t remove your like. Please try again.'),
    );

    renderRoute(['/my-likes'], { auth: makeSignedInAuth() });

    fireEvent.click(await screen.findByRole('button', { name: /remove like from atlas notes/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'We couldn’t remove your like. Please try again.',
    );
    expect(screen.getByRole('heading', { level: 3, name: 'Atlas Notes' })).toBeInTheDocument();
    expect(screen.getByText('1 liked project')).toBeInTheDocument();
  });

  it('protects the route for guests', async () => {
    const { router } = renderRoute(['/my-likes']);

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/login');
    });
    const state = router.state.location.state as { from?: { pathname?: string } } | null;
    expect(state?.from?.pathname).toBe('/my-likes');
    expect(fetchLikesMock).not.toHaveBeenCalled();
  });
});
