import { Settings2 } from 'lucide-react';
import { Link } from 'react-router';

import { AuthCard } from '@/features/auth/components/AuthPageShell';

/** Explains that accounts cannot work until Supabase is configured. */
export function AuthUnavailablePanel() {
  return (
    <AuthCard className="text-center">
      <span className="mx-auto grid size-11 place-items-center rounded-2xl bg-amber-soft text-ink">
        <Settings2 className="size-5" aria-hidden="true" />
      </span>
      <h2 className="mt-4 text-xl font-bold tracking-[-0.03em] text-ink">
        Accounts aren’t connected yet
      </h2>
      <p className="mx-auto mt-2.5 max-w-sm text-sm leading-6 text-ink-soft">
        Add valid Supabase credentials to{' '}
        <code className="font-mono text-[0.85em]">.env.local</code> and apply the database
        migrations to enable registration, sign-in, and profiles. Public pages stay browsable
        without an account.
      </p>
      <Link
        to="/about#setup"
        className="mt-4 inline-block text-sm font-semibold text-accent-strong underline underline-offset-4 transition hover:decoration-2"
      >
        View setup details
      </Link>
    </AuthCard>
  );
}
