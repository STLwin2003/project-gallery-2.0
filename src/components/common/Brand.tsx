import { Layers3 } from 'lucide-react';
import { Link } from 'react-router';

import { siteConfig } from '@/config/site';
import { cn } from '@/utils/cn';

interface BrandProps {
  className?: string;
  onClick?: () => void;
}

/** Compact logo tile + wordmark. */
export function Brand({ className, onClick }: BrandProps) {
  return (
    <Link
      to="/"
      onClick={onClick}
      aria-label={`${siteConfig.name} home`}
      className={cn(
        'group inline-flex items-center gap-2.5 rounded-xl focus-visible:outline-offset-4',
        className,
      )}
    >
      <span className="relative grid size-9 shrink-0 place-items-center overflow-hidden rounded-[0.8rem] bg-ink text-surface shadow-[0_8px_20px_-10px_rgba(20,23,31,0.9)] transition-transform duration-300 group-hover:-rotate-3">
        <span
          aria-hidden="true"
          className="absolute -right-2 -top-2 size-5 rounded-full bg-accent transition-transform duration-300 group-hover:scale-150"
        />
        <Layers3 className="relative size-[1.12rem]" strokeWidth={2.2} aria-hidden="true" />
      </span>
      <span className="text-[1.05rem] font-extrabold tracking-[-0.035em] text-ink">
        Project<span className="text-accent">Hub</span>
      </span>
    </Link>
  );
}
