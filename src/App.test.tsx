import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { renderApp } from '@/test/render-app';

// Keep app-shell tests deterministic regardless of local credentials in
// .env.local. Connection behavior is covered separately in the unit tests.
vi.mock('@/lib/env', () => ({
  appEnv: null,
  envIssues: ['VITE_SUPABASE_URL is missing.', 'VITE_SUPABASE_ANON_KEY is missing.'],
  isSupabaseConfigured: false,
  supabaseEnv: null,
  supabaseKeyIssue: false,
}));

describe('App shell', () => {
  it('renders the public homepage with clear setup guidance when unconfigured', () => {
    renderApp();

    expect(
      screen.getByRole('heading', { level: 1, name: /a home for the things i build\./i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: /portfolio not connected/i }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /featured projects\./i })).not.toBeInTheDocument();

    const setupBanner = screen.getByRole('complementary', { name: /supabase setup status/i });
    expect(setupBanner).toHaveTextContent(/isn’t configured yet/i);
    expect(within(setupBanner).getByRole('link', { name: /view setup details/i })).toHaveAttribute(
      'href',
      '/about#setup',
    );
    expect(screen.getByText('Setup needed')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toHaveTextContent(
      'Phase 8 of 8 · Testing & deployment',
    );
  });

  it('toggles the mobile navigation and closes it with Escape', () => {
    renderApp();

    const toggle = screen.getByRole('button', { name: /open navigation menu/i });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(document.getElementById('mobile-navigation')).not.toBeInTheDocument();

    fireEvent.click(toggle);

    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(toggle).toHaveAccessibleName(/close navigation menu/i);
    expect(document.getElementById('mobile-navigation')).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(toggle).toHaveAccessibleName(/open navigation menu/i);
    expect(document.getElementById('mobile-navigation')).not.toBeInTheDocument();
  });

  it('navigates between public pages and closes the mobile menu after a link click', async () => {
    renderApp();

    fireEvent.click(screen.getByRole('button', { name: /open navigation menu/i }));
    const mobileNav = screen.getByRole('navigation', { name: 'Mobile' });
    fireEvent.click(within(mobileNav).getByRole('link', { name: 'Projects' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: /explore the work\./i }),
    ).toBeInTheDocument();
    expect(document.getElementById('mobile-navigation')).not.toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: /portfolio not connected/i }),
    ).toBeInTheDocument();

    const primaryNav = screen.getByRole('navigation', { name: 'Primary' });
    fireEvent.click(within(primaryNav).getByRole('link', { name: 'About' }));

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: /a considered home for the work behind the code\./i,
      }),
    ).toBeInTheDocument();
    expect(document.getElementById('setup')).not.toBeNull();
  });

  it('renders a helpful 404 page and returns home', async () => {
    renderApp(['/does-not-exist']);

    expect(
      screen.getByRole('heading', { level: 1, name: /we couldn’t find that page\./i }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: /back to home/i }));

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { level: 1, name: /a home for the things i build\./i }),
      ).toBeInTheDocument();
    });
  });
});
