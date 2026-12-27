import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { notificationQueryKeys, useNotificationRealtime } from '@/features/notifications/hooks';

const hoisted = vi.hoisted((): { client: unknown } => ({
  client: null,
}));

vi.mock('@/lib/supabase', () => ({
  getOptionalSupabaseClient: () => hoisted.client,
}));

function makeFakeRealtimeClient() {
  const handlers: Array<(...args: unknown[]) => void> = [];
  const channel = {
    on: vi.fn((_event: string, _config: unknown, callback: (...args: unknown[]) => void) => {
      handlers.push(callback);
      return channel;
    }),
    subscribe: vi.fn(() => channel),
  };
  const removeChannel = vi.fn().mockResolvedValue('ok');
  const client = {
    channel: vi.fn(() => channel),
    removeChannel,
  };
  return { client, channel, removeChannel, handlers };
}

function makeWrapper(queryClient: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

describe('notifications realtime hook', () => {
  beforeEach(() => {
    hoisted.client = null;
  });

  it('subscribes to the admin recipient filter and invalidates notification queries', async () => {
    const fake = makeFakeRealtimeClient();
    hoisted.client = fake.client;
    const queryClient = new QueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

    const { unmount } = renderHook(() => useNotificationRealtime('admin-1', true), {
      wrapper: makeWrapper(queryClient),
    });

    expect(fake.client.channel).toHaveBeenCalledWith('admin-notifications:admin-1');
    expect(fake.channel.on).toHaveBeenCalledWith(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'notifications',
        filter: 'recipient_id=eq.admin-1',
      },
      expect.any(Function),
    );
    expect(fake.channel.subscribe).toHaveBeenCalledTimes(1);

    fake.handlers[0]?.({ eventType: 'INSERT' });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: notificationQueryKeys.all });
    });

    unmount();
    expect(fake.removeChannel).toHaveBeenCalledWith(fake.channel);
  });

  it('does not subscribe for non-admin or disabled sessions', () => {
    const fake = makeFakeRealtimeClient();
    hoisted.client = fake.client;
    const queryClient = new QueryClient();

    const first = renderHook(() => useNotificationRealtime('user-1', false), {
      wrapper: makeWrapper(queryClient),
    });
    first.unmount();

    hoisted.client = null;
    const second = renderHook(() => useNotificationRealtime('admin-1', true), {
      wrapper: makeWrapper(queryClient),
    });
    second.unmount();

    expect(fake.client.channel).not.toHaveBeenCalled();
  });

  it('tolerates clients without a realtime channel implementation', () => {
    hoisted.client = {};
    const queryClient = new QueryClient();

    expect(() =>
      renderHook(() => useNotificationRealtime('admin-1', true), {
        wrapper: makeWrapper(queryClient),
      }),
    ).not.toThrow();
  });
});
