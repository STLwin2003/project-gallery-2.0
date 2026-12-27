import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { supabaseEnv } from '@/lib/env';
import type { Database } from '@/types/database';

export class SupabaseConfigurationError extends Error {
  constructor() {
    super(
      'Supabase is not configured. Add valid VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY values to .env.local.',
    );
    this.name = 'SupabaseConfigurationError';
  }
}

let browserClient: SupabaseClient<Database> | null = null;

/**
 * Lazily creates the single browser client. Only the public anon/publishable
 * key is ever used here; privileged work belongs in database functions or
 * trusted server-side code.
 */
export function getSupabaseClient(): SupabaseClient<Database> {
  if (!supabaseEnv) throw new SupabaseConfigurationError();

  if (!browserClient) {
    browserClient = createClient<Database>(supabaseEnv.url, supabaseEnv.anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'pkce',
      },
    });
  }

  return browserClient;
}

/** Returns a client only when configuration passed validation. */
export function getOptionalSupabaseClient(): SupabaseClient<Database> | null {
  return supabaseEnv ? getSupabaseClient() : null;
}
