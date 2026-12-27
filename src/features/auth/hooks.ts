import { useMutation } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router';

import { useAuth } from '@/hooks/useAuth';

import {
  AuthActionError,
  requestPasswordReset,
  resendSignupConfirmation,
  signInWithPassword,
  signUpWithPassword,
  updateEmail,
  updatePassword,
  type SignUpInput,
} from '@/services/auth.service';
import { getAuthCallbackUrl, getPasswordResetUrl } from '@/lib/auth-urls';
import { getOptionalSupabaseClient } from '@/lib/supabase';

function getAuthClientOrThrow() {
  const client = getOptionalSupabaseClient();
  if (!client) {
    throw new AuthActionError(
      'not-configured',
      'Accounts aren’t connected yet. Add your Supabase URL and public key to .env.local and restart the dev server.',
    );
  }
  return client;
}

export function useSignInMutation() {
  return useMutation({
    mutationFn: (input: { email: string; password: string }) =>
      signInWithPassword(getAuthClientOrThrow(), input),
  });
}

export function useSignUpMutation() {
  return useMutation({
    mutationFn: (input: SignUpInput) =>
      signUpWithPassword(getAuthClientOrThrow(), input, {
        emailRedirectTo: getAuthCallbackUrl(),
      }),
  });
}

export function useResendConfirmationMutation() {
  return useMutation({
    mutationFn: (email: string) =>
      resendSignupConfirmation(getAuthClientOrThrow(), email, {
        emailRedirectTo: getAuthCallbackUrl(),
      }),
  });
}

export function useRequestPasswordResetMutation() {
  return useMutation({
    mutationFn: (email: string) =>
      requestPasswordReset(getAuthClientOrThrow(), email, {
        redirectTo: getPasswordResetUrl(),
      }),
  });
}

export function useUpdatePasswordMutation() {
  return useMutation({
    mutationFn: (password: string) => updatePassword(getAuthClientOrThrow(), password),
  });
}

export function useUpdateEmailMutation() {
  return useMutation({
    mutationFn: (email: string) =>
      updateEmail(getAuthClientOrThrow(), email, {
        emailRedirectTo: getAuthCallbackUrl('/profile'),
      }),
  });
}

interface SignOutAction {
  signOut: () => Promise<void>;
  isPending: boolean;
  error: string | null;
}

/** Shared sign-out handler with pending state, friendly errors, and home redirect. */
export function useSignOutAction(): SignOutAction {
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSignOut = useCallback(async () => {
    if (isPending) return;

    setIsPending(true);
    setError(null);
    try {
      await signOut();
      await navigate('/', { replace: true });
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : 'We couldn’t sign you out. Please try again.',
      );
    } finally {
      setIsPending(false);
    }
  }, [isPending, navigate, signOut]);

  return { signOut: handleSignOut, isPending, error };
}
