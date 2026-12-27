import { ArrowRight, CheckCircle2, UserRound } from 'lucide-react';
import { Link } from 'react-router';

import { buttonStyles } from '@/components/common/buttonStyles';
import { Container } from '@/components/common/Container';
import { HeroPreview } from '@/features/home/components/HeroPreview';

const heroHighlights = [
  'Published work only',
  'Search, filter & sort',
  'Open to everyone',
] as const;

export function HomeHero() {
  return (
    <section className="relative isolate overflow-hidden pt-12 pb-16 sm:pt-20 sm:pb-24 lg:pt-24 lg:pb-28">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="bg-dot-grid absolute inset-0 opacity-55 [mask-image:linear-gradient(to_bottom,black,transparent_88%)]" />
        <div className="absolute -top-24 -right-32 size-[34rem] rounded-full bg-accent/20 blur-3xl" />
        <div className="absolute top-52 -left-28 size-80 rounded-full bg-amber/30 blur-3xl" />
      </div>

      <Container>
        <div className="grid items-center gap-14 lg:grid-cols-[minmax(0,1.06fr)_minmax(0,0.94fr)] lg:gap-8 xl:gap-14">
          <div className="animate-rise max-w-2xl">
            <p className="inline-flex items-center gap-2.5 rounded-full border border-ink/10 bg-surface/75 px-3.5 py-1.5 text-[0.66rem] font-extrabold tracking-[0.15em] text-ink-soft uppercase shadow-[0_10px_25px_-20px_rgba(20,23,31,0.6)] backdrop-blur">
              <span className="size-2 rounded-full bg-accent" aria-hidden="true" />
              Personal portfolio & gallery
            </p>

            <h1 className="mt-6 text-balance text-[2.85rem] leading-[0.98] font-semibold tracking-[-0.05em] text-ink sm:text-6xl lg:text-[4.35rem]">
              A home for the{' '}
              <span className="font-display text-[1.13em] font-normal tracking-[-0.025em] text-accent italic">
                things I build.
              </span>
            </h1>

            <p className="mt-6 max-w-xl text-pretty text-base leading-7 text-ink-soft sm:text-lg sm:leading-8">
              ProjectHub is my personal project portfolio and gallery — a place to explore the
              things I’ve built, understand how they work, and find ideas worth coming back to.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link to="/projects" className={buttonStyles({ size: 'lg' })}>
                Explore projects
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <Link to="/about" className={buttonStyles({ variant: 'secondary', size: 'lg' })}>
                <UserRound className="size-4 text-accent" aria-hidden="true" />
                About ProjectHub
              </Link>
            </div>

            <ul className="mt-9 flex flex-wrap gap-x-5 gap-y-2.5 text-[0.8rem] font-semibold text-ink-soft sm:text-sm">
              {heroHighlights.map((highlight) => (
                <li key={highlight} className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="size-4 shrink-0 text-accent" aria-hidden="true" />
                  {highlight}
                </li>
              ))}
            </ul>
          </div>

          <div className="animate-rise [animation-delay:120ms]">
            <HeroPreview />
          </div>
        </div>
      </Container>
    </section>
  );
}
