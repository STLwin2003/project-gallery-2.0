export interface RawEnv {
  readonly VITE_SUPABASE_URL?: string | undefined;
  readonly VITE_SUPABASE_ANON_KEY?: string | undefined;
  readonly VITE_SITE_URL?: string | undefined;
}

export interface AppEnv {
  /** Normalized project origin, without a trailing slash. */
  readonly supabaseUrl: string;
  /** Browser-safe anon or publishable key. */
  readonly supabaseAnonKey: string;
  /** Canonical site origin used when building authentication redirects. */
  readonly siteUrl: string;
}

export interface EnvValidationResult {
  /** Present only when every supplied value is valid and safe to use. */
  readonly env: AppEnv | null;
  readonly issues: string[];
  /** True when a secret or service-role credential was supplied as a VITE_ key. */
  readonly unsafeKey: boolean;
}

function isLoopbackHost(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
}

function parseHttpUrl(value: string): URL | null {
  try {
    const url = new URL(value);
    const isSecure = url.protocol === 'https:';
    const isLocalHttp = url.protocol === 'http:' && isLoopbackHost(url.hostname);

    if (!isSecure && !isLocalHttp) return null;
    return url;
  } catch {
    return null;
  }
}

function readJwtRole(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const payloadPart = parts[1];
  if (!payloadPart) return null;

  try {
    const base64 = payloadPart.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const payload: unknown = JSON.parse(atob(padded));

    if (typeof payload === 'object' && payload !== null && 'role' in payload) {
      const role = (payload as { role?: unknown }).role;
      return typeof role === 'string' ? role : null;
    }
  } catch {
    return null;
  }

  return null;
}

/**
 * Supabase secret keys, personal access tokens, and legacy service-role JWTs
 * must never reach a VITE_ variable. This is a last line of defense, not a
 * substitute for keeping secrets out of frontend configuration.
 */
export function isUnsafeSupabaseKey(key: string): boolean {
  const trimmed = key.trim();
  if (trimmed.startsWith('sb_secret_') || trimmed.startsWith('sbp_')) return true;
  return readJwtRole(trimmed) === 'service_role';
}

function getDefaultSiteUrl(): string {
  if (typeof window !== 'undefined' && /^https?:$/.test(window.location.protocol)) {
    return window.location.origin;
  }
  return 'http://localhost:5173';
}

/**
 * Validates the public Vite environment without ever logging secret values.
 * Invalid configuration disables the Supabase client instead of failing open.
 */
export function validateEnv(
  raw: RawEnv,
  fallbackSiteUrl = getDefaultSiteUrl(),
): EnvValidationResult {
  const issues: string[] = [];
  const rawUrl = raw.VITE_SUPABASE_URL?.trim() ?? '';
  const rawKey = raw.VITE_SUPABASE_ANON_KEY?.trim() ?? '';
  const rawSiteUrl = raw.VITE_SITE_URL?.trim() ?? '';
  let unsafeKey = false;

  let parsedUrl: URL | null = null;
  if (!rawUrl) {
    issues.push(
      'VITE_SUPABASE_URL is missing. Copy .env.example to .env.local and add your project URL.',
    );
  } else if (rawUrl.includes('your-project-ref')) {
    issues.push('VITE_SUPABASE_URL still contains the example placeholder.');
  } else {
    parsedUrl = parseHttpUrl(rawUrl);
    if (!parsedUrl) {
      issues.push(
        'VITE_SUPABASE_URL must be a valid https:// URL (http:// is allowed only for localhost).',
      );
    }
  }

  let keyIsUsable = false;
  if (!rawKey) {
    issues.push('VITE_SUPABASE_ANON_KEY is missing. Use your project’s anon or publishable key.');
  } else if (rawKey.includes('your-supabase')) {
    issues.push('VITE_SUPABASE_ANON_KEY still contains the example placeholder.');
  } else if (isUnsafeSupabaseKey(rawKey)) {
    unsafeKey = true;
    issues.push(
      'VITE_SUPABASE_ANON_KEY looks like a secret or service-role credential. Use only the public anon/publishable key and rotate the exposed secret.',
    );
  } else {
    keyIsUsable = true;
  }

  let siteUrl = fallbackSiteUrl;
  if (rawSiteUrl) {
    const parsedSiteUrl = parseHttpUrl(rawSiteUrl);
    if (parsedSiteUrl) {
      siteUrl = parsedSiteUrl.origin;
    } else {
      issues.push(
        'VITE_SITE_URL must be a valid https:// URL (http:// is allowed only for localhost).',
      );
    }
  }

  if (issues.length > 0 || !parsedUrl || !keyIsUsable) {
    return { env: null, issues, unsafeKey };
  }

  return {
    env: {
      supabaseUrl: parsedUrl.origin,
      supabaseAnonKey: rawKey,
      siteUrl,
    },
    issues: [],
    unsafeKey: false,
  };
}

export const envValidation = validateEnv(import.meta.env);
export const appEnv = envValidation.env;
export const envIssues = envValidation.issues;
export const supabaseKeyIssue = envValidation.unsafeKey;
export const supabaseEnv = appEnv
  ? { url: appEnv.supabaseUrl, anonKey: appEnv.supabaseAnonKey }
  : null;
export const isSupabaseConfigured = supabaseEnv !== null;
