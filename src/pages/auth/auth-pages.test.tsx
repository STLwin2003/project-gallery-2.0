import { fireEvent, screen, waitFor } from '@testing-library/react';
import type { User } from '@supabase/supabase-js';
import type * as AuthServiceModule from '@/services/auth.service';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  AuthActionError,
  requestPasswordReset,
  resendSignupConfirmation,
  signInWithPassword,
  signUpWithPassword,
  updatePassword,
} from '@/services/auth.service';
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

vi.mock('@/services/auth.service', async (importOriginal) => {
  const actual = await importOriginal<typeof AuthServiceModule>();
  return {
    ...actual,
    signInWithPassword: vi.fn(),
    signUpWithPassword: vi.fn(),
    resendSignupConfirmation: vi.fn(),
    requestPasswordReset: vi.fn(),
    updatePassword: vi.fn(),
    updateEmail: vi.fn(),
  };
});

const signInMock = vi.mocked(signInWithPassword);
const signUpMock = vi.mocked(signUpWithPassword);
const resendMock = vi.mocked(resendSignupConfirmation);
const resetRequestMock = vi.mocked(requestPasswordReset);
const updatePasswordMock = vi.mocked(updatePassword);

function makeUser(): User {
  return { id: 'user-1', email: 'owner@example.com' } as User;
}

function makeSignedInAuth() {
  return makeTestAuth({
    status: 'authenticated',
    user: makeUser(),
    role: 'user',
    roleStatus: 'ready',
  });
}

beforeEach(() => {
  signInMock.mockReset();
  signUpMock.mockReset();
  resendMock.mockReset();
  resetRequestMock.mockReset();
  updatePasswordMock.mockReset();
});

describe('LoginPage', () => {
  it('validates fields, then signs in with a trimmed email', async () => {
    signInMock.mockResolvedValueOnce(undefined);
    renderRoute(['/login'], { auth: makeTestAuth() });

    expect(
      screen.getByRole('heading', { level: 1, name: /log in to projecthub\./i }),
    ).toBeInTheDocument();
    expect(document.title).toBe('Log in — ProjectHub');

    fireEvent.click(screen.getByRole('button', { name: /^log in$/i }));
    expect(screen.getByText('Enter your email address.')).toBeInTheDocument();
    expect(screen.getByText('Enter your password.')).toBeInTheDocument();
    expect(signInMock).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/^email$/i), {
      target: { value: '  owner@example.com ' },
    });
    fireEvent.change(screen.getByLabelText(/^password$/i), {
      target: { value: 'secret123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^log in$/i }));

    await waitFor(() => {
      expect(signInMock).toHaveBeenCalledWith(expect.anything(), {
        email: 'owner@example.com',
        password: 'secret123',
      });
    });
  });

  it('shows confirmation guidance and lets the visitor resend the email', async () => {
    signInMock.mockRejectedValueOnce(
      new AuthActionError(
        'email-not-confirmed',
        'Confirm your email address before signing in. Check your inbox for the confirmation link.',
      ),
    );
    resendMock.mockResolvedValueOnce(undefined);
    renderRoute(['/login'], { auth: makeTestAuth() });

    fireEvent.change(screen.getByLabelText(/^email$/i), {
      target: { value: 'owner@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/^password$/i), {
      target: { value: 'secret123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^log in$/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/confirm your email address/i);

    fireEvent.click(screen.getByRole('button', { name: /resend confirmation email/i }));

    await waitFor(() => {
      expect(resendMock).toHaveBeenCalledWith(expect.anything(), 'owner@example.com', {
        emailRedirectTo: 'http://localhost:5173/auth/callback',
      });
    });
    expect(
      await screen.findByText('Confirmation email sent. Check your inbox for the link.'),
    ).toBeInTheDocument();
  });

  it('shows mapped sign-in errors without a resend action for wrong credentials', async () => {
    signInMock.mockRejectedValueOnce(
      new AuthActionError(
        'invalid-credentials',
        'Email or password is incorrect. Check your details and try again.',
      ),
    );
    renderRoute(['/login'], { auth: makeTestAuth() });

    fireEvent.change(screen.getByLabelText(/^email$/i), {
      target: { value: 'owner@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/^password$/i), {
      target: { value: 'wrong-password' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^log in$/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/email or password is incorrect/i);
    expect(
      screen.queryByRole('button', { name: /resend confirmation email/i }),
    ).not.toBeInTheDocument();
  });

  it('explains setup when accounts are not connected', () => {
    renderRoute(['/login'], { auth: makeTestAuth({ status: 'unconfigured' }) });

    expect(
      screen.getByRole('heading', { level: 2, name: /accounts aren’t connected yet/i }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'Log in' })).not.toBeInTheDocument();
  });

  it('redirects an already signed-in visitor to a safe internal destination', async () => {
    const { router } = renderRoute(['/login?next=%2Fabout'], { auth: makeSignedInAuth() });

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/about');
    });
    expect(
      await screen.findByRole('heading', { level: 1, name: /a considered home/i }),
    ).toBeInTheDocument();
  });

  it('ignores external next parameters for signed-in visitors', async () => {
    const { router } = renderRoute(['/login?next=https%3A%2F%2Fevil.example%2Fsteal'], {
      auth: makeSignedInAuth(),
    });

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/');
    });
    expect(router.state.location.pathname).not.toContain('evil.example');
  });
});

describe('RegisterPage', () => {
  it('validates required fields and mismatched passwords', () => {
    renderRoute(['/register'], { auth: makeTestAuth() });

    fireEvent.change(screen.getByLabelText(/^password$/i), {
      target: { value: 'secret123' },
    });
    fireEvent.change(screen.getByLabelText(/^confirm password$/i), {
      target: { value: 'different123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));

    expect(screen.getByText('Enter your email address.')).toBeInTheDocument();
    expect(screen.getByText('Passwords do not match.')).toBeInTheDocument();
    expect(signUpMock).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/^username$/i), {
      target: { value: 'bad name' },
    });
    fireEvent.change(screen.getByLabelText(/^email$/i), {
      target: { value: 'new@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/^confirm password$/i), {
      target: { value: 'secret123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));

    expect(screen.getByText(/use only letters, numbers, and underscores/i)).toBeInTheDocument();
    expect(signUpMock).not.toHaveBeenCalled();
  });

  it('registers and shows the inbox confirmation state with resend', async () => {
    signUpMock.mockResolvedValueOnce({ requiresEmailConfirmation: true });
    resendMock.mockResolvedValueOnce(undefined);

    renderRoute(['/register'], { auth: makeTestAuth() });

    fireEvent.change(screen.getByLabelText(/^username$/i), {
      target: { value: ' new_user ' },
    });
    fireEvent.change(screen.getByLabelText(/^email$/i), {
      target: { value: ' new@example.com ' },
    });
    fireEvent.change(screen.getByLabelText(/^password$/i), {
      target: { value: 'secret123' },
    });
    fireEvent.change(screen.getByLabelText(/^confirm password$/i), {
      target: { value: 'secret123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));

    expect(
      await screen.findByRole('heading', { level: 2, name: /check your inbox/i }),
    ).toBeInTheDocument();
    expect(screen.getByText('new@example.com')).toBeInTheDocument();
    expect(signUpMock).toHaveBeenCalledWith(
      expect.anything(),
      { email: 'new@example.com', password: 'secret123', username: 'new_user' },
      { emailRedirectTo: 'http://localhost:5173/auth/callback' },
    );

    fireEvent.click(screen.getByRole('button', { name: /resend confirmation email/i }));

    await waitFor(() => {
      expect(resendMock).toHaveBeenCalledWith(expect.anything(), 'new@example.com', {
        emailRedirectTo: 'http://localhost:5173/auth/callback',
      });
    });
    expect(
      await screen.findByText('Confirmation email sent. Check your inbox for the link.'),
    ).toBeInTheDocument();
  });

  it('confirms account creation when Supabase signs the user in immediately', async () => {
    signUpMock.mockResolvedValueOnce({ requiresEmailConfirmation: false });
    renderRoute(['/register'], { auth: makeTestAuth() });

    fireEvent.change(screen.getByLabelText(/^email$/i), {
      target: { value: 'new@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/^password$/i), {
      target: { value: 'secret123' },
    });
    fireEvent.change(screen.getByLabelText(/^confirm password$/i), {
      target: { value: 'secret123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByText('Account created. You’re being signed in…')).toBeInTheDocument();
  });

  it('shows a mapped error when registration is rejected', async () => {
    signUpMock.mockRejectedValueOnce(
      new AuthActionError(
        'email-in-use',
        'An account with that email already exists. Try signing in instead.',
      ),
    );
    renderRoute(['/register'], { auth: makeTestAuth() });

    fireEvent.change(screen.getByLabelText(/^email$/i), {
      target: { value: 'owner@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/^password$/i), {
      target: { value: 'secret123' },
    });
    fireEvent.change(screen.getByLabelText(/^confirm password$/i), {
      target: { value: 'secret123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/already exists/i);
  });
});

describe('ForgotPasswordPage', () => {
  it('sends a reset email to the configured reset URL and confirms without revealing accounts', async () => {
    resetRequestMock.mockResolvedValueOnce(undefined);
    renderRoute(['/forgot-password'], { auth: makeTestAuth() });

    fireEvent.click(screen.getByRole('button', { name: /send reset link/i }));
    expect(screen.getByText('Enter your email address.')).toBeInTheDocument();
    expect(resetRequestMock).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/^email$/i), {
      target: { value: ' owner@example.com ' },
    });
    fireEvent.click(screen.getByRole('button', { name: /send reset link/i }));

    await waitFor(() => {
      expect(resetRequestMock).toHaveBeenCalledWith(expect.anything(), 'owner@example.com', {
        redirectTo: 'http://localhost:5173/reset-password',
      });
    });
    expect(
      await screen.findByRole('heading', { level: 2, name: /check your inbox/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/if an account exists for/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /use a different email/i }));
    expect(screen.getByRole('form', { name: 'Reset password' })).toBeInTheDocument();
  });

  it('shows mapped recovery request errors', async () => {
    resetRequestMock.mockRejectedValueOnce(
      new AuthActionError('rate-limited', 'Too many attempts. Please wait a moment and try again.'),
    );
    renderRoute(['/forgot-password'], { auth: makeTestAuth() });

    fireEvent.change(screen.getByLabelText(/^email$/i), {
      target: { value: 'owner@example.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: /send reset link/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/too many attempts/i);
  });
});

describe('ResetPasswordPage', () => {
  it('shows an invalid-link state without a recovery session', () => {
    renderRoute(['/reset-password'], { auth: makeTestAuth() });

    expect(
      screen.getByRole('heading', { level: 2, name: /this reset link isn’t valid/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /request a new reset link/i })).toHaveAttribute(
      'href',
      '/forgot-password',
    );
  });

  it('shows an invalid-link state for error parameters even with a session', () => {
    renderRoute(['/reset-password?error=access_denied'], { auth: makeSignedInAuth() });

    expect(
      screen.getByRole('heading', { level: 2, name: /this reset link isn’t valid/i }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'Set new password' })).not.toBeInTheDocument();
  });

  it('waits for the session check before rendering the form', () => {
    renderRoute(['/reset-password'], { auth: makeTestAuth({ status: 'loading' }) });

    expect(screen.getByRole('status')).toHaveTextContent('Checking your recovery link…');
  });

  it('validates and updates the password for a recovery session', async () => {
    updatePasswordMock.mockResolvedValueOnce(undefined);
    renderRoute(['/reset-password'], { auth: makeSignedInAuth() });

    fireEvent.change(screen.getByLabelText(/^new password$/i), {
      target: { value: 'newsecret123' },
    });
    fireEvent.change(screen.getByLabelText(/^confirm new password$/i), {
      target: { value: 'mismatch123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /update password/i }));
    expect(screen.getByText('Passwords do not match.')).toBeInTheDocument();
    expect(updatePasswordMock).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/^confirm new password$/i), {
      target: { value: 'newsecret123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /update password/i }));

    await waitFor(() => {
      expect(updatePasswordMock).toHaveBeenCalledWith(expect.anything(), 'newsecret123');
    });
    expect(
      await screen.findByRole('heading', { level: 2, name: /password updated/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /go to your profile/i })).toHaveAttribute(
      'href',
      '/profile',
    );
  });

  it('shows mapped errors when the password update fails', async () => {
    updatePasswordMock.mockRejectedValueOnce(
      new AuthActionError(
        'link-expired',
        'This link is invalid or has expired. Request a new one and try again.',
      ),
    );
    renderRoute(['/reset-password'], { auth: makeSignedInAuth() });

    fireEvent.change(screen.getByLabelText(/^new password$/i), {
      target: { value: 'newsecret123' },
    });
    fireEvent.change(screen.getByLabelText(/^confirm new password$/i), {
      target: { value: 'newsecret123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /update password/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/invalid or has expired/i);
  });
});

describe('AuthCallbackPage', () => {
  it('explains when a confirmation link could not be verified', () => {
    renderRoute(['/auth/callback'], { auth: makeTestAuth() });

    expect(
      screen.getByRole('heading', { level: 2, name: /we couldn’t confirm that link/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /go to log in/i })).toHaveAttribute('href', '/login');
  });

  it('waits while the session is loading', () => {
    renderRoute(['/auth/callback'], { auth: makeTestAuth({ status: 'loading' }) });

    expect(screen.getByRole('status')).toHaveTextContent('Confirming your email…');
  });

  it('confirms the email and returns only to a safe internal path', () => {
    renderRoute(['/auth/callback?next=%2Fprojects'], { auth: makeSignedInAuth() });

    expect(
      screen.getByRole('heading', { level: 2, name: /email address confirmed/i }),
    ).toBeInTheDocument();
    expect(screen.getByText('owner@example.com')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^continue/i })).toHaveAttribute('href', '/projects');
  });

  it('falls back home when the callback next target is external', () => {
    renderRoute(['/auth/callback?next=https%3A%2F%2Fevil.example'], {
      auth: makeSignedInAuth(),
    });

    expect(screen.getByRole('link', { name: /^continue/i })).toHaveAttribute('href', '/');
  });

  it('treats error parameters as a failed confirmation even with a session', () => {
    renderRoute(['/auth/callback?error=access_denied'], { auth: makeSignedInAuth() });

    expect(
      screen.getByRole('heading', { level: 2, name: /we couldn’t confirm that link/i }),
    ).toBeInTheDocument();
  });
});
