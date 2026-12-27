import type { ReactNode } from 'react';

import { cn } from '@/utils/cn';

interface SectionHeadingProps {
  eyebrow: string;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  align?: 'left' | 'center';
  className?: string;
}

/** Shared editorial section header used across public pages. */
export function SectionHeading({
  eyebrow,
  title,
  description,
  action,
  align = 'left',
  className,
}: SectionHeadingProps) {
  const isCentered = align === 'center';

  return (
    <div
      className={cn(
        'flex flex-col gap-5 md:flex-row md:items-end md:justify-between md:gap-10',
        isCentered && 'md:flex-col md:items-center',
        className,
      )}
    >
      <div className={cn('max-w-2xl', isCentered && 'mx-auto text-center')}>
        <p
          className={cn(
            'flex items-center gap-3 text-[0.68rem] font-extrabold tracking-[0.2em] text-accent uppercase',
            isCentered && 'justify-center',
          )}
        >
          <span className="h-px w-7 bg-accent" aria-hidden="true" />
          {eyebrow}
        </p>
        <h2 className="mt-4 text-balance text-3xl font-semibold tracking-[-0.045em] text-ink sm:text-4xl lg:text-[2.65rem] lg:leading-[1.1]">
          {title}
        </h2>
        {description && (
          <p className="mt-4 max-w-xl text-pretty text-[0.95rem] leading-7 text-ink-soft">
            {description}
          </p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
