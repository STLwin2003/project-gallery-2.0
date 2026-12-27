const AUTH_ROUTE_PREFIXES = [
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/auth/',
];

function isAuthRoutePath(pathname: string): boolean {
  return AUTH_ROUTE_PREFIXES.some(
    (prefix) => pathname === prefix || (prefix.endsWith('/') && pathname.startsWith(prefix)),
  );
}

/**
 * Returns a safe internal path (pathname + search + hash) or the fallback.
 * External URLs, protocol-relative URLs, backslashes, control characters, and
 * authentication routes are rejected to prevent open redirects and loops.
 */
export function getSafeInternalPath(value: unknown, fallback = '/'): string {
  if (typeof value !== 'string') return fallback;

  const candidate = value.trim();
  if (!candidate || candidate.length > 2048) return fallback;
  if (!candidate.startsWith('/') || candidate.startsWith('//')) return fallback;
  if (candidate.includes('\\')) return fallback;
  for (const character of candidate) {
    const code = character.charCodeAt(0);
    if (code < 0x20 || code === 0x7f) return fallback;
  }

  let url: URL;
  try {
    url = new URL(candidate, 'https://projecthub.invalid');
  } catch {
    return fallback;
  }

  if (url.origin !== 'https://projecthub.invalid') return fallback;
  if (isAuthRoutePath(url.pathname)) return fallback;

  return `${url.pathname}${url.search}${url.hash}`;
}

export interface AuthLocationLike {
  state?: unknown;
  search?: string;
}

/**
 * Resolves where to send a visitor after authenticating. Prefers the guarded
 * location preserved in router state, then a validated `next` query parameter.
 */
export function resolveAuthReturnPath(location: AuthLocationLike): string {
  const state = location.state;
  if (typeof state === 'object' && state !== null && 'from' in state) {
    const from = (state as { from?: unknown }).from;

    if (typeof from === 'string') {
      const safe = getSafeInternalPath(from, '');
      if (safe) return safe;
    } else if (typeof from === 'object' && from !== null) {
      const record = from as { pathname?: unknown; search?: unknown; hash?: unknown };
      if (typeof record.pathname === 'string') {
        const search = typeof record.search === 'string' ? record.search : '';
        const hash = typeof record.hash === 'string' ? record.hash : '';
        const safe = getSafeInternalPath(`${record.pathname}${search}${hash}`, '');
        if (safe) return safe;
      }
    }
  }

  const next = new URLSearchParams(location.search ?? '').get('next');
  if (next) {
    const safe = getSafeInternalPath(next, '');
    if (safe) return safe;
  }

  return '/';
}

/** Appends a safe `next` query parameter to an auth link when needed. */
export function appendNextParam(path: string, returnTo: string): string {
  const safe = getSafeInternalPath(returnTo, '/');
  if (safe === '/') return path;
  return `${path}?next=${encodeURIComponent(safe)}`;
}

/** Detects error parameters Supabase appends to expired/invalid email links. */
export function hasAuthLinkError(search: string, hash: string): boolean {
  const queryParams = new URLSearchParams(search);
  const hashParams = new URLSearchParams(hash.replace(/^#/, ''));

  for (const params of [queryParams, hashParams]) {
    if (params.has('error') || params.has('error_code') || params.has('error_description')) {
      return true;
    }
  }
  return false;
}
