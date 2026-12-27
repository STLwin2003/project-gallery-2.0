import { ArrowRight, KeyRound, MailCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';

import { buttonStyles } from '@/components/common/buttonStyles';
import { Field } from '@/components/common/Field';
import { FormAlert } from '@/components/common/FormAlert';
import { fieldDescriptionId, inputStyles } from '@/components/common/formStyles';
import { AuthCard, AuthPageShell } from '@/features/auth/components/AuthPageShell';
import { AuthUnavailablePanel } from '@/features/auth/components/AuthUnavailablePanel';
import { useRequestPasswordResetMutation } from '@/features/auth/hooks';
import { validateEmail } from '@/features/auth/validation';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useAuth } from '@/hooks/useAuth';
import { isSupabaseConfigured } from '@/lib/env';
import { isAuthActionError } from '@/services/auth.service';

export function ForgotPasswordPage() {
  useDocumentTitle('Reset password');

  const auth = useAuth();
  const configured = isSupabaseConfigured && auth.status !== 'unconfigured';

  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const resetMutation = useRequestPasswordResetMutation();

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const error = validateEmail(email);
    setEmailError(error);
    setFormError(null);
    if (error) return;

    resetMutation.mutate(email.trim(), {
      onSuccess: () => {
        setSentTo(email.trim());
      },
      onError: (caught) => {
        setFormError(
          isAuthActionError(caught)
            ? caught.message
            : 'We couldn’t send the reset email. Please try again.',
        );
      },
    });
  };

  return (
    <AuthPageShell
      eyebrow="Account recovery"
      icon={KeyRound}
      title={
        <>
          Reset your{' '}
          <span className="font-display font-normal tracking-[-0.02em] italic">password.</span>
        </>
      }
      description="Enter the email address linked to your account and we’ll send you a link to choose a new password."
    >
      {!configured ? (
        <AuthUnavailablePanel />
      ) : sentTo ? (
        <AuthCard className="text-center">
          <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-accent-soft text-accent-strong">
            <MailCheck className="size-5" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-2xl font-bold tracking-[-0.03em] text-ink">Check your inbox</h2>
          <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-ink-soft">
            If an account exists for <strong className="font-semibold text-ink">{sentTo}</strong>,
            we’ve sent a link to reset your password. The link expires after a short time.
          </p>
          <p className="mx-auto mt-2 max-w-sm text-xs leading-5 text-ink-muted">
            Didn’t receive it? Check your spam folder, or try again in a few minutes.
          </p>
          <div className="mt-6 flex flex-col gap-3">
            <Link to="/login" className={buttonStyles({ size: 'md' })}>
              Back to log in
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={() => {
                setSentTo(null);
                setFormError(null);
              }}
              className="cursor-pointer text-xs font-semibold text-ink-muted underline underline-offset-4 transition hover:text-ink"
            >
              Use a different email
            </button>
          </div>
        </AuthCard>
      ) : (
        <AuthCard>
          <form
            noValidate
            onSubmit={handleSubmit}
            className="space-y-5"
            aria-label="Reset password"
          >
            {formError && <FormAlert tone="error">{formError}</FormAlert>}

            <Field id="forgot-email" label="Email" error={emailError}>
              <input
                id="forgot-email"
                name="email"
                type="email"
                autoComplete="email"
                inputMode="email"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  if (emailError) setEmailError(null);
                }}
                aria-invalid={Boolean(emailError)}
                aria-describedby={fieldDescriptionId('forgot-email', emailError)}
                placeholder="you@example.com"
                className={inputStyles}
              />
            </Field>

            <button
              type="submit"
              disabled={resetMutation.isPending}
              className={buttonStyles({ size: 'lg', className: 'w-full' })}
            >
              {resetMutation.isPending ? 'Sending link…' : 'Send reset link'}
              <ArrowRight className="size-4" aria-hidden="true" />
            </button>
          </form>

          <p className="mt-6 border-t border-ink/10 pt-5 text-center text-sm text-ink-soft">
            Remembered your password?{' '}
            <Link
              to="/login"
              className="font-semibold text-accent-strong underline underline-offset-4 transition hover:decoration-2"
            >
              Log in
            </Link>
          </p>
        </AuthCard>
      )}
    </AuthPageShell>
  );
}
