/** Shared input/textarea styling for auth and profile forms. */
export const inputStyles =
  'block h-11 w-full rounded-2xl border border-ink/15 bg-canvas/60 px-4 text-sm font-medium text-ink transition placeholder:text-ink-muted/70 hover:border-ink/25 focus:border-accent disabled:cursor-not-allowed disabled:opacity-60 aria-[invalid=true]:border-red-400';

export const textareaStyles =
  'block min-h-28 w-full resize-y rounded-2xl border border-ink/15 bg-canvas/60 px-4 py-3 text-sm font-medium leading-6 text-ink transition placeholder:text-ink-muted/70 hover:border-ink/25 focus:border-accent disabled:cursor-not-allowed disabled:opacity-60 aria-[invalid=true]:border-red-400';

/** Builds the aria-describedby value for a Field-backed input. */
export function fieldDescriptionId(
  id: string,
  error?: string | null,
  hasHint = false,
): string | undefined {
  if (error) return `${id}-error`;
  if (hasHint) return `${id}-hint`;
  return undefined;
}
