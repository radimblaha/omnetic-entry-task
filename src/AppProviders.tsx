import {QueryClientProvider, type QueryClient} from '@tanstack/react-query';
import {RouterProvider, type RouterHistory} from '@tanstack/react-router';
import {createQueryClient} from './api/queryClient';
import {endSession} from './auth/session';
import {ToastProvider} from './components/Toast';
import {createAppRouter, type AppRouter} from './router';
import {RefetchErrorToasts} from './todos/RefetchErrorToasts';

/**
 * The query client and the router, wired together: a 401 while a user is logged in ends the
 * session and opens the login page with "You've been logged out" (ADR-018). `history` is for
 * tests; the app uses the browser's.
 */
export function createApp(history?: RouterHistory) {
  // The router needs the client in its context, so it is created second; the client reads it
  // only when a 401 arrives, long after both exist.
  const queryClient = createQueryClient({
    onUnauthorized: () => void endSession(queryClient, router, {loggedOut: true}),
  });
  const router = createAppRouter({queryClient}, history);
  return {queryClient, router};
}

/** The providers around the app: data, error toasts (also for failed refetches), then the pages. */
export function AppProviders({queryClient, router}: {queryClient: QueryClient; router: AppRouter}) {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <RefetchErrorToasts />
        <RouterProvider router={router} />
      </ToastProvider>
    </QueryClientProvider>
  );
}
