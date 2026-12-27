import { fireEvent, screen, within } from '@testing-library/react';
import type * as ProjectsServiceModule from '@/services/projects.service';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  PortfolioDataError,
  fetchCategories,
  fetchPublishedProjects,
} from '@/services/projects.service';
import { renderRoute } from '@/test/render-route';
import { makeCategory, makeProjectPage, makeProjectSummary } from '@/test/project-fixtures';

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

describe('HomePage', () => {
  beforeEach(() => {
    fetchProjectsMock.mockReset();
    fetchCategoriesMock.mockReset();
  });

  it('presents hero, featured projects, latest projects, categories, and about links', async () => {
    const featured = makeProjectSummary({
      id: 'featured-1',
      slug: 'featured-project',
      title: 'Featured One',
      likesCount: 12,
    });
    const latest = makeProjectSummary({
      id: 'latest-1',
      slug: 'latest-project',
      title: 'Latest One',
      category: makeCategory({ id: 'cat-ai', name: 'AI & ML', slug: 'ai-ml' }),
      likesCount: 1,
    });

    fetchProjectsMock.mockImplementation((_client, params = {}) =>
      Promise.resolve(
        params.featuredOnly
          ? makeProjectPage({ items: [featured], total: 1, pageSize: 3, totalPages: 1 })
          : makeProjectPage({ items: [latest], total: 1, pageSize: 3, totalPages: 1 }),
      ),
    );
    fetchCategoriesMock.mockResolvedValue([makeCategory()]);

    renderRoute(['/']);

    expect(
      screen.getByRole('heading', { level: 1, name: /a home for the things i build\./i }),
    ).toBeInTheDocument();
    expect(document.title).toBe('ProjectHub — A home for the things I build');

    expect(
      await screen.findByRole('heading', { level: 3, name: 'Featured One' }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { level: 3, name: 'Latest One' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('12 likes')).toBeInTheDocument();
    expect(screen.getByLabelText('1 like')).toBeInTheDocument();

    const categoryLink = await screen.findByRole('link', {
      name: /web apps.*full-stack and frontend web applications/i,
    });
    expect(categoryLink).toHaveAttribute('href', '/projects?category=web-apps');

    const aboutSection = document.getElementById('about');
    expect(aboutSection).not.toBeNull();
    const about = within(aboutSection as HTMLElement);
    expect(about.getByRole('link', { name: /github profile/i })).toHaveAttribute(
      'href',
      'https://github.com/STLwin2003',
    );
    expect(about.getByRole('link', { name: /projecthub source/i })).toHaveAttribute(
      'href',
      'https://github.com/STLwin2003/project-gallery',
    );

    expect(screen.getByRole('contentinfo')).toHaveTextContent(
      'Phase 8 of 8 · Testing & deployment',
    );
  });

  it('shows helpful empty states when there is no published content yet', async () => {
    fetchProjectsMock.mockResolvedValue(makeProjectPage());
    fetchCategoriesMock.mockResolvedValue([]);

    renderRoute(['/']);

    expect(
      await screen.findByRole('heading', { level: 2, name: 'No featured projects yet' }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Nothing published yet' }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { level: 2, name: 'No categories yet' }),
    ).toBeInTheDocument();
  });

  it('shows recoverable error states and retries featured projects', async () => {
    const error = new PortfolioDataError('load-failed', 'Portfolio data could not be loaded.');
    fetchProjectsMock.mockRejectedValue(error);
    fetchCategoriesMock.mockRejectedValue(error);

    renderRoute(['/']);

    expect(
      await screen.findByRole('heading', { level: 2, name: /couldn’t load featured projects/i }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { level: 2, name: /couldn’t load the latest projects/i }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { level: 2, name: /couldn’t load categories/i }),
    ).toBeInTheDocument();

    const retryButtons = screen.getAllByRole('button', { name: /try again/i });
    expect(retryButtons).toHaveLength(3);

    fetchProjectsMock.mockImplementation((_client, params = {}) =>
      Promise.resolve(
        params.featuredOnly
          ? makeProjectPage({
              items: [makeProjectSummary({ id: 'recovered', title: 'Recovered Project' })],
              total: 1,
              pageSize: 3,
              totalPages: 1,
            })
          : makeProjectPage(),
      ),
    );

    fireEvent.click(retryButtons[0] as HTMLElement);

    expect(
      await screen.findByRole('heading', { level: 3, name: 'Recovered Project' }),
    ).toBeInTheDocument();
  });
});
