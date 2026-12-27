import { describe, expect, it } from 'vitest';

import {
  buildProjectListSearchParams,
  parseProjectListParams,
  withProjectListChanges,
  type ProjectListUrlState,
} from '@/features/projects/list-params';

describe('parseProjectListParams', () => {
  it('returns safe defaults for empty or invalid values', () => {
    expect(parseProjectListParams(new URLSearchParams())).toEqual({
      search: '',
      category: null,
      sort: 'newest',
      page: 1,
    });

    expect(
      parseProjectListParams(
        new URLSearchParams({
          category: 'Not A Slug',
          sort: 'oldest',
          page: 'abc',
        }),
      ),
    ).toEqual({
      search: '',
      category: null,
      sort: 'newest',
      page: 1,
    });

    expect(
      parseProjectListParams(new URLSearchParams({ category: 'web_apps', page: '0' })),
    ).toEqual({
      search: '',
      category: null,
      sort: 'newest',
      page: 1,
    });
  });

  it('parses valid search, category, sort, and page parameters', () => {
    expect(
      parseProjectListParams(
        new URLSearchParams({
          q: '  atlas notes  ',
          category: 'web-apps',
          sort: 'most-liked',
          page: '3',
        }),
      ),
    ).toEqual({
      search: 'atlas notes',
      category: 'web-apps',
      sort: 'most-liked',
      page: 3,
    });
  });

  it('truncates long search terms and caps the page number', () => {
    const state = parseProjectListParams(
      new URLSearchParams({ q: 'x'.repeat(120), page: '999999' }),
    );

    expect(state.search).toHaveLength(80);
    expect(state.page).toBe(9999);
  });

  it('falls back to page 1 for fractional or negative pages', () => {
    expect(parseProjectListParams(new URLSearchParams({ page: '1.5' })).page).toBe(1);
    expect(parseProjectListParams(new URLSearchParams({ page: '-4' })).page).toBe(1);
  });
});

describe('buildProjectListSearchParams', () => {
  it('omits default values for clean URLs', () => {
    const params = buildProjectListSearchParams({
      search: '',
      category: null,
      sort: 'newest',
      page: 1,
    });

    expect(params.toString()).toBe('');
  });

  it('serializes non-default values with URL encoding', () => {
    const params = buildProjectListSearchParams({
      search: 'atlas notes & more',
      category: 'web-apps',
      sort: 'most-liked',
      page: 4,
    });

    expect(params.get('q')).toBe('atlas notes & more');
    expect(params.get('category')).toBe('web-apps');
    expect(params.get('sort')).toBe('most-liked');
    expect(params.get('page')).toBe('4');
  });
});

describe('withProjectListChanges', () => {
  const base: ProjectListUrlState = {
    search: 'atlas',
    category: 'web-apps',
    sort: 'most-liked',
    page: 3,
  };

  it('resets pagination when search, category, or sort changes', () => {
    expect(withProjectListChanges(base, { search: 'notes' }).get('page')).toBeNull();
    expect(withProjectListChanges(base, { category: 'ai-ml' }).get('page')).toBeNull();
    expect(withProjectListChanges(base, { sort: 'newest' }).get('page')).toBeNull();
  });

  it('preserves pagination when only the page changes', () => {
    const params = withProjectListChanges(base, { page: 2 });

    expect(params.get('page')).toBe('2');
    expect(params.get('q')).toBe('atlas');
    expect(params.get('category')).toBe('web-apps');
    expect(params.get('sort')).toBe('most-liked');
  });

  it('removes cleared filters from the URL', () => {
    const params = withProjectListChanges(base, {
      search: '',
      category: null,
      sort: 'newest',
    });

    expect(params.toString()).toBe('');
  });
});
