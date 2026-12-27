import { describe, expect, it, vi } from 'vitest';

import { probeSupabaseConnection, SupabaseConnectionError } from '@/lib/supabase-health';

const baseOptions = {
  url: 'https://demo-project.supabase.co',
  anonKey: 'sb_publishable_demo_key',
  timeoutMs: 1000,
};

describe('probeSupabaseConnection', () => {
  it('succeeds when the REST gateway accepts the public key', async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValue({ ok: true, status: 200 } as Response);

    await expect(probeSupabaseConnection({ ...baseOptions, fetchImpl })).resolves.toBeUndefined();

    expect(fetchImpl).toHaveBeenCalledWith(
      'https://demo-project.supabase.co/rest/v1/',
      expect.objectContaining({
        method: 'GET',
        headers: {
          apikey: 'sb_publishable_demo_key',
          Accept: 'application/json',
        },
      }),
    );
  });

  it('reports rejected credentials as unauthorized', async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValue({ ok: false, status: 401 } as Response);

    await expect(probeSupabaseConnection({ ...baseOptions, fetchImpl })).rejects.toMatchObject({
      name: 'SupabaseConnectionError',
      code: 'unauthorized',
    });
  });

  it('reports other non-success statuses as unexpected', async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValue({ ok: false, status: 503 } as Response);

    const error: unknown = await probeSupabaseConnection({ ...baseOptions, fetchImpl }).catch(
      (reason: unknown) => reason,
    );

    expect(error).toBeInstanceOf(SupabaseConnectionError);
    expect(error).toMatchObject({ code: 'unexpected' });
    expect((error as Error).message).toContain('503');
  });

  it('reports network failures as unreachable', async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockRejectedValue(new TypeError('Failed to fetch'));

    await expect(probeSupabaseConnection({ ...baseOptions, fetchImpl })).rejects.toMatchObject({
      name: 'SupabaseConnectionError',
      code: 'unreachable',
    });
  });

  it('aborts and reports a timeout when the request hangs', async () => {
    const fetchImpl = vi.fn<typeof fetch>(
      (_input, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            const abortError = new Error('The operation was aborted.');
            abortError.name = 'AbortError';
            reject(abortError);
          });
        }),
    );

    await expect(
      probeSupabaseConnection({ ...baseOptions, fetchImpl, timeoutMs: 1 }),
    ).rejects.toMatchObject({
      name: 'SupabaseConnectionError',
      code: 'timeout',
    });
  });
});
