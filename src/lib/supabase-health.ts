export type SupabaseConnectionErrorCode = 'unauthorized' | 'timeout' | 'unreachable' | 'unexpected';

export class SupabaseConnectionError extends Error {
  readonly code: SupabaseConnectionErrorCode;

  constructor(code: SupabaseConnectionErrorCode, message: string) {
    super(message);
    this.name = 'SupabaseConnectionError';
    this.code = code;
  }
}

interface ProbeOptions {
  url: string;
  anonKey: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

/**
 * Checks that the configured project URL and public key are accepted by the
 * Supabase REST gateway. Used by the setup status card, not for authorization.
 */
export async function probeSupabaseConnection({
  url,
  anonKey,
  fetchImpl = globalThis.fetch,
  timeoutMs = 8000,
}: ProbeOptions): Promise<void> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(`${url}/rest/v1/`, {
      method: 'GET',
      headers: {
        apikey: anonKey,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });

    if (response.ok) return;

    if (response.status === 401 || response.status === 403) {
      throw new SupabaseConnectionError(
        'unauthorized',
        'Supabase rejected the public key. Check VITE_SUPABASE_ANON_KEY in .env.local.',
      );
    }

    throw new SupabaseConnectionError(
      'unexpected',
      `Supabase responded with status ${response.status}. Try again in a moment.`,
    );
  } catch (error) {
    if (error instanceof SupabaseConnectionError) throw error;

    if (error instanceof Error && error.name === 'AbortError') {
      throw new SupabaseConnectionError(
        'timeout',
        'The connection check timed out. Check your network and Supabase project status.',
      );
    }

    throw new SupabaseConnectionError(
      'unreachable',
      'Could not reach the Supabase project. Check VITE_SUPABASE_URL, your network, and the project status.',
    );
  } finally {
    clearTimeout(timeoutId);
  }
}
