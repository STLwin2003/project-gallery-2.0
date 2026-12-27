import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

import { Container } from '@/components/common/Container';
import { cn } from '@/utils/cn';

interface AuthPageShellProps {
  eyebrow: string;
  title: ReactNode;
  description?: ReactNode;
  icon?: LucideIcon;
  width?: 'md' | 'lg' | 'xl';
  children: ReactNode;
}

const widthClasses = {
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-xl',
} as const;

/** Shared layout for authentication and account-recovery pages. */
export function AuthPageShell({
  eyebrow,
  title,
  description,
  icon: Icon,
  width = 'lg',
  children,
}: AuthPageShellProps) {
  return (
    <section className="relative isolate overflow-hidden py-12 sm:py-16 lg:py-20">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="bg-dot-grid absolute inset-0 opacity-40 [mask-image:linear-gradient(to_bottom,black,transparent_92%)]" />
        <div className="absolute -top-28 right-[-8rem] size-96 rounded-full bg-accent/15 blur-3xl" />
        <div className="absolute -bottom-28 left-[-6rem] size-72 rounded-full bg-amber/25 blur-3xl" />
      </div>

      <Container>
        <div className={cn('mx-auto', widthClasses[width])}>
          <header className="text-center">
            {Icon && (
              <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-ink text-white shadow-[0_14px_30px_-16px_rgba(20,23,31,0.9)]">
                <Icon className="size-5" aria-hidden="true" />
              </span>
            )}
            <p className="mt-5 flex items-center justify-center gap-3 text-[0.68rem] font-extrabold tracking-[0.2em] text-accent uppercase">
              <span className="h-px w-7 bg-accent" aria-hidden="true" />
              {eyebrow}
            </p>
            <h1 className="mt-4 text-balance text-3xl font-semibold tracking-[-0.045em] text-ink sm:text-4xl">
              {title}
            </h1>
            {description && (
              <p className="mx-auto mt-4 max-w-md text-pretty text-sm leading-7 text-ink-soft sm:text-[0.95rem]">
                {description}
              </p>
            )}
          </header>

          <div className="mt-8">{children}</div>
        </div>
      </Container>
    </section>
  );
}

/** Card wrapper for auth forms and status panels. */
export function AuthCard({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'shadow-card rounded-[1.75rem] border border-ink/10 bg-surface p-6 sm:p-8',
        className,
      )}
    >
      {children}
    </div>
  );
}
