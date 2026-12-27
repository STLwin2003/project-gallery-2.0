import { RotateCcw, Search } from 'lucide-react';

import { buttonStyles } from '@/components/common/buttonStyles';
import type { ProjectListUrlState } from '@/features/projects/list-params';
import type { Category, ProjectSort } from '@/types/project';

interface ProjectFiltersProps {
  state: ProjectListUrlState;
  categories: readonly Category[];
  selectedCategorySlug: string;
  onSearch: (search: string) => void;
  onCategoryChange: (categorySlug: string | null) => void;
  onSortChange: (sort: ProjectSort) => void;
  onReset: () => void;
}

export function ProjectFilters({
  state,
  categories,
  selectedCategorySlug,
  onSearch,
  onCategoryChange,
  onSortChange,
  onReset,
}: ProjectFiltersProps) {
  const hasActiveFilters =
    Boolean(state.search) || Boolean(state.category) || state.sort !== 'newest';

  return (
    <form
      role="search"
      aria-label="Filter projects"
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        const value = formData.get('q');
        onSearch(typeof value === 'string' ? value.trim() : '');
      }}
      className="shadow-card rounded-[1.75rem] border border-ink/10 bg-surface p-4 sm:p-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative min-w-0 flex-1">
          <label htmlFor="project-search" className="sr-only">
            Search projects by title
          </label>
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <input
            key={state.search}
            id="project-search"
            name="q"
            type="search"
            defaultValue={state.search}
            maxLength={80}
            placeholder="Search projects by title…"
            className="h-11 w-full rounded-full border border-ink/15 bg-canvas/60 pr-4 pl-10 text-sm font-medium text-ink transition placeholder:text-ink-muted/80 hover:border-ink/25 focus:border-accent"
          />
        </div>
        <button type="submit" className={buttonStyles({ size: 'md', className: 'sm:px-6' })}>
          <Search className="size-4" aria-hidden="true" />
          Search
        </button>
      </div>

      <div className="mt-4 flex flex-col gap-4 border-t border-ink/10 pt-4 md:flex-row md:items-end md:justify-between">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="project-category"
              className="mb-1.5 block text-[0.64rem] font-extrabold tracking-[0.16em] text-ink-muted uppercase"
            >
              Category
            </label>
            <select
              id="project-category"
              value={selectedCategorySlug}
              onChange={(event) => onCategoryChange(event.target.value || null)}
              className="h-11 w-full min-w-[11rem] rounded-2xl border border-ink/15 bg-canvas/60 px-3.5 text-sm font-semibold text-ink transition hover:border-ink/25 focus:border-accent"
            >
              <option value="">All categories</option>
              {categories.map((category) => (
                <option key={category.id} value={category.slug}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="project-sort"
              className="mb-1.5 block text-[0.64rem] font-extrabold tracking-[0.16em] text-ink-muted uppercase"
            >
              Sort by
            </label>
            <select
              id="project-sort"
              value={state.sort}
              onChange={(event) =>
                onSortChange(event.target.value === 'most-liked' ? 'most-liked' : 'newest')
              }
              className="h-11 w-full min-w-[11rem] rounded-2xl border border-ink/15 bg-canvas/60 px-3.5 text-sm font-semibold text-ink transition hover:border-ink/25 focus:border-accent"
            >
              <option value="newest">Newest first</option>
              <option value="most-liked">Most liked</option>
            </select>
          </div>
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={onReset}
            className={buttonStyles({
              variant: 'ghost',
              size: 'sm',
              className: 'self-start md:self-auto',
            })}
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            Reset filters
          </button>
        )}
      </div>
    </form>
  );
}

export function ProjectFiltersSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="shadow-card rounded-[1.75rem] border border-ink/10 bg-surface p-4 sm:p-5"
    >
      <span className="sr-only">Loading gallery filters…</span>
      <div aria-hidden="true" className="flex flex-col gap-3 sm:flex-row">
        <div className="h-11 flex-1 animate-pulse rounded-full bg-ink/5 motion-reduce:animate-none" />
        <div className="h-11 w-28 animate-pulse rounded-full bg-ink/10 motion-reduce:animate-none" />
      </div>
      <div aria-hidden="true" className="mt-4 flex gap-3 border-t border-ink/10 pt-4">
        <div className="h-11 w-44 animate-pulse rounded-2xl bg-ink/5 motion-reduce:animate-none" />
        <div className="h-11 w-44 animate-pulse rounded-2xl bg-ink/5 motion-reduce:animate-none" />
      </div>
    </div>
  );
}
