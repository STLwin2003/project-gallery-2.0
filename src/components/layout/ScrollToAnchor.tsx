import { useEffect } from 'react';
import { useLocation } from 'react-router';

/**
 * Restores sensible scroll position on navigation: scrolls to the hash target
 * when present (for example /about#setup), otherwise returns to the top.
 */
export function ScrollToAnchor() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      if (hash) {
        const id = decodeURIComponent(hash.slice(1));
        const target = document.getElementById(id);
        if (target) {
          const prefersReducedMotion =
            window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
          target.scrollIntoView({
            behavior: prefersReducedMotion ? 'auto' : 'smooth',
            block: 'start',
          });
          return;
        }
      }

      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    });

    return () => window.cancelAnimationFrame(frame);
  }, [pathname, hash]);

  return null;
}
