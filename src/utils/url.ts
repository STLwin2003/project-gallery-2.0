/**
 * Returns a normalized http(s) URL or null. Use before rendering any
 * user- or database-provided value into an href or src attribute.
 */
export function getSafeHttpUrl(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;

  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return url.toString();
  } catch {
    return null;
  }
}

/** Returns a normalized https URL or null. Portfolio image URLs require https. */
export function getSafeHttpsUrl(value: string | null | undefined): string | null {
  const safe = getSafeHttpUrl(value);
  return safe?.startsWith('https://') ? safe : null;
}
