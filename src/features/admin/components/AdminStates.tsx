import { CircleAlert, RefreshCw, Settings2, X } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';

import { buttonStyles } from '@/components/common/buttonStyles';
import { FormAlert } from '@/components/common/FormAlert';
import { AdminDataError } from '@/services/admin-error';
import { cn } from '@/utils/cn';

interface AdminPageHeaderProps {
  eyebrow: string;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}

export function AdminPageHeader({ eyebrow, title, description, actions }: AdminPageHeaderProps) {
  return (
    <header className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
      <div className="max-w-2xl">
        <p className="flex items-center gap-3 text-[0.68rem] font-extrabold tracking-[0.2em] text-accent uppercase">
          <span className="h-px w-7 bg-accent" aria-hidden="true" />
          {eyebrow}
        </p>
        <h1 className="mt-4 text-balance text-3xl font-semibold tracking-[-0.045em] text-ink sm:text-4xl">
          {title}
        </h1>
        {description && (
          <p className="mt-3 text-pretty text-sm leading-7 text-ink-soft sm:text-[0.95rem]">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

interface AdminErrorStateProps {
  error: unknown;
  onRetry: () => void;
  title: string;
  className?: string;
}

export function AdminErrorState({ error, onRetry, title, className }: AdminErrorStateProps) {
  if (error instanceof AdminDataError && error.code === 'not-configured') {
    return (
      <div
        role="status"
        className={cn(
          'flex flex-col items-center rounded-[1.75rem] border border-amber/60 bg-amber-soft/55 px-6 py-10 text-center',
          className,
        )}
      >
        <span className="grid size-11 place-items-center rounded-2xl bg-amber-soft text-ink">
          <Settings2 className="size-5" aria-hidden="true" />
        </span>
        <h2 className="mt-4 text-xl font-bold tracking-[-0.03em] text-ink">
          Administrator tools aren’t connected
        </h2>
        <p className="mt-2 max-w-md text-sm leading-6 text-ink-soft">
          Add valid Supabase credentials to <code className="font-mono">.env.local</code> and
          restart the dev server to manage projects, categories, and notifications.
        </p>
      </div>
    );
  }

  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center rounded-[1.75rem] border border-red-200 bg-red-50/75 px-6 py-10 text-center',
        className,
      )}
    >
      <span className="grid size-11 place-items-center rounded-2xl bg-red-100 text-red-700">
        <CircleAlert className="size-5" aria-hidden="true" />
      </span>
      <h2 className="mt-4 text-xl font-bold tracking-[-0.03em] text-ink">{title}</h2>
      <p className="mt-2 max-w-md text-sm leading-6 text-ink-soft">
        Something went wrong while loading administrator data. Check your connection and try again.
      </p>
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

export function AdminLoadingPanel({ label = 'Loading…' }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col gap-3 rounded-[1.75rem] border border-ink/10 bg-surface p-6"
    >
      <span className="sr-only">{label}</span>
      <div className="h-4 w-1/3 animate-pulse rounded-full bg-ink/10 motion-reduce:animate-none" />
      <div className="h-4 w-full animate-pulse rounded-full bg-ink/5 motion-reduce:animate-none" />
      <div className="h-4 w-4/5 animate-pulse rounded-full bg-ink/5 motion-reduce:animate-none" />
    </div>
  );
}

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  isPending?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
  children?: ReactNode;
  confirmDisabled?: boolean;
}

/** Accessible confirmation dialog for destructive administrator actions. */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  isPending = false,
  error,
  onConfirm,
  onCancel,
  children,
  confirmDisabled = false,
}: ConfirmDialogProps) {
  const titleId = useId();
  const descriptionId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const onCancelRef = useRef(onCancel);
  const isPendingRef = useRef(isPending);

  useEffect(() => {
    onCancelRef.current = onCancel;
    isPendingRef.current = isPending;
  }, [isPending, onCancel]);

  useEffect(() => {
    if (!open) return;
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    cancelRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isPendingRef.current) onCancelRef.current();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      if (previouslyFocused?.isConnected) previouslyFocused.focus();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close dialog"
        onClick={() => {
          if (!isPending) onCancel();
        }}
        className="absolute inset-0 cursor-default bg-ink/45 backdrop-blur-[2px]"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        className="shadow-float relative w-full max-w-md rounded-[1.75rem] border border-ink/10 bg-surface p-6"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id={titleId} className="text-xl font-bold tracking-[-0.03em] text-ink">
              {title}
            </h2>
            <p id={descriptionId} className="mt-2 text-sm leading-6 text-ink-soft">
              {description}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isPending}
            aria-label="Close dialog"
            className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-ink-muted transition hover:bg-ink/5 hover:text-ink disabled:opacity-50"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        {children && <div className="mt-4">{children}</div>}

        {error && (
          <FormAlert tone="error" className="mt-4">
            {error}
          </FormAlert>
        )}

        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            disabled={isPending}
            className={buttonStyles({ variant: 'secondary', size: 'sm' })}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isPending || confirmDisabled}
            className={buttonStyles({
              variant: 'primary',
              size: 'sm',
              className: 'bg-red-700 hover:bg-red-800',
            })}
          >
            {isPending ? 'Working…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

const statusTone = {
  published: 'bg-emerald-100 text-emerald-800',
  draft: 'bg-amber-soft text-ink',
  archived: 'bg-ink/10 text-ink-soft',
} as const;

export function StatusBadge({ status }: { status: 'draft' | 'published' | 'archived' }) {
  const labels = { draft: 'Draft', published: 'Published', archived: 'Archived' };
  return (
    <span
      className={cn(
        'inline-flex rounded-full px-2.5 py-1 text-[0.62rem] font-extrabold tracking-[0.1em] uppercase',
        statusTone[status],
      )}
    >
      {labels[status]}
    </span>
  );
}
