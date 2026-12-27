import { CircleAlert, Settings2 } from 'lucide-react';
import { Link } from 'react-router';

import { Container } from '@/components/common/Container';
import { isSupabaseConfigured, supabaseKeyIssue } from '@/lib/env';
import { cn } from '@/utils/cn';

/**
 * Shows a visible setup warning when Supabase credentials are absent or an
 * unsafe key was supplied. The app remains browsable so setup instructions
 * are still reachable during local development.
 */
export function SetupBanner() {
  if (isSupabaseConfigured) return null;

  const isUnsafe = supabaseKeyIssue;
  const Icon = isUnsafe ? CircleAlert : Settings2;

  return (
    <aside
      aria-label="Supabase setup status"
      className={cn(
        'relative z-[60]',
        isUnsafe ? 'bg-red-700 text-white' : 'bg-amber-soft text-ink',
      )}
    >
      <Container className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 py-2.5 text-center text-xs font-semibold leading-5 sm:text-sm">
        <Icon className="size-4 shrink-0" aria-hidden="true" />
        <span>
          {isUnsafe
            ? 'Supabase configuration is unsafe: a secret credential was supplied as a public key.'
            : 'Supabase isn’t configured yet. Add your project URL and public key to .env.local.'}
        </span>
        <Link
          to="/about#setup"
          className={cn(
            'rounded-sm underline decoration-1 underline-offset-4 transition hover:decoration-2',
            isUnsafe ? 'text-white' : 'text-ink hover:text-accent-strong',
          )}
        >
          {isUnsafe ? 'Review and rotate the key' : 'View setup details'}
        </Link>
      </Container>
    </aside>
  );
}
