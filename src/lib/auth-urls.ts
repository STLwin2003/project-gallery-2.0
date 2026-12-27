import { appEnv } from '@/lib/env';
import { getSafeInternalPath } from '@/utils/redirect';

function getSiteOrigin(): string {
  if (appEnv?.siteUrl) return appEnv.siteUrl;
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return 'http://localhost:5173';
}

/** Builds the confirmation/email-change callback URL for Supabase redirects. */
export function getAuthCallbackUrl(nextPath?: string): string {
  const url = new URL('/auth/callback', getSiteOrigin());

  if (nextPath) {
    const safeNext = getSafeInternalPath(nextPath, '');
    if (safeNext && safeNext !== '/') url.searchParams.set('next', safeNext);
  }

  return url.toString();
}

/** Builds the recovery URL Supabase redirects to after a reset email link. */
export function getPasswordResetUrl(): string {
  return new URL('/reset-password', getSiteOrigin()).toString();
}
