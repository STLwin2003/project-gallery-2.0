import { CheckCircle2, CircleAlert, Info } from 'lucide-react';
import type { ReactNode } from 'react';

import { cn } from '@/utils/cn';

type FormAlertTone = 'error' | 'success' | 'info';

interface FormAlertProps {
  tone?: FormAlertTone;
  children: ReactNode;
  className?: string;
}

const toneConfig: Record<
  FormAlertTone,
  { icon: typeof CircleAlert; className: string; iconClassName: string }
> = {
  error: {
    icon: CircleAlert,
    className: 'border-red-200 bg-red-50/80 text-ink',
    iconClassName: 'text-red-700',
  },
  success: {
    icon: CheckCircle2,
    className: 'border-emerald-200 bg-emerald-50/80 text-ink',
    iconClassName: 'text-emerald-700',
  },
  info: {
    icon: Info,
    className: 'border-accent/25 bg-accent-soft/60 text-ink',
    iconClassName: 'text-accent-strong',
  },
};

/** Inline feedback message with accessible live-region semantics. */
export function FormAlert({ tone = 'error', children, className }: FormAlertProps) {
  const { icon: Icon, className: toneClassName, iconClassName } = toneConfig[tone];

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-sm leading-6 font-medium',
        toneClassName,
        className,
      )}
    >
      <Icon className={cn('mt-0.5 size-4 shrink-0', iconClassName)} aria-hidden="true" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
