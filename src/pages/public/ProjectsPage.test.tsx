import { fireEvent, screen, waitFor } from '@testing-library/react';
import type * as ProjectsServiceModule from '@/services/projects.service';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  PortfolioDataError,
  fetchCategories,
  fetchPublishedProjects,
} from '@/services/projects.service';
import { renderRoute } from '@/test/render-route';
import { makeCategory, makeProjectPage, makeProjectSummary } from '@/test/project-fixtures';
import type { ProjectListParams } from '@/types/project';

vi.mock('@/lib/env', () => ({
  isSupabaseConfigured: true,
  supabaseKeyIssue: false,
  supabaseEnv: { url: 'https://demo.supabase.co', anonKey: 'sb_publishable_demo' },
  appEnv: {
    supabaseUrl: 'https://demo.supabase.co',
    supabaseAnonKey: 'sb_publishable_demo',
    siteUrl: 'http://localhost:5173',
  },
  envIssues: [],
}));

vi.mock('@/lib/supabase', () => ({
  getOptionalSupabaseClient: () => ({}) as never,
}));

vi.mock('@/services/projects.service', async (importOriginal) => {
  const actual = await importOriginal<typeof ProjectsServiceModule>();
  return {
    ...actual,
    fetchPublishedProjects: vi.fn(),
    fetchCategories: vi.fn(),
  };
});

const fetchProjectsMock = vi.mocked(fetchPublishedProjects);
const fetchCategoriesMock = vi.mocked(fetchCategories);

const webApps = makeCategory();
const aiMl = makeCategory({
  id: 'cat-ai',
  name: 'AI & ML',
  slug: 'ai-ml',
  description: 'Machine learning and AI-powered tools.',
});

function lastProjectCall(): ProjectListParams {
  const calls = fetchProjectsMock.mock.calls;
  const last = calls[calls.length - 1];
  if (!last) throw new Error('fetchPublishedProjects was not called');
  return last[1] ?? {};
}

describe('ProjectsPage', () => {
  beforeEach(() => {
    fetchProjectsMock.mockReset();
    fetchCategoriesMock.mockReset();
    fetchCategoriesMock.mockResolvedValue([webApps, aiMl]);
  });

  it('reads filters and page from the URL and renders the matching results', async () => {
    fetchProjectsMock.mockResolvedValue(
      makeProjectPage({
        items: [
          makeProjectSummary({ id: 'p7', slug: 'seventh', title: 'Seventh Project' }),
          makeProjectSummary({ id: 'p8', slug: 'eighth', title: 'Eighth Project' }),
        ],
        total: 8,
        page: 2,
        pageSize: 6,
        totalPages: 2,
      }),
    );

    const { router } = renderRoute(['/projects?q=atlas&category=web-apps&sort=most-liked&page=2']);

    expect(
      screen.getByRole('heading', { level: 1, name: /explore the work\./i }),
    ).toBeInTheDocument();
    expect(document.title).toBe('Projects — ProjectHub');

    expect(
      await screen.findByRole('heading', { level: 3, name: 'Seventh Project' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Eighth Project' })).toBeInTheDocument();

    expect(fetchProjectsMock).toHaveBeenCalledWith(expect.anything(), {
      search: 'atlas',
      categoryId: 'cat-web',
      sort: 'most-liked',
      page: 2,
      pageSize: 6,
    });
    expect(lastProjectCall()).toEqual({
      search: 'atlas',
      categoryId: 'cat-web',
      sort: 'most-liked',
      page: 2,
      pageSize: 6,
    });

    expect(screen.getByLabelText(/search projects by title/i)).toHaveValue('atlas');
    expect(screen.getByLabelText(/^category$/i)).toHaveValue('web-apps');
    expect(screen.getByLabelText(/sort by/i)).toHaveValue('most-liked');
    expect(screen.getByText(/showing 7–8 of 8 projects in web apps/i)).toBeInTheDocument();
    expect(screen.getByText('Page 2 of 2')).toBeInTheDocument();

    const previous = screen.getByRole('link', { name: /previous/i });
    expect(previous).toHaveAttribute('href', '/projects?q=atlas&category=web-apps&sort=most-liked');
    expect(screen.queryByRole('link', { name: /next/i })).not.toBeInTheDocument();
    expect(router.state.location.search).toBe('?q=atlas&category=web-apps&sort=most-liked&page=2');
  });

  it('updates the URL for search, category, sort, and reset while resetting pagination', async () => {
    fetchProjectsMock.mockImplementation((_client, params = {}) => {
      if (params.page === 2) {
        return Promise.resolve(
          makeProjectPage({
            items: [makeProjectSummary({ id: 'p7', slug: 'p7', title: 'Page Two Project' })],
            total: 8,
            page: 2,
            pageSize: 6,
            totalPages: 2,
          }),
        );
      }
      return Promise.resolve(
        makeProjectPage({
          items: [makeProjectSummary({ id: 'p1', slug: 'p1', title: 'Filtered Project' })],
          total: 8,
          page: params.page ?? 1,
          pageSize: 6,
          totalPages: 2,
        }),
      );
    });

    const { router } = renderRoute(['/projects?page=2']);

    expect(
      await screen.findByRole('heading', { level: 3, name: 'Page Two Project' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Page 2 of 2')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/search projects by title/i), {
      target: { value: '  atlas  ' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^search$/i }));

    await waitFor(() => {
      expect(router.state.location.search).toBe('?q=atlas');
    });
    expect(lastProjectCall()).toMatchObject({ search: 'atlas', page: 1 });

    fireEvent.change(screen.getByLabelText(/^category$/i), {
      target: { value: 'web-apps' },
    });

    await waitFor(() => {
      expect(router.state.location.search).toBe('?q=atlas&category=web-apps');
    });
    expect(lastProjectCall()).toMatchObject({ categoryId: 'cat-web', page: 1 });

    fireEvent.change(screen.getByLabelText(/sort by/i), {
      target: { value: 'most-liked' },
    });

    await waitFor(() => {
      expect(router.state.location.search).toBe('?q=atlas&category=web-apps&sort=most-liked');
    });
    expect(lastProjectCall()).toMatchObject({ sort: 'most-liked', page: 1 });

    fireEvent.click(screen.getByRole('button', { name: /reset filters/i }));

    await waitFor(() => {
      expect(router.state.location.search).toBe('');
    });
    expect(lastProjectCall()).toMatchObject({
      search: '',
      categoryId: null,
      sort: 'newest',
      page: 1,
    });
  });

  it('links pagination to shareable URLs and loads the requested page', async () => {
    fetchProjectsMock.mockImplementation((_client, params = {}) => {
      const page = params.page ?? 1;
      return Promise.resolve(
        makeProjectPage({
          items: [
            makeProjectSummary({
              id: `p-${page}`,
              slug: `page-${page}`,
              title: `Project on page ${page}`,
            }),
          ],
          total: 8,
          page,
          pageSize: 6,
          totalPages: 2,
        }),
      );
    });

    const { router } = renderRoute(['/projects?q=atlas']);

    expect(
      await screen.findByRole('heading', { level: 3, name: 'Project on page 1' }),
    ).toBeInTheDocument();

    const next = screen.getByRole('link', { name: /next/i });
    expect(next).toHaveAttribute('href', '/projects?q=atlas&page=2');
    fireEvent.click(next);

    await waitFor(() => {
      expect(router.state.location.search).toBe('?q=atlas&page=2');
    });
    expect(
      await screen.findByRole('heading', { level: 3, name: 'Project on page 2' }),
    ).toBeInTheDocument();
    expect(lastProjectCall()).toMatchObject({ search: 'atlas', page: 2 });
    expect(screen.getByRole('link', { name: /previous/i })).toHaveAttribute(
      'href',
      '/projects?q=atlas',
    );
  });

  it('handles an unknown category without running a misleading unfiltered query', async () => {
    fetchProjectsMock.mockResolvedValue(
      makeProjectPage({
        items: [makeProjectSummary({ id: 'p1', title: 'All Projects Project' })],
        total: 1,
      }),
    );

    const { router } = renderRoute(['/projects?category=missing-category']);

    expect(
      await screen.findByRole('heading', { level: 2, name: /that category isn’t available/i }),
    ).toBeInTheDocument();
    expect(fetchProjectsMock).not.toHaveBeenCalled();

    const resetButtons = screen.getAllByRole('button', { name: /reset filters/i });
    fireEvent.click(resetButtons[0] as HTMLElement);

    await waitFor(() => {
      expect(router.state.location.search).toBe('');
    });
    expect(
      await screen.findByRole('heading', { level: 3, name: 'All Projects Project' }),
    ).toBeInTheDocument();
    expect(lastProjectCall()).toMatchObject({ categoryId: null, page: 1 });
  });

  it('shows an empty state for filters with no matches and lets visitors reset them', async () => {
    fetchProjectsMock.mockImplementation((_client, params = {}) =>
      Promise.resolve(
        params.search
          ? makeProjectPage({ total: 0, page: 1, pageSize: 6, totalPages: 0 })
          : makeProjectPage({
              items: [makeProjectSummary({ id: 'p1', title: 'Visible Project' })],
              total: 1,
              page: 1,
              pageSize: 6,
              totalPages: 1,
            }),
      ),
    );

    const { router } = renderRoute(['/projects?q=nothing-matches']);

    expect(
      await screen.findByRole('heading', { level: 2, name: /no projects match your filters/i }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: /reset filters/i })[0] as HTMLElement);

    await waitFor(() => {
      expect(router.state.location.search).toBe('');
    });
    expect(
      await screen.findByRole('heading', { level: 3, name: 'Visible Project' }),
    ).toBeInTheDocument();
  });

  it('shows a recoverable error state when projects fail to load', async () => {
    fetchProjectsMock.mockRejectedValue(
      new PortfolioDataError('load-failed', 'Portfolio data could not be loaded.'),
    );

    renderRoute(['/projects']);

    expect(
      await screen.findByRole('heading', { level: 2, name: /couldn’t load the gallery/i }),
    ).toBeInTheDocument();

    fetchProjectsMock.mockResolvedValue(
      makeProjectPage({
        items: [makeProjectSummary({ id: 'p1', title: 'Recovered Project' })],
        total: 1,
        page: 1,
        pageSize: 6,
        totalPages: 1,
      }),
    );

    fireEvent.click(screen.getByRole('button', { name: /try again/i }));

    expect(
      await screen.findByRole('heading', { level: 3, name: 'Recovered Project' }),
    ).toBeInTheDocument();
  });

  it('redirects out-of-range pages to the last available page', async () => {
    fetchProjectsMock.mockImplementation((_client, params = {}) => {
      const page = params.page ?? 1;
      if (page > 2) {
        return Promise.resolve(makeProjectPage({ total: 7, page, pageSize: 6, totalPages: 2 }));
      }
      return Promise.resolve(
        makeProjectPage({
          items: [makeProjectSummary({ id: 'p7', title: 'Last Page Project' })],
          total: 7,
          page,
          pageSize: 6,
          totalPages: 2,
        }),
      );
    });

    const { router } = renderRoute(['/projects?page=9']);

    expect(
      await screen.findByRole('heading', { level: 3, name: 'Last Page Project' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/projects');
    expect(router.state.location.search).toBe('?page=2');
    expect(lastProjectCall()).toMatchObject({ page: 2 });
  });

  it('shows a recoverable error state when categories fail to load', async () => {
    fetchCategoriesMock.mockRejectedValue(
      new PortfolioDataError('load-failed', 'Portfolio data could not be loaded.'),
    );
    fetchProjectsMock.mockResolvedValue(
      makeProjectPage({
        items: [makeProjectSummary({ id: 'p1', title: 'Gallery Project' })],
        total: 1,
        page: 1,
        pageSize: 6,
        totalPages: 1,
      }),
    );

    renderRoute(['/projects']);

    expect(
      await screen.findByRole('heading', { level: 2, name: /couldn’t load the gallery filters/i }),
    ).toBeInTheDocument();

    fetchCategoriesMock.mockResolvedValue([webApps]);
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));

    expect(
      await screen.findByRole('heading', { level: 3, name: 'Gallery Project' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/^category$/i)).toHaveDisplayValue('All categories');
  });

  it('shows loading skeletons while filters are still loading', () => {
    fetchCategoriesMock.mockReturnValue(new Promise(() => undefined));
    fetchProjectsMock.mockReturnValue(new Promise(() => undefined));

    renderRoute(['/projects']);

    expect(screen.getByText('Loading gallery filters…')).toBeInTheDocument();
    expect(screen.getByText('Loading projects…')).toBeInTheDocument();
  });
});
