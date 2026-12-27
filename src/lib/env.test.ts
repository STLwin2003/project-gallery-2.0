import { describe, expect, it } from 'vitest';

import { isUnsafeSupabaseKey, validateEnv } from '@/lib/env';

const FALLBACK_SITE_URL = 'http://localhost:5173';

function makeJwt(payload: Record<string, unknown>): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = btoa(JSON.stringify(payload));
  return `${header}.${body}.test-signature`;
}

describe('validateEnv', () => {
  it('reports both missing Supabase values without exposing secrets', () => {
    const result = validateEnv({}, FALLBACK_SITE_URL);

    expect(result.env).toBeNull();
    expect(result.unsafeKey).toBe(false);
    expect(result.issues).toHaveLength(2);
    expect(result.issues.join(' ')).toContain('VITE_SUPABASE_URL');
    expect(result.issues.join(' ')).toContain('VITE_SUPABASE_ANON_KEY');
  });

  it('rejects the example placeholders', () => {
    const result = validateEnv(
      {
        VITE_SUPABASE_URL: 'https://your-project-ref.supabase.co',
        VITE_SUPABASE_ANON_KEY: 'your-supabase-anon-or-publishable-key',
      },
      FALLBACK_SITE_URL,
    );

    expect(result.env).toBeNull();
    expect(result.issues).toHaveLength(2);
    expect(result.issues.every((issue) => issue.includes('placeholder'))).toBe(true);
  });

  it('accepts a valid project URL and publishable key, normalizing the origin', () => {
    const result = validateEnv(
      {
        VITE_SUPABASE_URL: 'https://demo-project.supabase.co/some/path/',
        VITE_SUPABASE_ANON_KEY: 'sb_publishable_demo_key',
      },
      FALLBACK_SITE_URL,
    );

    expect(result).toEqual({
      env: {
        supabaseUrl: 'https://demo-project.supabase.co',
        supabaseAnonKey: 'sb_publishable_demo_key',
        siteUrl: FALLBACK_SITE_URL,
      },
      issues: [],
      unsafeKey: false,
    });
  });

  it('accepts a legacy anon JWT', () => {
    const anonJwt = makeJwt({ role: 'anon', iss: 'supabase' });
    const result = validateEnv(
      {
        VITE_SUPABASE_URL: 'https://demo-project.supabase.co',
        VITE_SUPABASE_ANON_KEY: anonJwt,
      },
      FALLBACK_SITE_URL,
    );

    expect(result.env?.supabaseAnonKey).toBe(anonJwt);
    expect(result.unsafeKey).toBe(false);
  });

  it('allows http only for loopback Supabase URLs', () => {
    const local = validateEnv(
      {
        VITE_SUPABASE_URL: 'http://127.0.0.1:54321',
        VITE_SUPABASE_ANON_KEY: 'sb_publishable_local',
      },
      FALLBACK_SITE_URL,
    );
    expect(local.env?.supabaseUrl).toBe('http://127.0.0.1:54321');

    const remote = validateEnv(
      {
        VITE_SUPABASE_URL: 'http://demo-project.supabase.co',
        VITE_SUPABASE_ANON_KEY: 'sb_publishable_local',
      },
      FALLBACK_SITE_URL,
    );
    expect(remote.env).toBeNull();
    expect(remote.issues.join(' ')).toContain('https://');
  });

  it.each([
    ['a secret key', 'sb_secret_do_not_ship'],
    ['a personal access token', 'sbp_do_not_ship'],
    ['a service-role JWT', makeJwt({ role: 'service_role' })],
  ])('rejects %s supplied as the public key', (_label, key) => {
    const result = validateEnv(
      {
        VITE_SUPABASE_URL: 'https://demo-project.supabase.co',
        VITE_SUPABASE_ANON_KEY: key,
      },
      FALLBACK_SITE_URL,
    );

    expect(result.env).toBeNull();
    expect(result.unsafeKey).toBe(true);
    expect(result.issues.join(' ')).toMatch(/secret|service-role/);
  });

  it('normalizes a valid site URL and rejects an invalid one', () => {
    const valid = validateEnv(
      {
        VITE_SUPABASE_URL: 'https://demo-project.supabase.co',
        VITE_SUPABASE_ANON_KEY: 'sb_publishable_demo_key',
        VITE_SITE_URL: 'https://projecthub.example/portfolio?ref=test',
      },
      FALLBACK_SITE_URL,
    );
    expect(valid.env?.siteUrl).toBe('https://projecthub.example');

    const invalid = validateEnv(
      {
        VITE_SUPABASE_URL: 'https://demo-project.supabase.co',
        VITE_SUPABASE_ANON_KEY: 'sb_publishable_demo_key',
        VITE_SITE_URL: 'not-a-url',
      },
      FALLBACK_SITE_URL,
    );
    expect(invalid.env).toBeNull();
    expect(invalid.issues.join(' ')).toContain('VITE_SITE_URL');
  });
});

describe('isUnsafeSupabaseKey', () => {
  it('distinguishes public keys from secret-like credentials', () => {
    expect(isUnsafeSupabaseKey('sb_publishable_demo_key')).toBe(false);
    expect(isUnsafeSupabaseKey(makeJwt({ role: 'anon' }))).toBe(false);
    expect(isUnsafeSupabaseKey('sb_secret_demo')).toBe(true);
    expect(isUnsafeSupabaseKey('sbp_demo')).toBe(true);
    expect(isUnsafeSupabaseKey(makeJwt({ role: 'service_role' }))).toBe(true);
  });
});
