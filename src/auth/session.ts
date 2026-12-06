// The logged-in user and the end of a session (ADR-018).
import {queryOptions, type QueryClient} from '@tanstack/react-query';
import {api} from '../api/client';
import type {AppRouter} from '../router';

export const meQueryKey = ['me'] as const;

/**
 * The logged-in user, `GET /api/me`. Asked once and kept: the username does not change while the
 * session lasts. Not retried: a 401 is the answer, and after a network failure or a 5xx the
 * user should see the start-up error page at once rather than wait for three retries.
 */
export const meQueryOptions = queryOptions({
  queryKey: meQueryKey,
  queryFn: api.me,
  staleTime: Infinity,
  retry: false,
});

/**
 * Ends the session in the app after logout or a 401: opens the login page, with "You've been
 * logged out" when `loggedOut` is set, and forgets every cached answer.
 *
 * The order matters. The user is removed first, at once: the global 401 handler acts only while
 * a user is cached, so further 401s do nothing, and the login page's "already logged in" check
 * would otherwise send the user straight back. The pages read the user from the route context,
 * not from a query, so removing it does not make the open page fetch it again. The rest of the
 * cache is cleared only after the navigation, when the old page is gone.
 */
export async function endSession(
  queryClient: QueryClient,
  router: AppRouter,
  {loggedOut}: {loggedOut: boolean}
): Promise<void> {
  queryClient.removeQueries({queryKey: meQueryKey, exact: true});
  await router.navigate({to: '/login', search: loggedOut ? {loggedOut: true} : {}});
  queryClient.clear();
}
