import { describe, expect, it } from 'vitest';

import {
  appendNextParam,
  getSafeInternalPath,
  hasAuthLinkError,
  resolveAuthReturnPath,
} from '@/utils/redirect';

describe('getSafeInternalPath', () => {
  it('keeps safe internal paths with search and hash intact', () => {
    expect(getSafeInternalPath('/projects/atlas-notes?tab=details#top')).toBe(
      '/projects/atlas-notes?tab=details#top',
    );
    expect(getSafeInternalPath('  /my-likes  ')).toBe('/my-likes');
    expect(getSafeInternalPath('/')).toBe('/');
  });

  it('rejects external, protocol-relative, and malformed targets', () => {
    const fallback = '/profile';
    expect(getSafeInternalPath('https://evil.example/phish', fallback)).toBe(fallback);
    expect(getSafeInternalPath('//evil.example/phish', fallback)).toBe(fallback);
    expect(getSafeInternalPath('/\\evil.example', fallback)).toBe(fallback);
    expect(getSafeInternalPath('javascript:alert(1)', fallback)).toBe(fallback);
    expect(getSafeInternalPath('projects', fallback)).toBe(fallback);
    expect(getSafeInternalPath('', fallback)).toBe(fallback);
    expect(getSafeInternalPath(null, fallback)).toBe(fallback);
    expect(getSafeInternalPath('/projects\nnext', fallback)).toBe(fallback);
    expect(getSafeInternalPath(`/${'a'.repeat(2048)}`, fallback)).toBe(fallback);
  });

  it('rejects auth routes to avoid redirect loops', () => {
    expect(getSafeInternalPath('/login', '/')).toBe('/');
    expect(getSafeInternalPath('/register?next=/profile', '/')).toBe('/');
    expect(getSafeInternalPath('/forgot-password', '/')).toBe('/');
    expect(getSafeInternalPath('/reset-password#access_token=x', '/')).toBe('/');
    expect(getSafeInternalPath('/auth/callback?code=abc', '/')).toBe('/');
    expect(getSafeInternalPath('/login-help', '/login-help')).toBe('/login-help');
  });
});

describe('resolveAuthReturnPath', () => {
  it('prefers a guarded router location from state', () => {
    expect(
      resolveAuthReturnPath({
        state: {
          from: {
            pathname: '/projects/atlas-notes',
            search: '?ref=login',
            hash: '#details',
          },
        },
      }),
    ).toBe('/projects/atlas-notes?ref=login#details');
  });

  it('validates the next query parameter when state is absent', () => {
    expect(resolveAuthReturnPath({ search: '?next=%2Fmy-likes' })).toBe('/my-likes');
    expect(resolveAuthReturnPath({ search: '?next=https%3A%2F%2Fevil.example' })).toBe('/');
    expect(resolveAuthReturnPath({ search: '?next=%2F%2Fevil.example' })).toBe('/');
    expect(resolveAuthReturnPath({ search: '?next=%2Flogin' })).toBe('/');
  });

  it('falls back to home when state and query are unsafe or missing', () => {
    expect(resolveAuthReturnPath({ state: { from: 'https://evil.example' } })).toBe('/');
    expect(resolveAuthReturnPath({ state: { from: 42 } })).toBe('/');
    expect(resolveAuthReturnPath({})).toBe('/');
  });
});

describe('appendNextParam', () => {
  it('adds an encoded next parameter only for non-root safe paths', () => {
    expect(appendNextParam('/register', '/projects?q=atlas')).toBe(
      '/register?next=%2Fprojects%3Fq%3Datlas',
    );
    expect(appendNextParam('/register', '/')).toBe('/register');
    expect(appendNextParam('/register', 'https://evil.example')).toBe('/register');
  });
});

describe('hasAuthLinkError', () => {
  it('detects Supabase error parameters in query strings and hashes', () => {
    expect(hasAuthLinkError('?error=access_denied', '')).toBe(true);
    expect(hasAuthLinkError('', '#error_code=otp_expired&error_description=Expired')).toBe(true);
    expect(hasAuthLinkError('?code=valid-code', '')).toBe(false);
    expect(hasAuthLinkError('', '#type=recovery&access_token=abc')).toBe(false);
  });
});
