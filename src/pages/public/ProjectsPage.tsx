import { ArrowRight, FolderSearch } from 'lucide-react';
import { Link, Navigate, useSearchParams } from 'react-router';

import { buttonStyles } from '@/components/common/buttonStyles';
import { Container } from '@/components/common/Container';
import {
  buildProjectListSearchParams,
  parseProjectListParams,
  withProjectListChanges,
  type ProjectListUrlState,
} from '@/features/projects/list-params';
import { useCategories, usePublishedProjects } from '@/features/projects/hooks';
import { Pagination } from '@/features/projects/components/Pagination';
import {
  EmptyState,
  ProjectGridSkeleton,
  QueryErrorState,
  SetupState,
} from '@/features/projects/components/PortfolioStates';
import {
  ProjectFilters,
  ProjectFiltersSkeleton,
} from '@/features/projects/components/ProjectFilters';
import { ProjectGrid } from '@/features/projects/components/ProjectGrid';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { isSupabaseConfigured } from '@/lib/env';
import type { ProjectSort } from '@/types/project';
import { cn } from '@/utils/cn';

function ProjectsHeader() {
  return (
    <section className="relative isolate overflow-hidden border-b border-ink/10 bg-surface/35">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="bg-dot-grid absolute inset-0 opacity-45 [mask-image:linear-gradient(to_bottom,black,transparent_92%)]" />
        <div className="absolute -top-28 right-[-8rem] size-96 rounded-full bg-accent/15 blur-3xl" />
        <div className="absolute -bottom-24 left-[-6rem] size-72 rounded-full bg-amber/25 blur-3xl" />
      </div>

      <Container className="py-12 sm:py-16 lg:py-20">
        <div className="max-w-3xl">
          <p className="flex items-center gap-3 text-[0.68rem] font-extrabold tracking-[0.2em] text-accent uppercase">
            <span className="h-px w-7 bg-accent" aria-hidden="true" />
            Project gallery
          </p>
          <h1 className="mt-4 text-balance text-4xl font-semibold tracking-[-0.05em] text-ink sm:text-5xl lg:text-[3.6rem] lg:leading-[1.02]">
            Explore the{' '}
            <span className="font-display font-normal tracking-[-0.025em] italic">work.</span>
          </h1>
          <p className="mt-5 max-w-2xl text-pretty text-base leading-7 text-ink-soft sm:text-lg sm:leading-8">
            Browse every published project. Search by title, narrow things down by category, or sort
            by what’s newest and most liked.
          </p>
        </div>
      </Container>
    </section>
  );
}

function ProjectsGallery() {
  const [searchParams, setSearchParams] = useSearchParams();
  const state = parseProjectListParams(searchParams);

  const categoriesQuery = useCategories();
  const categories = categoriesQuery.data ?? [];
  const activeCategory = state.category
    ? (categories.find((category) => category.slug === state.category) ?? null)
    : null;
  const requiresCategory = state.category !== null;
  const categoryResolved = !requiresCategory || categoriesQuery.isSuccess;
  const categoryUnknown = requiresCategory && categoriesQuery.isSuccess && activeCategory === null;

  const projectsQuery = usePublishedProjects(
    {
      search: state.search,
      categoryId: activeCategory?.id ?? null,
      sort: state.sort,
      page: state.page,
    },
    { enabled: categoryResolved && !categoryUnknown },
  );

  const updateState = (changes: Partial<ProjectListUrlState>) => {
    setSearchParams(withProjectListChanges(state, changes));
  };

  const resetFilters = () => {
    setSearchParams(withProjectListChanges(state, { search: '', category: null, sort: 'newest' }));
  };

  const pageSearch = (page: number) => buildProjectListSearchParams({ ...state, page }).toString();

  if (categoriesQuery.isPending) {
    return (
      <section className="py-10 sm:py-14">
        <Container>
          <ProjectFiltersSkeleton />
          <ProjectGridSkeleton count={6} className="mt-8" />
        </Container>
      </section>
    );
  }

  if (categoriesQuery.isError) {
    return (
      <section className="py-10 sm:py-14">
        <Container>
          <QueryErrorState
            error={categoriesQuery.error}
            onRetry={() => {
              void categoriesQuery.refetch();
              if (!requiresCategory) void projectsQuery.refetch();
            }}
            title="We couldn’t load the gallery filters"
          />
        </Container>
      </section>
    );
  }

  const filterBar = (
    <ProjectFilters
      state={state}
      categories={categories}
      selectedCategorySlug={activeCategory?.slug ?? ''}
      onSearch={(search) => updateState({ search })}
      onCategoryChange={(category) => updateState({ category })}
      onSortChange={(sort: ProjectSort) => updateState({ sort })}
      onReset={resetFilters}
    />
  );

  if (categoryUnknown) {
    return (
      <section className="py-10 sm:py-14">
        <Container>
          {filterBar}
          <EmptyState
            className="mt-8"
            icon={FolderSearch}
            title="That category isn’t available"
            description={`We couldn’t find a category named “${state.category ?? ''}”. Try another category or reset the filters to see every project.`}
            action={
              <button
                type="button"
                onClick={resetFilters}
                className={buttonStyles({ variant: 'secondary', size: 'sm' })}
              >
                Reset filters
              </button>
            }
          />
        </Container>
      </section>
    );
  }

  if (projectsQuery.isPending) {
    return (
      <section className="py-10 sm:py-14">
        <Container>
          {filterBar}
          <ProjectGridSkeleton count={6} className="mt-8" />
        </Container>
      </section>
    );
  }

  if (projectsQuery.isError) {
    return (
      <section className="py-10 sm:py-14">
        <Container>
          {filterBar}
          <QueryErrorState
            className="mt-8"
            error={projectsQuery.error}
            onRetry={() => void projectsQuery.refetch()}
            title="We couldn’t load the gallery"
          />
        </Container>
      </section>
    );
  }

  const data = projectsQuery.data;
  const lastPage = Math.max(1, data.totalPages);
  const shouldCorrectPage =
    !projectsQuery.isPlaceholderData &&
    (state.page > lastPage || (data.total === 0 && state.page > 1));

  if (shouldCorrectPage) {
    return (
      <Navigate
        replace
        to={{ search: buildProjectListSearchParams({ ...state, page: lastPage }).toString() }}
      />
    );
  }

  const hasFilters = Boolean(state.search) || Boolean(state.category) || state.sort !== 'newest';
  const start = data.total === 0 ? 0 : (data.page - 1) * data.pageSize + 1;
  const end = start + data.items.length - 1;

  return (
    <section className="py-10 sm:py-14">
      <Container>
        {filterBar}

        <div className="mt-8" aria-busy={projectsQuery.isFetching}>
          {data.items.length === 0 ? (
            projectsQuery.isPlaceholderData ? (
              <ProjectGridSkeleton count={6} />
            ) : (
              <EmptyState
                icon={FolderSearch}
                title={hasFilters ? 'No projects match your filters' : 'No projects published yet'}
                description={
                  hasFilters
                    ? 'Try a different search term or category, or reset the filters to see everything in the gallery.'
                    : 'New work will appear here as soon as it’s published. Check back soon or learn more about ProjectHub.'
                }
                action={
                  hasFilters ? (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className={buttonStyles({ variant: 'secondary', size: 'sm' })}
                    >
                      Reset filters
                    </button>
                  ) : (
                    <Link
                      to="/about"
                      className={buttonStyles({ variant: 'secondary', size: 'sm' })}
                    >
                      Learn about ProjectHub
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </Link>
                  )
                }
              />
            )
          ) : (
            <>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <p aria-live="polite" className="text-sm font-semibold text-ink-soft">
                  {projectsQuery.isPlaceholderData
                    ? 'Updating results…'
                    : `Showing ${start}–${end} of ${data.total} ${data.total === 1 ? 'project' : 'projects'}${
                        activeCategory ? ` in ${activeCategory.name}` : ''
                      }`}
                </p>
                {projectsQuery.isFetching && !projectsQuery.isPlaceholderData && (
                  <span className="text-xs font-semibold text-ink-muted">Refreshing…</span>
                )}
              </div>

              <ProjectGrid
                projects={data.items}
                className={cn(
                  'transition-opacity',
                  projectsQuery.isPlaceholderData && 'opacity-55',
                )}
              />

              <Pagination
                page={data.page}
                totalPages={data.totalPages}
                getPageSearch={pageSearch}
              />
            </>
          )}
        </div>
      </Container>
    </section>
  );
}

export function ProjectsPage() {
  useDocumentTitle('Projects');

  return (
    <>
      <ProjectsHeader />
      {isSupabaseConfigured ? (
        <ProjectsGallery />
      ) : (
        <section className="py-10 sm:py-14">
          <Container>
            <SetupState />
          </Container>
        </section>
      )}
    </>
  );
}
