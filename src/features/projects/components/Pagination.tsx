import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router';

import { buttonStyles } from '@/components/common/buttonStyles';
import { cn } from '@/utils/cn';

interface PaginationProps {
  page: number;
  totalPages: number;
  getPageSearch: (page: number) => string;
  className?: string;
}

const disabledStyles = cn(
  buttonStyles({ variant: 'secondary', size: 'sm' }),
  'pointer-events-none opacity-45',
);

export function Pagination({ page, totalPages, getPageSearch, className }: PaginationProps) {
  if (totalPages <= 1) return null;

  const hasPrevious = page > 1;
  const hasNext = page < totalPages;

  return (
    <nav
      aria-label="Project pagination"
      className={cn(
        'mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-ink/10 pt-6',
        className,
      )}
    >
      {hasPrevious ? (
        <Link
          to={{ search: getPageSearch(page - 1) }}
          className={buttonStyles({ variant: 'secondary', size: 'sm' })}
          rel="prev"
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
          Previous
        </Link>
      ) : (
        <span aria-disabled="true" className={disabledStyles}>
          <ChevronLeft className="size-4" aria-hidden="true" />
          Previous
        </span>
      )}

      <p aria-live="polite" className="text-sm font-semibold text-ink-soft">
        Page {page} of {totalPages}
      </p>

      {hasNext ? (
        <Link
          to={{ search: getPageSearch(page + 1) }}
          className={buttonStyles({ variant: 'secondary', size: 'sm' })}
          rel="next"
        >
          Next
          <ChevronRight className="size-4" aria-hidden="true" />
        </Link>
      ) : (
        <span aria-disabled="true" className={disabledStyles}>
          Next
          <ChevronRight className="size-4" aria-hidden="true" />
        </span>
      )}
    </nav>
  );
}
