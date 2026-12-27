import { describe, expect, it } from 'vitest';

import {
  MAX_AVATAR_URL_LENGTH,
  MAX_BIO_LENGTH,
  normalizeOptionalText,
  validateAvatarUrl,
  validateBio,
  validateEmail,
  validatePassword,
  validatePasswordConfirmation,
  validateUsername,
} from '@/features/auth/validation';

describe('auth and profile validation', () => {
  it('validates email addresses', () => {
    expect(validateEmail('  owner@example.com ')).toBeNull();
    expect(validateEmail('')).toMatch(/enter your email/i);
    expect(validateEmail('not-an-email')).toMatch(/valid email/i);
    expect(validateEmail('missing@domain')).toMatch(/valid email/i);
  });

  it('requires passwords of at least eight characters and a matching confirmation', () => {
    expect(validatePassword('12345678')).toBeNull();
    expect(validatePassword('')).toMatch(/enter a password/i);
    expect(validatePassword('short')).toMatch(/at least 8/i);
    expect(validatePasswordConfirmation('12345678', '12345678')).toBeNull();
    expect(validatePasswordConfirmation('12345678', '')).toMatch(/confirm/i);
    expect(validatePasswordConfirmation('12345678', '87654321')).toMatch(/do not match/i);
  });

  it('validates usernames with optional and required modes', () => {
    expect(validateUsername('')).toBeNull();
    expect(validateUsername('', { required: true })).toMatch(/choose a username/i);
    expect(validateUsername('valid_User1')).toBeNull();
    expect(validateUsername('ab')).toMatch(/3–30/i);
    expect(validateUsername('a'.repeat(31))).toMatch(/3–30/i);
    expect(validateUsername('bad name')).toMatch(/letters, numbers, and underscores/i);
    expect(validateUsername('bad-name')).toMatch(/letters, numbers, and underscores/i);
  });

  it('caps bio length and normalizes blank text', () => {
    expect(validateBio('x'.repeat(MAX_BIO_LENGTH))).toBeNull();
    expect(validateBio('x'.repeat(MAX_BIO_LENGTH + 1))).toMatch(/280/);
    expect(normalizeOptionalText('  hello  ')).toBe('hello');
    expect(normalizeOptionalText('   ')).toBeNull();
  });

  it('accepts only https avatar URLs within the length limit', () => {
    expect(validateAvatarUrl('')).toBeNull();
    expect(validateAvatarUrl('https://images.example.com/avatar.webp')).toBeNull();
    expect(validateAvatarUrl('http://images.example.com/avatar.webp')).toMatch(/https/i);
    expect(validateAvatarUrl('javascript:alert(1)')).toMatch(/https/i);
    expect(validateAvatarUrl('https://images.example.com/a b.webp')).toMatch(/https/i);
    expect(
      validateAvatarUrl(`https://images.example.com/${'a'.repeat(MAX_AVATAR_URL_LENGTH)}`),
    ).toMatch(/2,048/);
  });
});
