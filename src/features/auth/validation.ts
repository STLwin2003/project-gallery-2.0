import { getSafeHttpsUrl } from '@/utils/url';

export const MIN_PASSWORD_LENGTH = 8;
export const MAX_BIO_LENGTH = 280;
export const MAX_AVATAR_URL_LENGTH = 2048;
export const USERNAME_PATTERN = /^[A-Za-z0-9_]+$/;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return 'Enter your email address.';
  if (trimmed.length > 254 || !EMAIL_PATTERN.test(trimmed)) {
    return 'Enter a valid email address.';
  }
  return null;
}

export function validatePassword(value: string): string | null {
  if (!value) return 'Enter a password.';
  if (value.length < MIN_PASSWORD_LENGTH) {
    return `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  return null;
}

export function validatePasswordConfirmation(
  password: string,
  confirmation: string,
): string | null {
  if (!confirmation) return 'Confirm your password.';
  if (password !== confirmation) return 'Passwords do not match.';
  return null;
}

export interface UsernameValidationOptions {
  required?: boolean;
}

export function validateUsername(
  value: string,
  options: UsernameValidationOptions = {},
): string | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return options.required ? 'Choose a username.' : null;
  }
  if (trimmed.length < 3 || trimmed.length > 30) {
    return 'Usernames must be 3–30 characters.';
  }
  if (!USERNAME_PATTERN.test(trimmed)) {
    return 'Use only letters, numbers, and underscores.';
  }
  return null;
}

export function validateBio(value: string): string | null {
  if (value.length > MAX_BIO_LENGTH) {
    return `Keep your bio to ${MAX_BIO_LENGTH} characters or fewer.`;
  }
  return null;
}

export function validateAvatarUrl(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > MAX_AVATAR_URL_LENGTH) {
    return 'Avatar URLs must be 2,048 characters or fewer.';
  }
  if (!getSafeHttpsUrl(trimmed) || /\s/.test(trimmed)) {
    return 'Enter a valid https:// image URL.';
  }
  return null;
}

export function normalizeOptionalText(value: string): string | null {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}
