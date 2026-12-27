import { cn } from '@/utils/cn';

interface TechnologyListProps {
  technologies: readonly string[];
  limit?: number;
  className?: string;
}

export function TechnologyList({ technologies, limit, className }: TechnologyListProps) {
  if (technologies.length === 0) return null;

  const visible = limit ? technologies.slice(0, limit) : technologies;
  const hiddenCount = technologies.length - visible.length;

  return (
    <ul aria-label="Technologies" className={cn('flex flex-wrap gap-1.5', className)}>
      {visible.map((technology, index) => (
        <li key={`${technology}-${index}`}>
          <span className="inline-flex rounded-full border border-ink/10 bg-canvas/75 px-2.5 py-1 text-[0.68rem] font-bold tracking-[0.01em] text-ink-soft">
            {technology}
          </span>
        </li>
      ))}
      {hiddenCount > 0 && (
        <li>
          <span
            className="inline-flex rounded-full border border-ink/10 bg-canvas/75 px-2.5 py-1 text-[0.68rem] font-bold text-ink-muted"
            aria-label={`${hiddenCount} more ${hiddenCount === 1 ? 'technology' : 'technologies'}`}
          >
            +{hiddenCount}
          </span>
        </li>
      )}
    </ul>
  );
}
