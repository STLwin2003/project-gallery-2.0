import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { renderRoute } from '@/test/render-route';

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

describe('AboutPage', () => {
  it('explains the portfolio, setup requirements, and contact links', () => {
    renderRoute(['/about']);

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /a considered home for the work behind the code\./i,
      }),
    ).toBeInTheDocument();
    expect(document.title).toBe('About — ProjectHub');

    expect(
      screen.getByRole('heading', { level: 2, name: /more than a list of links\./i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: /small, deliberate, and dependable\./i }),
    ).toBeInTheDocument();

    const setup = document.getElementById('setup');
    expect(setup).not.toBeNull();
    const setupSection = within(setup as HTMLElement);
    expect(
      setupSection.getByRole('heading', { level: 2, name: /run projecthub locally/i }),
    ).toBeInTheDocument();
    expect(setupSection.getByText(/VITE_SUPABASE_URL/)).toBeInTheDocument();
    expect(setupSection.getByRole('link', { name: /projecthub source/i })).toHaveAttribute(
      'href',
      'https://github.com/STLwin2003/project-gallery',
    );
  });
});
