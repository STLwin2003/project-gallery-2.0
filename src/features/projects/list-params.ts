import type { ProjectSort } from '@/types/project';

export const PROJECTS_PAGE_SIZE = 6;
const MAX_SEARCH_LENGTH = 80;
const MAX_PAGE = 9999;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export interface ProjectListUrlState {
  search: string;
  category: string | null;
  sort: ProjectSort;
  page: number;
}

function parsePage(value: string | null): number {
  if (!value) return 1;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) return 1;
  return Math.min(parsed, MAX_PAGE);
}

/** Parses and validates gallery URL params, falling back to safe defaults. */
export function parseProjectListParams(searchParams: URLSearchParams): ProjectListUrlState {
  const rawSearch = searchParams.get('q')?.trim() ?? '';
  const search = rawSearch.slice(0, MAX_SEARCH_LENGTH);
  const rawCategory = searchParams.get('category')?.trim() ?? '';
  const category = rawCategory.length <= 60 && SLUG_PATTERN.test(rawCategory) ? rawCategory : null;
  const sort: ProjectSort = searchParams.get('sort') === 'most-liked' ? 'most-liked' : 'newest';

  return {
    search,
    category,
    sort,
    page: parsePage(searchParams.get('page')),
  };
}

/** Serializes gallery state, omitting default values for clean shareable URLs. */
export function buildProjectListSearchParams(state: ProjectListUrlState): URLSearchParams {
  const params = new URLSearchParams();
  if (state.search) params.set('q', state.search);
  if (state.category) params.set('category', state.category);
  if (state.sort !== 'newest') params.set('sort', state.sort);
  if (state.page > 1) params.set('page', String(state.page));
  return params;
}

/**
 * Applies filter/search/sort changes and resets pagination to page 1 unless a
 * page change is explicitly requested.
 */
export function withProjectListChanges(
  current: ProjectListUrlState,
  changes: Partial<ProjectListUrlState>,
): URLSearchParams {
  const next: ProjectListUrlState = { ...current, ...changes };
  const changesFilterOrSort =
    changes.search !== undefined || changes.category !== undefined || changes.sort !== undefined;

  if (changes.page === undefined && changesFilterOrSort) {
    next.page = 1;
  }

  return buildProjectListSearchParams(next);
}
