import type { SupabaseClient } from '@supabase/supabase-js';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  AuthActionError,
  fetchUserRole,
  requestPasswordReset,
  resendSignupConfirmation,
  signInWithPassword,
  signUpWithPassword,
  updateEmail,
  updatePassword,
} from '@/services/auth.service';
import type { Database } from '@/types/database';

function createFakeClient() {
  const query = {
    select: vi.fn(() => query),
    eq: vi.fn(() => query),
    maybeSingle: vi.fn(),
  };
  const auth = {
    signInWithPassword: vi.fn(),
    signUp: vi.fn(),
    resend: vi.fn(),
    resetPasswordForEmail: vi.fn(),
    updateUser: vi.fn(),
  };
  const from = vi.fn(() => query);
  const client = { auth, from } as unknown as SupabaseClient<Database>;

  return { client, auth, from, query };
}

async function expectAuthError(
  action: Promise<unknown>,
  code: AuthActionError['code'],
): Promise<AuthActionError> {
  try {
    await action;
  } catch (error) {
    expect(error).toBeInstanceOf(AuthActionError);
    const authError = error as AuthActionError;
    expect(authError.code).toBe(code);
    return authError;
  }
  throw new Error('Expected the action to reject with AuthActionError');
}

describe('auth.service', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('signs in with a trimmed email and maps invalid credentials safely', async () => {
    const fake = createFakeClient();
    fake.auth.signInWithPassword.mockResolvedValueOnce({ data: {}, error: null });

    await signInWithPassword(fake.client, { email: '  owner@example.com ', password: 'secret123' });

    expect(fake.auth.signInWithPassword).toHaveBeenCalledWith({
      email: 'owner@example.com',
      password: 'secret123',
    });

    fake.auth.signInWithPassword.mockResolvedValueOnce({
      data: {},
      error: {
        code: 'invalid_credentials',
        status: 400,
        message: 'Invalid login credentials',
      },
    });

    const error = await expectAuthError(
      signInWithPassword(fake.client, { email: 'owner@example.com', password: 'wrong' }),
      'invalid-credentials',
    );
    expect(error.message).toBe('Email or password is incorrect. Check your details and try again.');
    expect(error.message).not.toContain('Invalid login credentials');
  });

  it('maps email-not-confirmed and rate-limit responses', async () => {
    const fake = createFakeClient();
    fake.auth.signInWithPassword.mockResolvedValueOnce({
      data: {},
      error: { code: 'email_not_confirmed', status: 400, message: 'Email not confirmed' },
    });
    const unconfirmed = await expectAuthError(
      signInWithPassword(fake.client, { email: 'owner@example.com', password: 'secret123' }),
      'email-not-confirmed',
    );
    expect(unconfirmed.message).toMatch(/confirm your email/i);

    fake.auth.signInWithPassword.mockResolvedValueOnce({
      data: {},
      error: { code: 'over_request_rate_limit', status: 429, message: 'Too many requests' },
    });
    const limited = await expectAuthError(
      signInWithPassword(fake.client, { email: 'owner@example.com', password: 'secret123' }),
      'rate-limited',
    );
    expect(limited.message).toMatch(/too many attempts/i);
  });

  it('registers with username metadata and detects whether confirmation is required', async () => {
    const fake = createFakeClient();
    fake.auth.signUp
      .mockResolvedValueOnce({ data: { session: null }, error: null })
      .mockResolvedValueOnce({ data: { session: { access_token: 'token' } }, error: null });

    const first = await signUpWithPassword(
      fake.client,
      { email: ' new@example.com ', password: 'secret123', username: ' new_user ' },
      { emailRedirectTo: 'https://projecthub.test/auth/callback' },
    );
    expect(first.requiresEmailConfirmation).toBe(true);
    expect(fake.auth.signUp).toHaveBeenCalledWith({
      email: 'new@example.com',
      password: 'secret123',
      options: {
        emailRedirectTo: 'https://projecthub.test/auth/callback',
        data: { username: 'new_user' },
      },
    });

    const second = await signUpWithPassword(
      fake.client,
      { email: 'second@example.com', password: 'secret123' },
      { emailRedirectTo: 'https://projecthub.test/auth/callback' },
    );
    expect(second.requiresEmailConfirmation).toBe(false);
    expect(fake.auth.signUp).toHaveBeenLastCalledWith({
      email: 'second@example.com',
      password: 'secret123',
      options: {
        emailRedirectTo: 'https://projecthub.test/auth/callback',
        data: undefined,
      },
    });
  });

  it('maps duplicate registrations and weak passwords', async () => {
    const fake = createFakeClient();
    fake.auth.signUp.mockResolvedValueOnce({
      data: {},
      error: { code: 'user_already_exists', status: 422, message: 'User already registered' },
    });

    const duplicate = await expectAuthError(
      signUpWithPassword(
        fake.client,
        { email: 'owner@example.com', password: 'secret123' },
        { emailRedirectTo: 'https://projecthub.test/auth/callback' },
      ),
      'email-in-use',
    );
    expect(duplicate.message).toMatch(/already exists/i);

    fake.auth.signUp.mockResolvedValueOnce({
      data: {},
      error: { code: 'weak_password', status: 422, message: 'Password is too weak' },
    });
    await expectAuthError(
      signUpWithPassword(
        fake.client,
        { email: 'owner@example.com', password: '123' },
        { emailRedirectTo: 'https://projecthub.test/auth/callback' },
      ),
      'weak-password',
    );
  });

  it('resends confirmation emails with a redirect target', async () => {
    const fake = createFakeClient();
    fake.auth.resend.mockResolvedValueOnce({ data: {}, error: null });

    await resendSignupConfirmation(fake.client, ' owner@example.com ', {
      emailRedirectTo: 'https://projecthub.test/auth/callback',
    });

    expect(fake.auth.resend).toHaveBeenCalledWith({
      type: 'signup',
      email: 'owner@example.com',
      options: { emailRedirectTo: 'https://projecthub.test/auth/callback' },
    });
  });

  it('requests password resets without revealing unknown accounts', async () => {
    const fake = createFakeClient();
    fake.auth.resetPasswordForEmail.mockResolvedValueOnce({ data: {}, error: null });

    await requestPasswordReset(fake.client, ' owner@example.com ', {
      redirectTo: 'https://projecthub.test/reset-password',
    });
    expect(fake.auth.resetPasswordForEmail).toHaveBeenCalledWith('owner@example.com', {
      redirectTo: 'https://projecthub.test/reset-password',
    });

    fake.auth.resetPasswordForEmail.mockResolvedValueOnce({
      data: {},
      error: { code: 'user_not_found', status: 400, message: 'User not found' },
    });
    await expect(
      requestPasswordReset(fake.client, 'missing@example.com', {
        redirectTo: 'https://projecthub.test/reset-password',
      }),
    ).resolves.toBeUndefined();
  });

  it('maps rate limits and generic failures for reset requests', async () => {
    const fake = createFakeClient();
    fake.auth.resetPasswordForEmail.mockResolvedValueOnce({
      data: {},
      error: { code: 'over_email_send_rate_limit', status: 429, message: 'Rate limited' },
    });
    await expectAuthError(
      requestPasswordReset(fake.client, 'owner@example.com', {
        redirectTo: 'https://projecthub.test/reset-password',
      }),
      'rate-limited',
    );

    fake.auth.resetPasswordForEmail.mockResolvedValueOnce({
      data: {},
      error: { code: 'unexpected_failure', status: 500, message: 'Internal database detail' },
    });
    const generic = await expectAuthError(
      requestPasswordReset(fake.client, 'owner@example.com', {
        redirectTo: 'https://projecthub.test/reset-password',
      }),
      'unknown',
    );
    expect(generic.message).not.toContain('Internal database detail');
  });

  it('updates the password for the active session and maps expired links', async () => {
    const fake = createFakeClient();
    fake.auth.updateUser.mockResolvedValueOnce({ data: {}, error: null });

    await updatePassword(fake.client, 'new-secret-123');
    expect(fake.auth.updateUser).toHaveBeenCalledWith({ password: 'new-secret-123' });

    fake.auth.updateUser.mockResolvedValueOnce({
      data: {},
      error: { code: 'same_password', status: 422, message: 'Same password' },
    });
    await expectAuthError(updatePassword(fake.client, 'old-secret-123'), 'same-password');

    fake.auth.updateUser.mockResolvedValueOnce({
      data: {},
      error: { code: 'flow_state_expired', status: 401, message: 'Flow state expired' },
    });
    const expired = await expectAuthError(
      updatePassword(fake.client, 'new-secret-123'),
      'link-expired',
    );
    expect(expired.message).toMatch(/invalid or has expired/i);
  });

  it('starts email changes with a confirmation redirect', async () => {
    const fake = createFakeClient();
    fake.auth.updateUser.mockResolvedValueOnce({ data: {}, error: null });

    await updateEmail(fake.client, ' new@example.com ', {
      emailRedirectTo: 'https://projecthub.test/auth/callback?next=%2Fprofile',
    });

    expect(fake.auth.updateUser).toHaveBeenCalledWith(
      { email: 'new@example.com' },
      { emailRedirectTo: 'https://projecthub.test/auth/callback?next=%2Fprofile' },
    );

    fake.auth.updateUser.mockResolvedValueOnce({
      data: {},
      error: { code: 'reauthentication_needed', status: 401, message: 'Reauthentication needed' },
    });
    const error = await expectAuthError(
      updateEmail(fake.client, 'another@example.com', {
        emailRedirectTo: 'https://projecthub.test/auth/callback',
      }),
      'reauthentication-required',
    );
    expect(error.message).toMatch(/sign in again/i);
  });

  it('reads roles and fails closed with a safe error', async () => {
    const fake = createFakeClient();
    fake.query.maybeSingle.mockResolvedValueOnce({ data: { role: 'admin' }, error: null });
    await expect(fetchUserRole(fake.client, 'user-1')).resolves.toBe('admin');

    fake.query.maybeSingle.mockResolvedValueOnce({ data: null, error: null });
    await expect(fetchUserRole(fake.client, 'user-2')).resolves.toBe('user');

    fake.query.maybeSingle.mockResolvedValueOnce({
      data: null,
      error: { message: 'permission denied' },
    });
    await expect(fetchUserRole(fake.client, 'user-3')).rejects.toThrow('Unable to load your role.');
    expect(fake.query.eq).toHaveBeenCalledWith('user_id', 'user-3');
  });
});
