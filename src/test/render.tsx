// Rendering helpers for tests that need the router.
import type {ReactNode} from 'react';
import {render, screen, within} from '@testing-library/react';
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRouter,
} from '@tanstack/react-router';
import '../i18n/i18n';
import {AppProviders, createApp} from '../AppProviders';
import {loggedInAs, mockApi, type MockRoutes} from './apiMock';

/**
 * The whole app at `path`, against a fake API (`api`, see `mockApi`); by default the test user
 * is logged in, has no todos, and nothing else answers. The returned router tells where it went;
 * its context has the query client. Failed queries are not retried, so errors show at once.
 */
export function renderApp(path: string, {api = loggedInAs()}: {api?: MockRoutes} = {}) {
  // Added to `api` itself, not to a copy: tests change `api` midway.
  api['GET /api/todos'] ??= {status: 200, body: []};
  mockApi(api);
  const {queryClient, router} = createApp(createMemoryHistory({initialEntries: [path]}));
  queryClient.setDefaultOptions({queries: {retry: false}});
  render(<AppProviders queryClient={queryClient} router={router} />);
  return router;
}

/**
 * The error toast, found in the notifications region: Radix also copies its text into a hidden
 * live region, and a page can have list items of its own.
 */
export function findToast() {
  return within(screen.getByRole('region', {name: /^Notifications/})).findByRole('listitem');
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
