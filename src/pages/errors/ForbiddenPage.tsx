import { ArrowLeft, LockKeyhole } from 'lucide-react';
import { Link } from 'react-router';

import { Brand } from '@/components/common/Brand';
import { buttonStyles } from '@/components/common/buttonStyles';
import { Container } from '@/components/common/Container';

/** Rendered when an authenticated user lacks the role required for a route. */
export function ForbiddenPage() {
  return (
    <section className="flex min-h-[70vh] flex-col justify-center py-16">
      <Container className="flex flex-col items-center text-center">
        <Brand className="mb-10" />
        <span className="grid size-14 place-items-center rounded-2xl bg-amber-soft text-ink">
          <LockKeyhole className="size-6" aria-hidden="true" />
        </span>
        <p className="mt-6 text-[0.7rem] font-extrabold uppercase tracking-[0.22em] text-ink-muted">
          403 · Access restricted
        </p>
        <h1 className="mt-4 max-w-2xl text-balance text-3xl font-semibold tracking-[-0.04em] text-ink sm:text-5xl">
          This area is for the <span className="font-display font-normal italic">site owner.</span>
        </h1>
        <p className="mt-4 max-w-lg text-pretty text-base leading-7 text-ink-soft">
          Your account is signed in, but it doesn’t have administrator permissions. If you believe
          this is a mistake, contact the site owner.
        </p>
        <Link to="/" className={buttonStyles({ size: 'lg', className: 'mt-8' })}>
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to home
        </Link>
      </Container>
    </section>
  );
}
