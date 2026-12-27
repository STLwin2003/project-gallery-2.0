import { ArrowLeft, Compass } from 'lucide-react';
import { Link } from 'react-router';

import { buttonStyles } from '@/components/common/buttonStyles';
import { Container } from '@/components/common/Container';

export function NotFoundPage() {
  return (
    <section className="relative overflow-hidden py-20 sm:py-28">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-dot-grid opacity-50 [mask-image:radial-gradient(ellipse_at_center,black,transparent_72%)]"
      />
      <Container className="flex flex-col items-center text-center">
        <p className="font-display text-[7rem] leading-none text-accent sm:text-[10rem]">404</p>
        <p className="-mt-2 text-[0.7rem] font-extrabold uppercase tracking-[0.22em] text-ink-muted">
          Page not found
        </p>
        <h1 className="mt-5 max-w-2xl text-balance text-3xl font-semibold tracking-[-0.04em] text-ink sm:text-5xl">
          We couldn’t find <span className="font-display font-normal italic">that page.</span>
        </h1>
        <p className="mt-4 max-w-lg text-pretty text-base leading-7 text-ink-soft">
          The address may be mistyped, the page may have moved, or the project isn’t available to
          the public. Head back home or explore the published work in the gallery.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link to="/" className={buttonStyles({ size: 'lg' })}>
            <ArrowLeft className="size-4" aria-hidden="true" />
            Back to home
          </Link>
          <Link to="/projects" className={buttonStyles({ variant: 'secondary', size: 'lg' })}>
            <Compass className="size-4" aria-hidden="true" />
            Browse projects
          </Link>
        </div>
      </Container>
    </section>
  );
}
