import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/types/database';
import type { UserRole } from '@/types/auth';

export type AuthActionErrorCode =
  | 'not-configured'
  | 'invalid-credentials'
  | 'email-not-confirmed'
  | 'email-in-use'
  | 'weak-password'
  | 'rate-limited'
  | 'signup-disabled'
  | 'invalid-input'
  | 'same-password'
  | 'reauthentication-required'
  | 'link-expired'
  | 'unknown';

type AuthActionContext =
  | 'sign-in'
  | 'sign-up'
  | 'resend-confirmation'
  | 'reset-request'
  | 'update-password'
  | 'update-email';

const fallbackMessages: Record<AuthActionContext, string> = {
  'sign-in': 'We couldn’t sign you in. Please check your details and try again.',
  'sign-up': 'We couldn’t create your account. Please try again.',
  'resend-confirmation': 'We couldn’t send a new confirmation email. Please try again.',
  'reset-request': 'We couldn’t send the reset email. Please try again.',
  'update-password': 'We couldn’t update your password. Please try again.',
  'update-email': 'We couldn’t start the email change. Please try again.',
};

/**
 * User-safe authentication error. Raw Supabase messages are mapped to clear
 * copy without revealing whether an email address exists.
 */
export class AuthActionError extends Error {
  readonly code: AuthActionErrorCode;

  constructor(code: AuthActionErrorCode, message: string) {
    super(message);
    this.name = 'AuthActionError';
    this.code = code;
  }
}

export function isAuthActionError(error: unknown): error is AuthActionError {
  return error instanceof AuthActionError;
}

interface AuthErrorShape {
  code: string | null;
  status: number | null;
  message: string | null;
}

function readAuthError(error: unknown): AuthErrorShape {
  if (typeof error !== 'object' || error === null) {
    return { code: null, status: null, message: null };
  }
  const record = error as Record<string, unknown>;
  return {
    code: typeof record.code === 'string' ? record.code : null,
    status: typeof record.status === 'number' ? record.status : null,
    message: typeof record.message === 'string' ? record.message : null,
  };
}

function mapAuthError(error: unknown, context: AuthActionContext): AuthActionError {
  const { code, status, message } = readAuthError(error);
  const normalizedMessage = message?.toLowerCase() ?? '';

  if (code === 'invalid_credentials' || normalizedMessage.includes('invalid login credentials')) {
    return new AuthActionError(
      'invalid-credentials',
      'Email or password is incorrect. Check your details and try again.',
    );
  }

  if (code === 'email_not_confirmed' || normalizedMessage.includes('email not confirmed')) {
    return new AuthActionError(
      'email-not-confirmed',
      'Confirm your email address before signing in. Check your inbox for the confirmation link.',
    );
  }

  if (
    code === 'user_already_exists' ||
    code === 'email_exists' ||
    normalizedMessage.includes('already registered') ||
    normalizedMessage.includes('already been registered')
  ) {
    return new AuthActionError(
      'email-in-use',
      'An account with that email already exists. Try signing in instead.',
    );
  }

  if (code === 'weak_password' || normalizedMessage.includes('weak password')) {
    return new AuthActionError(
      'weak-password',
      'Choose a stronger password with at least 8 characters.',
    );
  }

  if (
    code === 'over_email_send_rate_limit' ||
    code === 'over_request_rate_limit' ||
    status === 429 ||
    normalizedMessage.includes('rate limit') ||
    normalizedMessage.includes('too many')
  ) {
    return new AuthActionError(
      'rate-limited',
      'Too many attempts. Please wait a moment and try again.',
    );
  }

  if (
    code === 'signup_disabled' ||
    code === 'email_provider_disabled' ||
    code === 'provider_disabled'
  ) {
    return new AuthActionError('signup-disabled', 'New sign-ups are currently disabled.');
  }

  if (
    code === 'flow_state_expired' ||
    code === 'flow_state_not_found' ||
    code === 'otp_expired' ||
    code === 'bad_code_verifier'
  ) {
    return new AuthActionError(
      'link-expired',
      'This link is invalid or has expired. Request a new one and try again.',
    );
  }

  if (code === 'same_password') {
    return new AuthActionError(
      'same-password',
      'Choose a password that is different from your current one.',
    );
  }

  if (code === 'reauthentication_needed') {
    return new AuthActionError(
      'reauthentication-required',
      'Please sign in again before changing your email or password.',
    );
  }

  if (
    code === 'validation_failed' ||
    code === 'email_address_invalid' ||
    code === 'invalid_email' ||
    normalizedMessage.includes('invalid email')
  ) {
    return new AuthActionError(
      'invalid-input',
      'Please check the details you entered and try again.',
    );
  }

  return new AuthActionError('unknown', fallbackMessages[context]);
}

function throwMappedAuthError(
  error: unknown,
  context: AuthActionContext,
  options: { allowUserNotFound?: boolean } = {},
): void {
  if (
    options.allowUserNotFound &&
    (readAuthError(error).code === 'user_not_found' ||
      (readAuthError(error).message ?? '').toLowerCase().includes('user not found'))
  ) {
    return;
  }
  throw mapAuthError(error, context);
}

type AuthClient = SupabaseClient<Database>;

export interface SignUpInput {
  email: string;
  password: string;
  username?: string | undefined;
}

export interface SignUpResult {
  /** True when Supabase requires the visitor to confirm their email first. */
  requiresEmailConfirmation: boolean;
}

export interface SignUpOptions {
  emailRedirectTo: string;
}

/** Signs in with email and password. Auth state updates through AuthProvider. */
export async function signInWithPassword(
  client: AuthClient,
  input: { email: string; password: string },
): Promise<void> {
  const { error } = await client.auth.signInWithPassword({
    email: input.email.trim(),
    password: input.password,
  });

  if (error) throw mapAuthError(error, 'sign-in');
}

/**
 * Creates an email/password account. The username hint is passed in user
 * metadata for the signup trigger; the database ignores any role claims.
 */
export async function signUpWithPassword(
  client: AuthClient,
  input: SignUpInput,
  options: SignUpOptions,
): Promise<SignUpResult> {
  const username = input.username?.trim();

  const { data, error } = await client.auth.signUp({
    email: input.email.trim(),
    password: input.password,
    options: {
      emailRedirectTo: options.emailRedirectTo,
      data: username ? { username } : undefined,
    },
  });

  if (error) throw mapAuthError(error, 'sign-up');

  return { requiresEmailConfirmation: data.session === null };
}

/** Resends the signup confirmation email. */
export async function resendSignupConfirmation(
  client: AuthClient,
  email: string,
  options: SignUpOptions,
): Promise<void> {
  const { error } = await client.auth.resend({
    type: 'signup',
    email: email.trim(),
    options: { emailRedirectTo: options.emailRedirectTo },
  });

  if (error) throw mapAuthError(error, 'resend-confirmation');
}

/** Requests a password recovery email. Never reveals whether the account exists. */
export async function requestPasswordReset(
  client: AuthClient,
  email: string,
  options: { redirectTo: string },
): Promise<void> {
  const { error } = await client.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: options.redirectTo,
  });

  if (error) throwMappedAuthError(error, 'reset-request', { allowUserNotFound: true });
}

/** Sets a new password for the current authenticated/recovery session. */
export async function updatePassword(client: AuthClient, password: string): Promise<void> {
  const { error } = await client.auth.updateUser({ password });
  if (error) throw mapAuthError(error, 'update-password');
}

/** Starts an email address change; Supabase sends confirmation links. */
export async function updateEmail(
  client: AuthClient,
  email: string,
  options: { emailRedirectTo: string },
): Promise<void> {
  const { error } = await client.auth.updateUser(
    { email: email.trim() },
    { emailRedirectTo: options.emailRedirectTo },
  );
  if (error) throw mapAuthError(error, 'update-email');
}

/**
 * Reads the user's role from the database rather than trusting editable user
 * metadata. A missing row is a regular user; any query failure is handled by
 * the caller as "not an administrator" (fail closed).
 */
export async function fetchUserRole(
  client: SupabaseClient<Database>,
  userId: string,
): Promise<UserRole> {
  const { data, error } = await client
    .from('user_roles')
    .select('role')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw new Error('Unable to load your role.');

  return data?.role === 'admin' ? 'admin' : 'user';
}
