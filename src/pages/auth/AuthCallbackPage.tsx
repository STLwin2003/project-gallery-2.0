import { ArrowRight, CheckCircle2, CircleAlert, MailCheck } from 'lucide-react';
import { Link, useLocation } from 'react-router';

import { buttonStyles } from '@/components/common/buttonStyles';
import { RouteLoading } from '@/components/common/RouteLoading';
import { AuthCard, AuthPageShell } from '@/features/auth/components/AuthPageShell';
import { AuthUnavailablePanel } from '@/features/auth/components/AuthUnavailablePanel';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useAuth } from '@/hooks/useAuth';
import { isSupabaseConfigured } from '@/lib/env';
import { appendNextParam, hasAuthLinkError, resolveAuthReturnPath } from '@/utils/redirect';

/** Handles email confirmation and email-change redirect links. */
export function AuthCallbackPage() {
  useDocumentTitle('Confirm email');

  const auth = useAuth();
  const location = useLocation();
  const returnTo = resolveAuthReturnPath(location);
  const linkError = hasAuthLinkError(location.search, location.hash);
  const configured = isSupabaseConfigured && auth.status !== 'unconfigured';

  if (!configured) {
    return (
      <AuthPageShell eyebrow="Email confirmation" icon={MailCheck} title="Confirming your email.">
        <AuthUnavailablePanel />
      </AuthPageShell>
    );
  }

  if (auth.status === 'loading') {
    return <RouteLoading label="Confirming your email…" />;
  }

  if (linkError || auth.status !== 'authenticated') {
    const loginHref = appendNextParam('/login', returnTo);
    const registerHref = appendNextParam('/register', returnTo);

    return (
      <AuthPageShell
        eyebrow="Email confirmation"
        icon={MailCheck}
        title={
          <>
            That link didn’t{' '}
            <span className="font-display font-normal tracking-[-0.02em] italic">work.</span>
          </>
        }
      >
        <AuthCard className="text-center">
          <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-amber-soft text-ink">
            <CircleAlert className="size-5" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-2xl font-bold tracking-[-0.03em] text-ink">
            We couldn’t confirm that link
          </h2>
          <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-ink-soft">
            The link may have expired, already been used, or been opened in a different browser.
            Sign in or create an account to request a fresh confirmation email.
          </p>
          <div className="mt-6 flex flex-col gap-3">
            <Link to={loginHref} className={buttonStyles({ size: 'md' })}>
              Go to log in
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Link to={registerHref} className={buttonStyles({ variant: 'secondary', size: 'md' })}>
              Create an account
            </Link>
          </div>
        </AuthCard>
      </AuthPageShell>
    );
  }

  return (
    <AuthPageShell
      eyebrow="Email confirmed"
      icon={MailCheck}
      title={
        <>
          You’re signed{' '}
          <span className="font-display font-normal tracking-[-0.02em] italic">in.</span>
        </>
      }
    >
      <AuthCard className="text-center">
        <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-emerald-100 text-emerald-700">
          <CheckCircle2 className="size-5" aria-hidden="true" />
        </span>
        <h2 className="mt-4 text-2xl font-bold tracking-[-0.03em] text-ink">
          Email address confirmed
        </h2>
        <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-ink-soft">
          {auth.user?.email ? (
            <>
              <strong className="font-semibold text-ink">{auth.user.email}</strong> is verified and
              your account is ready to use.
            </>
          ) : (
            'Your email address is verified and your account is ready to use.'
          )}
        </p>
        <div className="mt-6 flex flex-col gap-3">
          <Link to={returnTo} className={buttonStyles({ size: 'md' })}>
            Continue
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
          <Link to="/profile" className={buttonStyles({ variant: 'secondary', size: 'md' })}>
            View your profile
          </Link>
        </div>
      </AuthCard>
    </AuthPageShell>
  );
}
