import { useState } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router';

import { AppProviders } from '@/contexts/AppProviders';
import { appRoutes } from '@/routes/routes';

export default function App() {
  const [router] = useState(() => createBrowserRouter(appRoutes));

  return (
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>
  );
}
