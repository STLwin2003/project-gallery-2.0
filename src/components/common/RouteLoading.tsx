import { LoaderCircle } from 'lucide-react';

interface RouteLoadingProps {
  label?: string;
}

/** Accessible full-section loading state used while auth or roles resolve. */
export function RouteLoading({ label = 'Loading…' }: RouteLoadingProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-6 text-center"
    >
      <LoaderCircle className="size-6 animate-spin text-accent" aria-hidden="true" />
      <p className="text-sm font-semibold text-ink-soft">{label}</p>
    </div>
  );
}
