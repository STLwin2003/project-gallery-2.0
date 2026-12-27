import { QueryClient } from '@tanstack/react-query';

/**
 * Shared defaults for server state. Feature-level hooks can override
 * staleTime or retry behavior when their data has different needs.
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        retry: 1,
        refetchOnWindowFocus: false,
      },
      mutations: {
        retry: 0,
      },
    },
  });
}
