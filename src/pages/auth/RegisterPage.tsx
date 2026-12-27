import { ArrowRight, MailCheck, UserPlus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router';

import { buttonStyles } from '@/components/common/buttonStyles';
import { Field } from '@/components/common/Field';
import { FormAlert } from '@/components/common/FormAlert';
import { fieldDescriptionId, inputStyles } from '@/components/common/formStyles';
import { PasswordInput } from '@/components/common/PasswordInput';
import { AuthCard, AuthPageShell } from '@/features/auth/components/AuthPageShell';
import { AuthUnavailablePanel } from '@/features/auth/components/AuthUnavailablePanel';
import { useResendConfirmationMutation, useSignUpMutation } from '@/features/auth/hooks';
import {
  MIN_PASSWORD_LENGTH,
  validateEmail,
  validatePassword,
  validatePasswordConfirmation,
  validateUsername,
} from '@/features/auth/validation';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useAuth } from '@/hooks/useAuth';
import { isSupabaseConfigured } from '@/lib/env';
import { isAuthActionError } from '@/services/auth.service';
import { appendNextParam, resolveAuthReturnPath } from '@/utils/redirect';

interface RegisterErrors {
  username?: string | null;
  email?: string | null;
  password?: string | null;
  confirmPassword?: string | null;
}

export function RegisterPage() {
  useDocumentTitle('Create account');

  const auth = useAuth();
  const location = useLocation();
  const returnTo = resolveAuthReturnPath(location);
  const configured = isSupabaseConfigured && auth.status !== 'unconfigured';

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<RegisterErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [resendMessage, setResendMessage] = useState<string | null>(null);

  const signUpMutation = useSignUpMutation();
  const resendMutation = useResendConfirmationMutation();

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const nextErrors: RegisterErrors = {
      username: validateUsername(username),
      email: validateEmail(email),
      password: validatePassword(password),
      confirmPassword: validatePasswordConfirmation(password, confirmPassword),
    };
    setErrors(nextErrors);
    setStatusMessage(null);
    if (
      nextErrors.username ||
      nextErrors.email ||
      nextErrors.password ||
      nextErrors.confirmPassword
    ) {
      return;
    }

    setFormError(null);

    signUpMutation.mutate(
      {
        email: email.trim(),
        password,
        username: username.trim() ? username.trim() : undefined,
      },
      {
        onSuccess: (result) => {
          if (result.requiresEmailConfirmation) {
            setPendingEmail(email.trim());
          } else {
            setStatusMessage('Account created. You’re being signed in…');
          }
        },
        onError: (error) => {
          setFormError(
            isAuthActionError(error)
              ? error.message
              : 'We couldn’t create your account. Please try again.',
          );
        },
      },
    );
  };

  const handleResend = () => {
    if (!pendingEmail) return;
    setResendMessage(null);
    resendMutation.mutate(pendingEmail, {
      onSuccess: () => {
        setResendMessage('Confirmation email sent. Check your inbox for the link.');
      },
      onError: (error) => {
        setFormError(
          isAuthActionError(error)
            ? error.message
            : 'We couldn’t send a new confirmation email. Please try again.',
        );
      },
    });
  };

  const loginHref = appendNextParam('/login', returnTo);

  return (
    <AuthPageShell
      eyebrow="Join ProjectHub"
      icon={UserPlus}
      title={
        <>
          Create your{' '}
          <span className="font-display font-normal tracking-[-0.02em] italic">account.</span>
        </>
      }
      description="Registration is free. You’ll get a profile and, in the next phase, the ability to like projects."
    >
      {!configured ? (
        <AuthUnavailablePanel />
      ) : pendingEmail ? (
        <AuthCard className="text-center">
          <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-accent-soft text-accent-strong">
            <MailCheck className="size-5" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-2xl font-bold tracking-[-0.03em] text-ink">Check your inbox</h2>
          <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-ink-soft">
            We sent a confirmation link to{' '}
            <strong className="font-semibold text-ink">{pendingEmail}</strong>. Follow it to verify
            your email address and finish signing in.
          </p>
          <p className="mx-auto mt-2 max-w-sm text-xs leading-5 text-ink-muted">
            If you already have an account for this email, try signing in or resetting your password
            instead.
          </p>

          <div className="mt-5 space-y-3 text-left">
            {formError && <FormAlert tone="error">{formError}</FormAlert>}
            {resendMessage && <FormAlert tone="success">{resendMessage}</FormAlert>}
          </div>

          <div className="mt-6 flex flex-col gap-3">
            <button
              type="button"
              onClick={handleResend}
              disabled={resendMutation.isPending}
              className={buttonStyles({ variant: 'secondary', size: 'md' })}
            >
              <MailCheck className="size-4" aria-hidden="true" />
              {resendMutation.isPending ? 'Sending…' : 'Resend confirmation email'}
            </button>
            <Link to={loginHref} className={buttonStyles({ size: 'md' })}>
              Back to log in
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={() => {
                setPendingEmail(null);
                setFormError(null);
                setResendMessage(null);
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
            aria-label="Create account"
          >
            {formError && <FormAlert tone="error">{formError}</FormAlert>}
            {statusMessage && <FormAlert tone="success">{statusMessage}</FormAlert>}

            <Field
              id="register-username"
              label="Username"
              optional
              error={errors.username}
              hint="3–30 letters, numbers, or underscores. We’ll derive one from your email if left blank."
            >
              <input
                id="register-username"
                name="username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(event) => {
                  setUsername(event.target.value);
                  if (errors.username) {
                    setErrors((current) => ({ ...current, username: null }));
                  }
                }}
                aria-invalid={Boolean(errors.username)}
                aria-describedby={fieldDescriptionId('register-username', errors.username, true)}
                placeholder="your_handle"
                className={inputStyles}
              />
            </Field>

            <Field id="register-email" label="Email" error={errors.email}>
              <input
                id="register-email"
                name="email"
                type="email"
                autoComplete="email"
                inputMode="email"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  if (errors.email) setErrors((current) => ({ ...current, email: null }));
                }}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={fieldDescriptionId('register-email', errors.email)}
                placeholder="you@example.com"
                className={inputStyles}
              />
            </Field>

            <Field
              id="register-password"
              label="Password"
              error={errors.password}
              hint={`Use at least ${MIN_PASSWORD_LENGTH} characters.`}
            >
              <PasswordInput
                id="register-password"
                name="password"
                autoComplete="new-password"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  if (errors.password) {
                    setErrors((current) => ({ ...current, password: null }));
                  }
                }}
                aria-invalid={Boolean(errors.password)}
                aria-describedby={fieldDescriptionId('register-password', errors.password, true)}
              />
            </Field>

            <Field
              id="register-confirm-password"
              label="Confirm password"
              error={errors.confirmPassword}
            >
              <PasswordInput
                id="register-confirm-password"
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
                  'register-confirm-password',
                  errors.confirmPassword,
                )}
              />
            </Field>

            <button
              type="submit"
              disabled={signUpMutation.isPending}
              className={buttonStyles({ size: 'lg', className: 'w-full' })}
            >
              {signUpMutation.isPending ? 'Creating account…' : 'Create account'}
              <ArrowRight className="size-4" aria-hidden="true" />
            </button>

            <p className="text-center text-xs leading-5 text-ink-muted">
              By creating an account you agree to use ProjectHub respectfully. We only store your
              email with Supabase Auth and the profile details you choose to share.
            </p>
          </form>

          <p className="mt-6 border-t border-ink/10 pt-5 text-center text-sm text-ink-soft">
            Already have an account?{' '}
            <Link
              to={loginHref}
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
