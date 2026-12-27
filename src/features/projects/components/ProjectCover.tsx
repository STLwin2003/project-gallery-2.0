import { Layers3 } from 'lucide-react';
import { useState } from 'react';

import { cn } from '@/utils/cn';
import { getSafeHttpsUrl } from '@/utils/url';

interface ProjectCoverProps {
  src: string | null | undefined;
  alt: string;
  fallbackLabel?: string;
  fallbackTitle?: string;
  loading?: 'lazy' | 'eager';
  className?: string;
  imageClassName?: string;
}

/**
 * Renders a project/cover image with an accessible fallback when the URL is
 * missing, unsafe, or fails to load. Fills its parent's aspect-ratio box.
 */
export function ProjectCover({
  src,
  alt,
  fallbackLabel,
  fallbackTitle,
  loading = 'lazy',
  className,
  imageClassName,
}: ProjectCoverProps) {
  const safeSrc = getSafeHttpsUrl(src);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = safeSrc !== null && failedSrc !== safeSrc;

  if (showImage) {
    return (
      <img
        src={safeSrc}
        alt={alt}
        loading={loading}
        decoding="async"
        onError={() => setFailedSrc(safeSrc)}
        className={cn('h-full w-full object-cover', imageClassName)}
      />
    );
  }

  return (
    <div
      role="img"
      aria-label={fallbackLabel ?? alt}
      className={cn(
        'relative flex h-full w-full items-center justify-center overflow-hidden bg-ink text-white',
        className,
      )}
    >
      <div aria-hidden="true" className="preview-cover absolute inset-0 opacity-90" />
      <div aria-hidden="true" className="bg-dot-grid-light absolute inset-0 opacity-30" />
      <div className="relative flex flex-col items-center gap-2.5 px-5 text-center">
        <span className="grid size-11 place-items-center rounded-2xl border border-white/15 bg-white/10 backdrop-blur">
          <Layers3 className="size-5" aria-hidden="true" />
        </span>
        {fallbackTitle && (
          <span className="line-clamp-2 max-w-[15rem] font-display text-2xl leading-tight tracking-[-0.02em] text-white italic">
            {fallbackTitle}
          </span>
        )}
      </div>
    </div>
  );
}
