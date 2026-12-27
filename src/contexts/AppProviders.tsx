import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';

import { AuthProvider } from '@/contexts/AuthProvider';
import { createQueryClient } from '@/lib/query-client';
import type { Database } from '@/types/database';

interface AppProvidersProps {
  children: ReactNode;
  queryClient?: QueryClient;
  authClient?: SupabaseClient<Database> | null;
}

export function AppProviders({ children, queryClient, authClient }: AppProvidersProps) {
  const [client] = useState(() => queryClient ?? createQueryClient());

  return (
    <QueryClientProvider client={client}>
      <AuthProvider client={authClient}>{children}</AuthProvider>
    </QueryClientProvider>
  );
}
