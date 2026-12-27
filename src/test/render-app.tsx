import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';

import { AppProviders } from '@/contexts/AppProviders';
import { appRoutes } from '@/routes/routes';

/** Renders the full application (providers + real route table) in memory. */
export function renderApp(initialEntries: string[] = ['/']) {
  const router = createMemoryRouter(appRoutes, { initialEntries });

  const utils = render(
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>,
  );

  return { ...utils, router };
}
