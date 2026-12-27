import { ArrowLeft, RefreshCw, TriangleAlert } from 'lucide-react';
import { isRouteErrorResponse, Link, useRouteError } from 'react-router';

import { Brand } from '@/components/common/Brand';
import { buttonStyles } from '@/components/common/buttonStyles';
import { Container } from '@/components/common/Container';

/**
 * Last-resort error boundary for route rendering errors. It intentionally
 * avoids displaying raw exception details, which could expose internals.
 */
export function RouteErrorPage() {
  const error = useRouteError();
  const isNotFound = isRouteErrorResponse(error) && error.status === 404;

  return (
    <main className="flex min-h-screen flex-col justify-center py-16">
      <Container className="flex flex-col items-center text-center">
        <Brand className="mb-10" />
        <span className="grid size-14 place-items-center rounded-2xl bg-amber-soft text-ink">
          <TriangleAlert className="size-6" aria-hidden="true" />
        </span>
        <p className="mt-6 text-[0.7rem] font-extrabold uppercase tracking-[0.22em] text-ink-muted">
          {isNotFound ? '404 · Page not found' : 'Unexpected error'}
        </p>
        <h1 className="mt-4 max-w-2xl text-balance text-3xl font-semibold tracking-[-0.04em] text-ink sm:text-5xl">
          {isNotFound ? (
            <>
              We couldn’t find <span className="font-display font-normal italic">that page.</span>
            </>
          ) : (
            <>
              Something went <span className="font-display font-normal italic">sideways.</span>
            </>
          )}
        </h1>
        <p className="mt-4 max-w-lg text-pretty text-base leading-7 text-ink-soft">
          {isNotFound
            ? 'The address may be mistyped or the page may have moved. Head back home to continue exploring.'
            : 'An unexpected error interrupted this page. Try reloading it, or head back home if the problem continues.'}
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link to="/" className={buttonStyles({ size: 'lg' })}>
            <ArrowLeft className="size-4" aria-hidden="true" />
            Back to home
          </Link>
          {!isNotFound && (
            <button
              type="button"
              className={buttonStyles({ variant: 'secondary', size: 'lg' })}
              onClick={() => window.location.reload()}
            >
              <RefreshCw className="size-4" aria-hidden="true" />
              Reload page
            </button>
          )}
        </div>
      </Container>
    </main>
  );
}
