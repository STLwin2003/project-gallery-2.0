import { ArrowRight, LogIn, MailCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router';

import { buttonStyles } from '@/components/common/buttonStyles';
import { Field } from '@/components/common/Field';
import { FormAlert } from '@/components/common/FormAlert';
import { fieldDescriptionId, inputStyles } from '@/components/common/formStyles';
import { PasswordInput } from '@/components/common/PasswordInput';
import { AuthCard, AuthPageShell } from '@/features/auth/components/AuthPageShell';
import { AuthUnavailablePanel } from '@/features/auth/components/AuthUnavailablePanel';
import { useResendConfirmationMutation, useSignInMutation } from '@/features/auth/hooks';
import { validateEmail } from '@/features/auth/validation';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useAuth } from '@/hooks/useAuth';
import { isSupabaseConfigured } from '@/lib/env';
import { isAuthActionError, type AuthActionErrorCode } from '@/services/auth.service';
import { appendNextParam, resolveAuthReturnPath } from '@/utils/redirect';

interface LoginErrors {
  email?: string | null;
  password?: string | null;
}

export function LoginPage() {
  useDocumentTitle('Log in');

  const auth = useAuth();
  const location = useLocation();
  const returnTo = resolveAuthReturnPath(location);
  const configured = isSupabaseConfigured && auth.status !== 'unconfigured';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<LoginErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [formErrorCode, setFormErrorCode] = useState<AuthActionErrorCode | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const signInMutation = useSignInMutation();
  const resendMutation = useResendConfirmationMutation();

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const nextErrors: LoginErrors = {
      email: validateEmail(email),
      password: password ? null : 'Enter your password.',
    };
    setErrors(nextErrors);
    setInfoMessage(null);
    if (nextErrors.email || nextErrors.password) return;

    setFormError(null);
    setFormErrorCode(null);

    signInMutation.mutate(
      { email: email.trim(), password },
      {
        onError: (error) => {
          if (isAuthActionError(error)) {
            setFormError(error.message);
            setFormErrorCode(error.code);
          } else {
            setFormError('We couldn’t sign you in. Please try again.');
            setFormErrorCode('unknown');
          }
        },
      },
    );
  };

  const handleResend = () => {
    const emailError = validateEmail(email);
    if (emailError) {
      setErrors((current) => ({ ...current, email: emailError }));
      return;
    }

    setInfoMessage(null);
    resendMutation.mutate(email.trim(), {
      onSuccess: () => {
        setFormError(null);
        setFormErrorCode(null);
        setInfoMessage('Confirmation email sent. Check your inbox for the link.');
      },
      onError: (error) => {
        setFormError(
          isAuthActionError(error)
            ? error.message
            : 'We couldn’t send a new confirmation email. Please try again.',
        );
        setFormErrorCode(null);
      },
    });
  };

  const registerHref = appendNextParam('/register', returnTo);

  return (
    <AuthPageShell
      eyebrow="Welcome back"
      icon={LogIn}
      title={
        <>
          Log in to{' '}
          <span className="font-display font-normal tracking-[-0.02em] italic">ProjectHub.</span>
        </>
      }
      description="Sign in to manage your profile and keep track of the projects you like."
    >
      {!configured ? (
        <AuthUnavailablePanel />
      ) : (
        <AuthCard>
          <form noValidate onSubmit={handleSubmit} className="space-y-5" aria-label="Log in">
            {formError && <FormAlert tone="error">{formError}</FormAlert>}
            {infoMessage && <FormAlert tone="success">{infoMessage}</FormAlert>}

            <Field id="login-email" label="Email" error={errors.email}>
              <input
                id="login-email"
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
                aria-describedby={fieldDescriptionId('login-email', errors.email)}
                placeholder="you@example.com"
                className={inputStyles}
              />
            </Field>

            <Field id="login-password" label="Password" error={errors.password}>
              <PasswordInput
                id="login-password"
                name="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  if (errors.password) setErrors((current) => ({ ...current, password: null }));
                }}
                aria-invalid={Boolean(errors.password)}
                aria-describedby={fieldDescriptionId('login-password', errors.password)}
              />
            </Field>

            <div className="-mt-1 flex items-center justify-between gap-4">
              <Link
                to="/forgot-password"
                className="text-xs font-semibold text-accent-strong underline underline-offset-4 transition hover:decoration-2"
              >
                Forgot password?
              </Link>
              {formErrorCode === 'email-not-confirmed' && (
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={resendMutation.isPending}
                  className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-ink underline underline-offset-4 transition hover:text-accent-strong disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <MailCheck className="size-3.5" aria-hidden="true" />
                  {resendMutation.isPending ? 'Sending…' : 'Resend confirmation email'}
                </button>
              )}
            </div>

            <button
              type="submit"
              disabled={signInMutation.isPending}
              className={buttonStyles({ size: 'lg', className: 'w-full' })}
            >
              {signInMutation.isPending ? 'Signing in…' : 'Log in'}
              <ArrowRight className="size-4" aria-hidden="true" />
            </button>
          </form>

          <p className="mt-6 border-t border-ink/10 pt-5 text-center text-sm text-ink-soft">
            New to ProjectHub?{' '}
            <Link
              to={registerHref}
              className="font-semibold text-accent-strong underline underline-offset-4 transition hover:decoration-2"
            >
              Create an account
            </Link>
          </p>
        </AuthCard>
      )}
    </AuthPageShell>
  );
}
