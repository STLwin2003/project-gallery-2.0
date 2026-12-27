import { useQuery } from '@tanstack/react-query';

import { supabaseEnv } from '@/lib/env';
import { probeSupabaseConnection } from '@/lib/supabase-health';

export const supabaseConnectionQueryKey = ['supabase', 'connection'] as const;

/** Live connectivity and credential check for the configured Supabase project. */
export function useSupabaseConnection() {
  return useQuery({
    queryKey: supabaseConnectionQueryKey,
    queryFn: () => {
      if (!supabaseEnv) {
        throw new Error('Supabase is not configured.');
      }
      return probeSupabaseConnection({
        url: supabaseEnv.url,
        anonKey: supabaseEnv.anonKey,
      });
    },
    enabled: supabaseEnv !== null,
    retry: false,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
}
