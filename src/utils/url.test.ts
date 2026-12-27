import { describe, expect, it } from 'vitest';

import { getSafeHttpUrl, getSafeHttpsUrl } from '@/utils/url';

describe('getSafeHttpUrl', () => {
  it('accepts trimmed http and https URLs', () => {
    expect(getSafeHttpUrl(' https://example.com/path?x=1 ')).toBe('https://example.com/path?x=1');
    expect(getSafeHttpUrl('http://localhost:5173/demo')).toBe('http://localhost:5173/demo');
  });

  it('rejects unsafe schemes, malformed values, and blanks', () => {
    expect(getSafeHttpUrl('javascript:alert(1)')).toBeNull();
    expect(getSafeHttpUrl('data:text/html,<h1>hi</h1>')).toBeNull();
    expect(getSafeHttpUrl('mailto:someone@example.com')).toBeNull();
    expect(getSafeHttpUrl('ftp://example.com/file')).toBeNull();
    expect(getSafeHttpUrl('not a url')).toBeNull();
    expect(getSafeHttpUrl('   ')).toBeNull();
    expect(getSafeHttpUrl(null)).toBeNull();
    expect(getSafeHttpUrl(undefined)).toBeNull();
  });
});

describe('getSafeHttpsUrl', () => {
  it('accepts only https URLs', () => {
    expect(getSafeHttpsUrl('https://images.example.com/cover.webp')).toBe(
      'https://images.example.com/cover.webp',
    );
    expect(getSafeHttpsUrl('http://images.example.com/cover.webp')).toBeNull();
    expect(getSafeHttpsUrl('javascript:alert(1)')).toBeNull();
  });
});
