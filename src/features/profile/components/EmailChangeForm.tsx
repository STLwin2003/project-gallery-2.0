import { ArrowRight } from 'lucide-react';
import { useState, type FormEvent } from 'react';

import { buttonStyles } from '@/components/common/buttonStyles';
import { Field } from '@/components/common/Field';
import { FormAlert } from '@/components/common/FormAlert';
import { fieldDescriptionId, inputStyles } from '@/components/common/formStyles';
import { useUpdateEmailMutation } from '@/features/auth/hooks';
import { validateEmail } from '@/features/auth/validation';
import { isAuthActionError } from '@/services/auth.service';

interface EmailChangeFormProps {
  currentEmail: string | null;
}

/**
 * Starts a Supabase email change. The address only updates after the user
 * follows the confirmation link(s) sent by Supabase Auth.
 */
export function EmailChangeForm({ currentEmail }: EmailChangeFormProps) {
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const updateEmail = useUpdateEmailMutation();

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const validationError = validateEmail(email);
    const trimmed = email.trim();
    const sameEmailError =
      !validationError && currentEmail && trimmed.toLowerCase() === currentEmail.toLowerCase()
        ? 'That’s already the email address on your account.'
        : null;
    const nextError = validationError ?? sameEmailError;
    setEmailError(nextError);
    setFormError(null);
    setSentTo(null);

    if (nextError) return;

    updateEmail.mutate(trimmed, {
      onSuccess: () => {
        setSentTo(trimmed);
        setEmail('');
      },
      onError: (error) => {
        setFormError(
          isAuthActionError(error)
            ? error.message
            : 'We couldn’t start the email change. Please try again.',
        );
      },
    });
  };

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-4" aria-label="Change email">
      <div>
        <h2 className="text-lg font-bold tracking-[-0.03em] text-ink">Change email</h2>
        <p className="mt-1 text-sm leading-6 text-ink-soft">
          For security, Supabase sends a confirmation link to your new address (and possibly your
          current one). Your sign-in email changes only after confirmation.
        </p>
      </div>

      {formError && <FormAlert tone="error">{formError}</FormAlert>}
      {sentTo && (
        <FormAlert tone="success">
          We sent a confirmation link to <strong className="font-semibold">{sentTo}</strong>. Follow
          it to finish changing your email.
        </FormAlert>
      )}

      <Field id="account-new-email" label="New email" error={emailError}>
        <input
          id="account-new-email"
          name="newEmail"
          type="email"
          autoComplete="email"
          inputMode="email"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            if (emailError) setEmailError(null);
            if (sentTo) setSentTo(null);
          }}
          aria-invalid={Boolean(emailError)}
          aria-describedby={fieldDescriptionId('account-new-email', emailError)}
          placeholder="new-address@example.com"
          className={inputStyles}
        />
      </Field>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={updateEmail.isPending}
          className={buttonStyles({ variant: 'secondary', size: 'md' })}
        >
          {updateEmail.isPending ? 'Sending link…' : 'Send confirmation link'}
          <ArrowRight className="size-4" aria-hidden="true" />
        </button>
      </div>
    </form>
  );
}
