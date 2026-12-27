import { CircleAlert, RefreshCw } from 'lucide-react';

import { buttonStyles } from '@/components/common/buttonStyles';
import { AuthUnavailablePanel } from '@/features/auth/components/AuthUnavailablePanel';
import { ProfileDataError } from '@/services/profile.service';

interface ProfileQueryErrorProps {
  error: unknown;
  onRetry: () => void;
  title?: string;
  description?: string;
}

/** Recoverable error panel for profile and liked-project queries. */
export function ProfileQueryError({
  error,
  onRetry,
  title = 'We couldn’t load this content',
  description = 'Something went wrong while loading your account data. Check your connection and try again.',
}: ProfileQueryErrorProps) {
  if (error instanceof ProfileDataError && error.code === 'not-configured') {
    return <AuthUnavailablePanel />;
  }

  return (
    <div
      role="alert"
      className="flex flex-col items-center rounded-[1.75rem] border border-red-200 bg-red-50/75 px-6 py-10 text-center text-ink"
    >
      <span className="grid size-11 place-items-center rounded-2xl bg-red-100 text-red-700">
        <CircleAlert className="size-5" aria-hidden="true" />
      </span>
      <h2 className="mt-4 text-xl font-bold tracking-[-0.03em] sm:text-2xl">{title}</h2>
      <p className="mt-2.5 max-w-md text-sm leading-6 text-ink-soft">{description}</p>
      <button
        type="button"
        onClick={onRetry}
        className={buttonStyles({ variant: 'secondary', size: 'sm', className: 'mt-5' })}
      >
        <RefreshCw className="size-3.5" aria-hidden="true" />
        Try again
      </button>
    </div>
  );
}
