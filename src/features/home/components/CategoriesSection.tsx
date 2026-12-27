import { ArrowUpRight, FolderKanban } from 'lucide-react';
import { Link } from 'react-router';

import { Container } from '@/components/common/Container';
import { SectionHeading } from '@/components/common/SectionHeading';
import { useCategories } from '@/features/projects/hooks';
import { EmptyState, QueryErrorState } from '@/features/projects/components/PortfolioStates';

function CategoryGridSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
    >
      <span className="sr-only">Loading categories…</span>
      {Array.from({ length: 5 }, (_, index) => (
        <div
          key={index}
          aria-hidden="true"
          className="rounded-[1.5rem] border border-ink/10 bg-surface p-6"
        >
          <div className="size-10 animate-pulse rounded-xl bg-ink/10 motion-reduce:animate-none" />
          <div className="mt-5 h-5 w-1/2 animate-pulse rounded-full bg-ink/10 motion-reduce:animate-none" />
          <div className="mt-3 h-3 w-full animate-pulse rounded-full bg-ink/5 motion-reduce:animate-none" />
          <div className="mt-2 h-3 w-4/5 animate-pulse rounded-full bg-ink/5 motion-reduce:animate-none" />
        </div>
      ))}
    </div>
  );
}

export function CategoriesSection() {
  const query = useCategories();

  return (
    <section id="categories" className="scroll-mt-24 py-14 sm:py-20">
      <Container>
        <SectionHeading
          eyebrow="Browse by focus"
          title={
            <>
              Project{' '}
              <span className="font-display font-normal tracking-[-0.02em] italic">
                categories.
              </span>
            </>
          }
          description="Jump straight into the kind of work you’re curious about."
        />

        <div className="mt-10">
          {query.isPending && <CategoryGridSkeleton />}

          {query.isError && (
            <QueryErrorState
              error={query.error}
              onRetry={() => void query.refetch()}
              title="We couldn’t load categories"
            />
          )}

          {query.isSuccess && query.data.length === 0 && (
            <EmptyState
              title="No categories yet"
              description="Categories will appear here once they’ve been added to the portfolio."
            />
          )}

          {query.isSuccess && query.data.length > 0 && (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {query.data.map((category, index) => (
                <li key={category.id}>
                  <Link
                    to={`/projects?category=${encodeURIComponent(category.slug)}`}
                    className="group shadow-card flex h-full flex-col rounded-[1.5rem] border border-ink/10 bg-surface p-6 transition duration-300 hover:-translate-y-1 hover:border-ink/20 hover:shadow-float focus-visible:outline-offset-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <span
                        className={
                          index % 2 === 0
                            ? 'grid size-10 place-items-center rounded-xl bg-accent-soft text-accent-strong'
                            : 'grid size-10 place-items-center rounded-xl bg-amber-soft text-ink'
                        }
                      >
                        <FolderKanban className="size-5" aria-hidden="true" />
                      </span>
                      <span
                        aria-hidden="true"
                        className="grid size-8 place-items-center rounded-full border border-ink/10 bg-canvas/70 text-ink-muted transition group-hover:border-accent/30 group-hover:bg-accent-soft group-hover:text-accent-strong"
                      >
                        <ArrowUpRight className="size-3.5" />
                      </span>
                    </div>
                    <h3 className="mt-5 text-lg font-bold tracking-[-0.03em] text-ink transition-colors group-hover:text-accent-strong">
                      {category.name}
                    </h3>
                    {category.description && (
                      <p className="mt-2 text-sm leading-6 text-ink-soft">{category.description}</p>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Container>
    </section>
  );
}
