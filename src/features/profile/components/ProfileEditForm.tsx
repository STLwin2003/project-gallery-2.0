import { ArrowRight } from 'lucide-react';
import { useState, type FormEvent } from 'react';

import { buttonStyles } from '@/components/common/buttonStyles';
import { Field } from '@/components/common/Field';
import { FormAlert } from '@/components/common/FormAlert';
import { fieldDescriptionId, inputStyles, textareaStyles } from '@/components/common/formStyles';
import { useUpdateProfile } from '@/features/profile/hooks';
import {
  MAX_AVATAR_URL_LENGTH,
  MAX_BIO_LENGTH,
  normalizeOptionalText,
  validateAvatarUrl,
  validateBio,
  validateUsername,
} from '@/features/auth/validation';
import { ProfileDataError } from '@/services/profile.service';
import type { UserProfile } from '@/types/profile';
import { getSafeHttpsUrl } from '@/utils/url';

interface ProfileEditFormProps {
  profile: UserProfile;
}

interface EditErrors {
  username?: string | null;
  avatarUrl?: string | null;
  bio?: string | null;
}

/** Lets the owner update only the profile fields permitted by database grants. */
export function ProfileEditForm({ profile }: ProfileEditFormProps) {
  const [username, setUsername] = useState(profile.username);
  const [avatarUrl, setAvatarUrl] = useState(profile.avatarUrl ?? '');
  const [bio, setBio] = useState(profile.bio ?? '');
  const [errors, setErrors] = useState<EditErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  const updateProfile = useUpdateProfile(profile.id);

  const clearSaved = () => {
    if (savedMessage) setSavedMessage(null);
    if (formError) setFormError(null);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const nextErrors: EditErrors = {
      username: validateUsername(username, { required: true }),
      avatarUrl: validateAvatarUrl(avatarUrl),
      bio: validateBio(bio),
    };
    setErrors(nextErrors);
    setFormError(null);
    setSavedMessage(null);

    if (nextErrors.username || nextErrors.avatarUrl || nextErrors.bio) return;

    const normalizedAvatar = normalizeOptionalText(avatarUrl);

    updateProfile.mutate(
      {
        username: username.trim(),
        avatarUrl: normalizedAvatar ? getSafeHttpsUrl(normalizedAvatar) : null,
        bio: normalizeOptionalText(bio),
      },
      {
        onSuccess: (saved) => {
          setUsername(saved.username);
          setAvatarUrl(saved.avatarUrl ?? '');
          setBio(saved.bio ?? '');
          setSavedMessage('Profile saved.');
        },
        onError: (error) => {
          setFormError(
            error instanceof ProfileDataError
              ? error.message
              : 'We couldn’t save your profile changes. Please try again.',
          );
          if (error instanceof ProfileDataError && error.code === 'username-taken') {
            setErrors((current) => ({
              ...current,
              username: 'That username is already taken. Try another one.',
            }));
          }
        },
      },
    );
  };

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-5" aria-label="Edit profile">
      <div>
        <h2
          id="profile-edit-heading"
          className="text-xl font-bold tracking-[-0.03em] text-ink sm:text-2xl"
        >
          Edit your profile
        </h2>
        <p className="mt-1.5 text-sm leading-6 text-ink-soft">
          Your username, bio, and avatar are shown alongside your activity.
        </p>
      </div>

      {formError && <FormAlert tone="error">{formError}</FormAlert>}
      {savedMessage && <FormAlert tone="success">{savedMessage}</FormAlert>}

      <Field
        id="profile-username"
        label="Username"
        error={errors.username}
        hint="3–30 letters, numbers, or underscores. Usernames are unique, ignoring case."
      >
        <input
          id="profile-username"
          name="username"
          type="text"
          autoComplete="username"
          value={username}
          onChange={(event) => {
            setUsername(event.target.value);
            clearSaved();
            if (errors.username) setErrors((current) => ({ ...current, username: null }));
          }}
          aria-invalid={Boolean(errors.username)}
          aria-describedby={fieldDescriptionId('profile-username', errors.username, true)}
          className={inputStyles}
        />
      </Field>

      <Field
        id="profile-avatar-url"
        label="Avatar URL"
        optional
        error={errors.avatarUrl}
        hint="Use a direct https:// image link. Leave blank to use your initials."
      >
        <input
          id="profile-avatar-url"
          name="avatarUrl"
          type="url"
          inputMode="url"
          autoComplete="photo"
          value={avatarUrl}
          maxLength={MAX_AVATAR_URL_LENGTH}
          onChange={(event) => {
            setAvatarUrl(event.target.value);
            clearSaved();
            if (errors.avatarUrl) setErrors((current) => ({ ...current, avatarUrl: null }));
          }}
          aria-invalid={Boolean(errors.avatarUrl)}
          aria-describedby={fieldDescriptionId('profile-avatar-url', errors.avatarUrl, true)}
          placeholder="https://images.example.com/avatar.webp"
          className={inputStyles}
        />
      </Field>

      <Field
        id="profile-bio"
        label="Bio"
        optional
        error={errors.bio}
        hint={`${bio.length}/${MAX_BIO_LENGTH} characters. A short note about what you build.`}
      >
        <textarea
          id="profile-bio"
          name="bio"
          rows={4}
          value={bio}
          onChange={(event) => {
            setBio(event.target.value);
            clearSaved();
            if (errors.bio) setErrors((current) => ({ ...current, bio: null }));
          }}
          aria-invalid={Boolean(errors.bio)}
          aria-describedby={fieldDescriptionId('profile-bio', errors.bio, true)}
          placeholder="Front-end engineer focused on calm, useful tools."
          className={textareaStyles}
        />
      </Field>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={updateProfile.isPending}
          className={buttonStyles({ size: 'md' })}
        >
          {updateProfile.isPending ? 'Saving…' : 'Save changes'}
          <ArrowRight className="size-4" aria-hidden="true" />
        </button>
      </div>
    </form>
  );
}
