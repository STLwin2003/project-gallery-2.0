import { CircleAlert, FolderOpen, RefreshCw, Settings2, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

import { buttonStyles } from '@/components/common/buttonStyles';
import { isNotConfiguredError } from '@/services/projects.service';
import { cn } from '@/utils/cn';

type StateTone = 'error' | 'empty' | 'setup';

interface StatePanelProps {
  tone: StateTone;
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}

const toneStyles: Record<StateTone, { panel: string; icon: string; eyebrow: string }> = {
  error: {
    panel: 'border-red-200 bg-red-50/75 text-ink',
    icon: 'bg-red-100 text-red-700',
    eyebrow: 'text-red-700',
  },
  empty: {
    panel: 'border-dashed border-ink/20 bg-surface/65 text-ink',
    icon: 'bg-accent-soft text-accent-strong',
    eyebrow: 'text-accent-strong',
  },
  setup: {
    panel: 'border-amber/60 bg-amber-soft/55 text-ink',
    icon: 'bg-amber-soft text-ink',
    eyebrow: 'text-ink-soft',
  },
};

const toneLabels: Record<StateTone, string> = {
  error: 'Something went wrong',
  empty: 'Nothing here yet',
  setup: 'Setup needed',
};

function StatePanel({ tone, icon: Icon, title, description, action, className }: StatePanelProps) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'flex flex-col items-center justify-center rounded-[1.75rem] border px-6 py-10 text-center sm:py-12',
        toneStyles[tone].panel,
        className,
      )}
    >
      <span className={cn('grid size-11 place-items-center rounded-2xl', toneStyles[tone].icon)}>
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <p
        className={cn(
          'mt-4 text-[0.64rem] font-extrabold tracking-[0.18em] uppercase',
          toneStyles[tone].eyebrow,
        )}
      >
        {toneLabels[tone]}
      </p>
      <h2 className="mt-2 text-balance text-xl font-bold tracking-[-0.03em] text-ink sm:text-2xl">
        {title}
      </h2>
      <p className="mt-2.5 max-w-md text-pretty text-sm leading-6 text-ink-soft">{description}</p>
      {action && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">{action}</div>
      )}
    </div>
  );
}

export function SetupState({ className }: { className?: string }) {
  return (
    <StatePanel
      tone="setup"
      icon={Settings2}
      title="Portfolio not connected"
      description="Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.local, then restart the dev server to load portfolio content."
      className={className}
    />
  );
}

interface QueryErrorStateProps {
  error: unknown;
  onRetry: () => void;
  title?: string;
  className?: string;
}

export function QueryErrorState({
  error,
  onRetry,
  title = 'We couldn’t load this content',
  className,
}: QueryErrorStateProps) {
  if (isNotConfiguredError(error)) {
    return <SetupState className={className} />;
  }

  return (
    <StatePanel
      tone="error"
      icon={CircleAlert}
      title={title}
      description="Something went wrong while loading portfolio data. Check your connection and try again."
      action={
        <button
          type="button"
          onClick={onRetry}
          className={buttonStyles({ variant: 'secondary', size: 'sm' })}
        >
          <RefreshCw className="size-3.5" aria-hidden="true" />
          Try again
        </button>
      }
      className={className}
    />
  );
}

interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: LucideIcon;
  className?: string;
}

export function EmptyState({
  title,
  description,
  action,
  icon = FolderOpen,
  className,
}: EmptyStateProps) {
  return (
    <StatePanel
      tone="empty"
      icon={icon}
      title={title}
      description={description}
      action={action}
      className={className}
    />
  );
}

interface SkeletonGridProps {
  count?: number;
  className?: string;
}

export function ProjectGridSkeleton({ count = 3, className }: SkeletonGridProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn('grid gap-5 sm:grid-cols-2 lg:grid-cols-3', className)}
    >
      <span className="sr-only">Loading projects…</span>
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          aria-hidden="true"
          className="shadow-card overflow-hidden rounded-[1.6rem] border border-ink/10 bg-surface"
        >
          <div className="aspect-[16/10] animate-pulse bg-ink/5 motion-reduce:animate-none" />
          <div className="space-y-3 p-5 sm:p-6">
            <div className="h-3 w-24 animate-pulse rounded-full bg-ink/10 motion-reduce:animate-none" />
            <div className="h-5 w-3/4 animate-pulse rounded-full bg-ink/10 motion-reduce:animate-none" />
            <div className="h-3 w-full animate-pulse rounded-full bg-ink/5 motion-reduce:animate-none" />
            <div className="h-3 w-5/6 animate-pulse rounded-full bg-ink/5 motion-reduce:animate-none" />
            <div className="flex gap-2 pt-2">
              <div className="h-6 w-16 animate-pulse rounded-full bg-ink/5 motion-reduce:animate-none" />
              <div className="h-6 w-20 animate-pulse rounded-full bg-ink/5 motion-reduce:animate-none" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
