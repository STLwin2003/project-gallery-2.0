import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import type * as AuthServiceModule from '@/services/auth.service';
import type * as ProfileServiceModule from '@/services/profile.service';
import type * as ProjectsServiceModule from '@/services/projects.service';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AuthActionError, updateEmail } from '@/services/auth.service';
import {
  ProfileDataError,
  fetchMyLikedProjects,
  fetchProfile,
  updateProfile,
} from '@/services/profile.service';
import { makeAuthUser, makeLikedProject, makeUserProfile } from '@/test/profile-fixtures';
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
  return {
    ...actual,
    fetchProfile: vi.fn(),
    updateProfile: vi.fn(),
    fetchMyLikedProjects: vi.fn(),
  };
});

vi.mock('@/services/projects.service', async (importOriginal) => {
  const actual = await importOriginal<typeof ProjectsServiceModule>();
  return {
    ...actual,
    fetchCategories: vi.fn(() => Promise.resolve([])),
    fetchPublishedProjects: vi.fn(() =>
      Promise.resolve({ items: [], total: 0, page: 1, pageSize: 6, totalPages: 0 }),
    ),
  };
});

vi.mock('@/services/auth.service', async (importOriginal) => {
  const actual = await importOriginal<typeof AuthServiceModule>();
  return { ...actual, updateEmail: vi.fn() };
});

const fetchProfileMock = vi.mocked(fetchProfile);
const updateProfileMock = vi.mocked(updateProfile);
const fetchLikesMock = vi.mocked(fetchMyLikedProjects);
const updateEmailMock = vi.mocked(updateEmail);

function makeOwnerAuth(overrides: Parameters<typeof makeTestAuth>[0] = {}) {
  return makeTestAuth({
    status: 'authenticated',
    user: makeAuthUser(),
    role: 'user',
    roleStatus: 'ready',
    ...overrides,
  });
}

beforeEach(() => {
  fetchProfileMock.mockReset();
  updateProfileMock.mockReset();
  fetchLikesMock.mockReset();
  updateEmailMock.mockReset();
  fetchProfileMock.mockResolvedValue(makeUserProfile());
  fetchLikesMock.mockResolvedValue([]);
});

describe('ProfilePage', () => {
  it('shows the owner profile, private email, registration date, and liked project preview', async () => {
    const liked = [
      makeLikedProject({
        likeId: 'like-1',
        project: { id: 'p1', slug: 'first-project', title: 'First Project' },
      }),
      makeLikedProject({
        likeId: 'like-2',
        project: { id: 'p2', slug: 'second-project', title: 'Second Project' },
      }),
      makeLikedProject({
        likeId: 'like-3',
        project: { id: 'p3', slug: 'third-project', title: 'Third Project' },
      }),
      makeLikedProject({
        likeId: 'like-4',
        project: { id: 'p4', slug: 'fourth-project', title: 'Fourth Project' },
      }),
    ];
    fetchLikesMock.mockResolvedValue(liked);

    renderRoute(['/profile'], { auth: makeOwnerAuth() });

    expect(
      await screen.findByRole('heading', { level: 2, name: '@owner_one' }),
    ).toBeInTheDocument();
    expect(document.title).toBe('Your profile — ProjectHub');
    const identity = screen.getByRole('region', { name: '@owner_one' });
    expect(within(identity).getByText('Building calm tools for busy people.')).toBeInTheDocument();
    expect(screen.getByText('owner@example.com')).toBeInTheDocument();
    expect(screen.getByText(/private to you/i)).toBeInTheDocument();
    expect(screen.getByText('Member since')).toBeInTheDocument();
    expect(screen.getAllByText(/Jan 2, 2026/).length).toBeGreaterThan(0);
    expect(screen.getByAltText(/owner_one’s avatar/i)).toBeInTheDocument();

    expect(
      await screen.findByRole('heading', { level: 3, name: 'First Project' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Third Project' })).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { level: 3, name: 'Fourth Project' }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /view all liked projects/i })).toHaveAttribute(
      'href',
      '/my-likes',
    );
    expect(fetchProfileMock).toHaveBeenCalledWith(expect.anything(), 'user-1');
    expect(fetchLikesMock).toHaveBeenCalledWith(expect.anything(), 'user-1');
  });

  it('uses initials and clear empty states when optional profile details are missing', async () => {
    fetchProfileMock.mockResolvedValue(
      makeUserProfile({ avatarUrl: null, bio: null, username: 'solo' }),
    );

    renderRoute(['/profile'], { auth: makeOwnerAuth() });

    expect(await screen.findByRole('heading', { level: 2, name: '@solo' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /solo’s avatar placeholder/i })).toHaveTextContent('SO');
    expect(screen.getByText(/no bio yet/i)).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { level: 2, name: /no liked projects yet/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /browse projects/i })).toHaveAttribute(
      'href',
      '/projects',
    );
  });

  it('validates profile edits and saves only trimmed editable fields', async () => {
    updateProfileMock.mockResolvedValue(
      makeUserProfile({
        username: 'renamed_user',
        avatarUrl: 'https://images.example.com/new.webp',
        bio: 'Updated bio',
      }),
    );

    renderRoute(['/profile'], { auth: makeOwnerAuth() });
    const form = await screen.findByRole('form', { name: 'Edit profile' });

    fireEvent.change(within(form).getByLabelText(/^username$/i), { target: { value: 'a' } });
    fireEvent.change(within(form).getByLabelText(/^avatar url$/i), {
      target: { value: 'http://images.example.com/insecure.webp' },
    });
    fireEvent.click(within(form).getByRole('button', { name: /save changes/i }));

    expect(screen.getByText('Usernames must be 3–30 characters.')).toBeInTheDocument();
    expect(screen.getByText('Enter a valid https:// image URL.')).toBeInTheDocument();
    expect(updateProfileMock).not.toHaveBeenCalled();

    fireEvent.change(within(form).getByLabelText(/^username$/i), {
      target: { value: ' renamed_user ' },
    });
    fireEvent.change(within(form).getByLabelText(/^avatar url$/i), {
      target: { value: ' https://images.example.com/new.webp ' },
    });
    fireEvent.change(within(form).getByLabelText(/^bio$/i), {
      target: { value: '  Updated bio  ' },
    });
    fireEvent.click(within(form).getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(updateProfileMock).toHaveBeenCalledWith(expect.anything(), 'user-1', {
        username: 'renamed_user',
        avatarUrl: 'https://images.example.com/new.webp',
        bio: 'Updated bio',
      });
    });
    expect(await screen.findByText('Profile saved.')).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { level: 2, name: '@renamed_user' }),
    ).toBeInTheDocument();
  });

  it('maps duplicate username and generic save failures safely', async () => {
    updateProfileMock.mockRejectedValueOnce(
      new ProfileDataError('username-taken', 'That username is already taken. Try another one.'),
    );

    renderRoute(['/profile'], { auth: makeOwnerAuth() });
    const form = await screen.findByRole('form', { name: 'Edit profile' });
    fireEvent.change(within(form).getByLabelText(/^username$/i), {
      target: { value: 'taken_name' },
    });
    fireEvent.click(within(form).getByRole('button', { name: /save changes/i }));

    expect(
      (await screen.findAllByText('That username is already taken. Try another one.')).length,
    ).toBeGreaterThan(0);
    expect(within(form).getByLabelText(/^username$/i)).toHaveAttribute('aria-invalid', 'true');

    updateProfileMock.mockRejectedValueOnce(
      new ProfileDataError(
        'update-failed',
        'We couldn’t save your profile changes. Please try again.',
      ),
    );
    fireEvent.click(within(form).getByRole('button', { name: /save changes/i }));

    expect(await screen.findByText(/we couldn’t save your profile changes/i)).toBeInTheDocument();
  });

  it('starts an email change only for a valid different address', async () => {
    updateEmailMock.mockResolvedValueOnce(undefined);

    renderRoute(['/profile'], { auth: makeOwnerAuth() });
    const form = await screen.findByRole('form', { name: 'Change email' });

    fireEvent.change(within(form).getByLabelText(/^new email$/i), {
      target: { value: 'owner@example.com' },
    });
    fireEvent.click(within(form).getByRole('button', { name: /send confirmation link/i }));
    expect(
      screen.getByText('That’s already the email address on your account.'),
    ).toBeInTheDocument();
    expect(updateEmailMock).not.toHaveBeenCalled();

    fireEvent.change(within(form).getByLabelText(/^new email$/i), {
      target: { value: ' new@example.com ' },
    });
    fireEvent.click(within(form).getByRole('button', { name: /send confirmation link/i }));

    await waitFor(() => {
      expect(updateEmailMock).toHaveBeenCalledWith(expect.anything(), 'new@example.com', {
        emailRedirectTo: 'http://localhost:5173/auth/callback?next=%2Fprofile',
      });
    });
    expect(await within(form).findByRole('status')).toHaveTextContent(
      'We sent a confirmation link to new@example.com',
    );
    expect(within(form).getByLabelText(/^new email$/i)).toHaveValue('');
  });

  it('shows mapped errors from email changes', async () => {
    updateEmailMock.mockRejectedValueOnce(
      new AuthActionError(
        'reauthentication-required',
        'Please sign in again before changing your email or password.',
      ),
    );

    renderRoute(['/profile'], { auth: makeOwnerAuth() });
    const form = await screen.findByRole('form', { name: 'Change email' });
    fireEvent.change(within(form).getByLabelText(/^new email$/i), {
      target: { value: 'new@example.com' },
    });
    fireEvent.click(within(form).getByRole('button', { name: /send confirmation link/i }));

    expect(await within(form).findByRole('alert')).toHaveTextContent(
      /please sign in again before changing your email/i,
    );
  });

  it('signs out from the account card and returns home', async () => {
    const auth = makeOwnerAuth();
    const { router } = renderRoute(['/profile'], { auth });

    const main = screen.getByRole('main');
    const signOutButton = await within(main).findByRole('button', { name: /^sign out$/i });
    fireEvent.click(signOutButton);

    await waitFor(() => {
      expect(auth.signOut).toHaveBeenCalledTimes(1);
      expect(router.state.location.pathname).toBe('/');
    });
  });

  it('shows recoverable load errors, missing profile guidance, and liked-project errors', async () => {
    fetchProfileMock.mockRejectedValue(
      new ProfileDataError('load-failed', 'We couldn’t load your profile. Please try again.'),
    );

    const first = renderRoute(['/profile'], { auth: makeOwnerAuth() });
    expect(
      await screen.findByRole(
        'heading',
        { level: 2, name: /we couldn’t load your profile/i },
        { timeout: 3000 },
      ),
    ).toBeInTheDocument();
    const callsBeforeRetry = fetchProfileMock.mock.calls.length;
    fetchProfileMock.mockResolvedValueOnce(makeUserProfile());
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(
      await screen.findByRole('heading', { level: 2, name: '@owner_one' }),
    ).toBeInTheDocument();
    expect(fetchProfileMock.mock.calls.length).toBeGreaterThan(callsBeforeRetry);
    first.unmount();

    fetchProfileMock.mockResolvedValue(null);
    renderRoute(['/profile'], { auth: makeOwnerAuth(), queryClient: undefined });
    expect(
      await screen.findByRole('heading', { level: 2, name: /profile not available/i }),
    ).toBeInTheDocument();
  });

  it('keeps the profile usable when liked projects fail to load', async () => {
    fetchLikesMock.mockRejectedValue(
      new ProfileDataError('load-failed', 'We couldn’t load your liked projects.'),
    );

    renderRoute(['/profile'], { auth: makeOwnerAuth() });

    expect(
      await screen.findByRole('heading', { level: 2, name: '@owner_one' }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', {
        level: 2,
        name: /we couldn’t load your liked projects/i,
      }),
    ).toBeInTheDocument();
  });

  it('protects the route for guests and redirects them to login with return state', async () => {
    const { router } = renderRoute(['/profile']);

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/login');
    });
    const state = router.state.location.state as { from?: { pathname?: string } } | null;
    expect(state?.from?.pathname).toBe('/profile');
    expect(
      screen.getByRole('heading', { level: 1, name: /log in to projecthub\./i }),
    ).toBeInTheDocument();
    expect(fetchProfileMock).not.toHaveBeenCalled();
  });

  it('shows the setup notice on the login screen when accounts are unconfigured', async () => {
    const { router } = renderRoute(['/profile'], {
      auth: makeTestAuth({ status: 'unconfigured' }),
    });

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/login');
    });
    expect(
      await screen.findByRole('heading', { level: 2, name: /accounts aren’t connected yet/i }),
    ).toBeInTheDocument();
  });
});
