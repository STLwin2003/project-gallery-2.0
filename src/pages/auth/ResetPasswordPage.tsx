import { ArrowRight, CheckCircle2, CircleAlert, KeyRound } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router';

import { buttonStyles } from '@/components/common/buttonStyles';
import { Field } from '@/components/common/Field';
import { FormAlert } from '@/components/common/FormAlert';
import { fieldDescriptionId } from '@/components/common/formStyles';
import { PasswordInput } from '@/components/common/PasswordInput';
import { RouteLoading } from '@/components/common/RouteLoading';
import { AuthCard, AuthPageShell } from '@/features/auth/components/AuthPageShell';
import { AuthUnavailablePanel } from '@/features/auth/components/AuthUnavailablePanel';
import { useUpdatePasswordMutation } from '@/features/auth/hooks';
import {
  MIN_PASSWORD_LENGTH,
  validatePassword,
  validatePasswordConfirmation,
} from '@/features/auth/validation';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useAuth } from '@/hooks/useAuth';
import { isSupabaseConfigured } from '@/lib/env';
import { isAuthActionError } from '@/services/auth.service';
import { hasAuthLinkError } from '@/utils/redirect';

interface ResetErrors {
  password?: string | null;
  confirmPassword?: string | null;
}

export function ResetPasswordPage() {
  useDocumentTitle('Set a new password');

  const auth = useAuth();
  const location = useLocation();
  const linkError = hasAuthLinkError(location.search, location.hash);
  const configured = isSupabaseConfigured && auth.status !== 'unconfigured';

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<ResetErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [updated, setUpdated] = useState(false);

  const updatePasswordMutation = useUpdatePasswordMutation();

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const nextErrors: ResetErrors = {
      password: validatePassword(password),
      confirmPassword: validatePasswordConfirmation(password, confirmPassword),
    };
    setErrors(nextErrors);
    setFormError(null);
    if (nextErrors.password || nextErrors.confirmPassword) return;

    updatePasswordMutation.mutate(password, {
      onSuccess: () => {
        setPassword('');
        setConfirmPassword('');
        setUpdated(true);
      },
      onError: (error) => {
        setFormError(
          isAuthActionError(error)
            ? error.message
            : 'We couldn’t update your password. Please try again.',
        );
      },
    });
  };

  if (!configured) {
    return (
      <AuthPageShell
        eyebrow="Account recovery"
        icon={KeyRound}
        title={
          <>
            Set a new{' '}
            <span className="font-display font-normal tracking-[-0.02em] italic">password.</span>
          </>
        }
      >
        <AuthUnavailablePanel />
      </AuthPageShell>
    );
  }

  if (!linkError && auth.status === 'loading') {
    return <RouteLoading label="Checking your recovery link…" />;
  }

  if (updated) {
    return (
      <AuthPageShell
        eyebrow="Password updated"
        icon={CheckCircle2}
        title={
          <>
            You’re all{' '}
            <span className="font-display font-normal tracking-[-0.02em] italic">set.</span>
          </>
        }
      >
        <AuthCard className="text-center">
          <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-emerald-100 text-emerald-700">
            <CheckCircle2 className="size-5" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-2xl font-bold tracking-[-0.03em] text-ink">Password updated</h2>
          <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-ink-soft">
            Your new password is active. You’re still signed in on this device.
          </p>
          <div className="mt-6 flex flex-col gap-3">
            <Link to="/profile" className={buttonStyles({ size: 'md' })}>
              Go to your profile
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Link to="/" className={buttonStyles({ variant: 'secondary', size: 'md' })}>
              Back to home
            </Link>
          </div>
        </AuthCard>
      </AuthPageShell>
    );
  }

  if (linkError || auth.status !== 'authenticated') {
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
      >
        <AuthCard className="text-center">
          <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-amber-soft text-ink">
            <CircleAlert className="size-5" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-2xl font-bold tracking-[-0.03em] text-ink">
            This reset link isn’t valid
          </h2>
          <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-ink-soft">
            Recovery links expire after a short time and can only be used once. Request a fresh link
            and open it in the same browser you used to ask for it.
          </p>
          <div className="mt-6 flex flex-col gap-3">
            <Link to="/forgot-password" className={buttonStyles({ size: 'md' })}>
              Request a new reset link
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Link to="/login" className={buttonStyles({ variant: 'secondary', size: 'md' })}>
              Back to log in
            </Link>
          </div>
        </AuthCard>
      </AuthPageShell>
    );
  }

  return (
    <AuthPageShell
      eyebrow="Account recovery"
      icon={KeyRound}
      title={
        <>
          Choose a new{' '}
          <span className="font-display font-normal tracking-[-0.02em] italic">password.</span>
        </>
      }
      description="Pick a password you haven’t used before. You’ll stay signed in after saving it."
    >
      <AuthCard>
        <form
          noValidate
          onSubmit={handleSubmit}
          className="space-y-5"
          aria-label="Set new password"
        >
          {formError && <FormAlert tone="error">{formError}</FormAlert>}

          <Field
            id="reset-password"
            label="New password"
            error={errors.password}
            hint={`Use at least ${MIN_PASSWORD_LENGTH} characters.`}
          >
            <PasswordInput
              id="reset-password"
              name="password"
              autoComplete="new-password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                if (errors.password) setErrors((current) => ({ ...current, password: null }));
              }}
              aria-invalid={Boolean(errors.password)}
              aria-describedby={fieldDescriptionId('reset-password', errors.password, true)}
            />
          </Field>

          <Field
            id="reset-confirm-password"
            label="Confirm new password"
            error={errors.confirmPassword}
          >
            <PasswordInput
              id="reset-confirm-password"
              name="confirmPassword"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => {
                setConfirmPassword(event.target.value);
                if (errors.confirmPassword) {
                  setErrors((current) => ({ ...current, confirmPassword: null }));
                }
              }}
              aria-invalid={Boolean(errors.confirmPassword)}
              aria-describedby={fieldDescriptionId(
                'reset-confirm-password',
                errors.confirmPassword,
              )}
            />
          </Field>

          <button
            type="submit"
            disabled={updatePasswordMutation.isPending}
            className={buttonStyles({ size: 'lg', className: 'w-full' })}
          >
            {updatePasswordMutation.isPending ? 'Saving password…' : 'Update password'}
            <ArrowRight className="size-4" aria-hidden="true" />
          </button>
        </form>
      </AuthCard>
    </AuthPageShell>
  );
}
