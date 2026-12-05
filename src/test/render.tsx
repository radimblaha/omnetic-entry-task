// Rendering helpers for tests that need the router.
import type {ReactNode} from 'react';
import {render} from '@testing-library/react';
import {QueryClient} from '@tanstack/react-query';
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRouter,
} from '@tanstack/react-router';
import '../i18n/i18n';
import {createAppRouter} from '../router';

/** The whole app at `path`; the returned router tells where it went. */
export function renderApp(path: string) {
  const router = createAppRouter(
    {queryClient: new QueryClient()},
    createMemoryHistory({initialEntries: [path]})
  );
  render(<RouterProvider router={router} />);
  return router;
}

/** One component on a page of its own, for components with links or navigation. */
export async function renderWithRouter(ui: ReactNode) {
  const router = createRouter({
    routeTree: createRootRoute({component: () => ui}),
    history: createMemoryHistory(),
  });
  // Load the page first, so that it renders at once.
  await router.load();
  // The app's router type is registered globally (`router.tsx`); this one has other routes.
  render(<RouterProvider router={router as never} />);
}
