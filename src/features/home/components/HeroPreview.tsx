import { Sparkles } from 'lucide-react';

/**
 * Decorative product preview for the public homepage. It contains sample
 * shapes and no live project data or interactive controls.
 */
export function HeroPreview() {
  return (
    <figure className="relative">
      <div
        role="img"
        aria-label="Decorative preview of a project card in the ProjectHub gallery."
        className="relative mx-auto h-[24rem] w-full max-w-[31rem] sm:h-[27rem]"
      >
        <div
          aria-hidden="true"
          className="absolute top-8 right-0 h-[18rem] w-[76%] rotate-[5deg] rounded-[2.25rem] bg-accent shadow-[0_35px_70px_-35px_rgba(49,87,232,0.8)] sm:h-[20rem]"
        />
        <div
          aria-hidden="true"
          className="bg-dot-grid-light absolute top-8 right-0 h-[18rem] w-[76%] rotate-[5deg] rounded-[2.25rem] opacity-40 sm:h-[20rem]"
        />
        <div
          aria-hidden="true"
          className="absolute top-4 left-4 size-28 rounded-full bg-amber/50 blur-2xl"
        />

        <div
          aria-hidden="true"
          className="shadow-card absolute top-12 left-0 z-10 w-[88%] -rotate-[2deg] rounded-[1.65rem] border border-ink/10 bg-surface p-3 sm:p-3.5"
        >
          <div className="flex items-center gap-2 px-1 pt-0.5">
            <span className="flex shrink-0 gap-1.5">
              <span className="size-2 rounded-full bg-ink/15" />
              <span className="size-2 rounded-full bg-ink/15" />
              <span className="size-2 rounded-full bg-ink/15" />
            </span>
            <span className="mx-auto flex h-6 min-w-0 max-w-[11rem] flex-1 items-center justify-center gap-1.5 rounded-full bg-canvas px-2.5 text-[0.58rem] font-bold text-ink-muted">
              <span className="size-1.5 shrink-0 rounded-full bg-emerald-500" />
              <span className="truncate">projecthub / projects</span>
            </span>
          </div>

          <div className="preview-cover relative mt-3 aspect-[16/10] overflow-hidden rounded-[1.15rem]">
            <div className="bg-dot-grid-light absolute inset-0 opacity-35" />
            <div className="absolute top-3.5 left-3.5 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[0.55rem] font-bold tracking-[0.16em] text-white uppercase backdrop-blur-sm">
              <Sparkles className="size-3" />
              Preview
            </div>
            <div className="absolute inset-x-4 bottom-4">
              <p className="text-[0.55rem] font-bold tracking-[0.2em] text-white/70 uppercase">
                ProjectHub · Portfolio
              </p>
              <p className="mt-1 font-display text-[2rem] leading-[0.95] text-white italic sm:text-[2.6rem]">
                Made with care.
              </p>
            </div>
          </div>

          <div className="px-1.5 pt-4 pb-1.5">
            <div className="h-2.5 w-32 rounded-full bg-ink/80" />
            <div className="mt-2.5 h-2 w-48 max-w-full rounded-full bg-ink/10" />
            <div className="mt-2 h-2 w-36 max-w-full rounded-full bg-ink/10" />
            <div className="mt-4 flex items-center gap-1.5">
              <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[0.55rem] font-extrabold tracking-[0.1em] text-accent-strong uppercase">
                React
              </span>
              <span className="rounded-full bg-amber-soft px-2 py-0.5 text-[0.55rem] font-extrabold tracking-[0.1em] text-ink uppercase">
                Supabase
              </span>
              <span className="rounded-full border border-ink/10 bg-canvas/70 px-2 py-0.5 text-[0.55rem] font-extrabold tracking-[0.1em] text-ink-muted uppercase">
                TypeScript
              </span>
            </div>
          </div>
        </div>

        <div
          aria-hidden="true"
          className="animate-float shadow-float absolute top-2 right-0 z-20 rounded-2xl border border-ink/10 bg-surface/95 px-3.5 py-2.5 backdrop-blur sm:right-1"
        >
          <span className="block text-[0.55rem] font-extrabold tracking-[0.16em] text-ink-muted uppercase">
            Gallery
          </span>
          <span className="mt-0.5 flex items-center gap-1.5 text-[0.7rem] font-bold text-ink sm:text-xs">
            <span className="size-1.5 rounded-full bg-emerald-500" />
            Open to everyone
          </span>
        </div>

        <div
          aria-hidden="true"
          className="animate-float-slow shadow-float absolute bottom-2 -left-1 z-20 rounded-2xl border border-ink/10 bg-surface/95 px-3.5 py-2.5 backdrop-blur sm:-left-3"
        >
          <span className="block text-[0.55rem] font-extrabold tracking-[0.16em] text-ink-muted uppercase">
            Explore
          </span>
          <span className="mt-0.5 block text-[0.7rem] font-bold text-ink sm:text-xs">
            Search · Filter · Sort
          </span>
        </div>
      </div>

      <figcaption className="mt-1 text-center text-xs font-medium text-ink-muted sm:mt-2">
        A look at how published projects are presented.
      </figcaption>
    </figure>
  );
}
