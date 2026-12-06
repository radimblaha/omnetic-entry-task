// The logged-in user and the end of a session (ADR-018).
import {queryOptions, type QueryClient} from '@tanstack/react-query';
import {api} from '../api/client';
import type {User} from '../api/types';
import type {AppRouter} from '../router';

export const meQueryKey = ['me'] as const;

/**
 * The logged-in user, `GET /api/me`, asked once per session and kept until it ends: the username
 * does not change while the session lasts. Never garbage collected (`gcTime`): no component
 * observes it, as the pages read the user from the route context, so the browser default of 5
 * minutes would drop it, and the global 401 handler, which acts only while a user is cached,
 * would stop working. `createQueryClient` sets the same for a user put into the cache directly.
 * Not retried: a 401 is the answer, and after a network failure or a 5xx the user should see
 * the start-up error page at once rather than wait for three retries.
 */
export const meQueryOptions = queryOptions({
  queryKey: meQueryKey,
  queryFn: api.me,
  staleTime: Infinity,
  gcTime: Infinity,
  retry: false,
});

/**
 * Starts a session in the app after login or registration: forgets everything cached before, so
 * nothing of a previous user survives, and caches the new user, so the pages behind the login do
 * not ask the API for it again.
 */
export function startSession(queryClient: QueryClient, user: User) {
  queryClient.clear();
  queryClient.setQueryData(meQueryKey, user);
}

/**
 * Ends the session in the app after logout or a 401: opens the login page, with "You've been
 * logged out" when `loggedOut` is set, and forgets every cached answer.
 *
 * The login page replaces the page in the history, so Back does not show the message again for
 * a page the user has just left. After a 401, the user did not choose to leave, so the login page
 * leads back to that page (ADR-016). After a logout it opens the list, as the next login may well
 * be someone else's.
 *
 * The order matters. The user is removed first, at once: the global 401 handler acts only while
 * a user is cached, so further 401s do nothing, and the login page's "already logged in" check
 * would otherwise send the user straight back. The pages read the user from the route context,
 * not from a query, so removing it does not make the open page fetch it again. The rest of the
 * cache is cleared only after the navigation, when the old page is gone.
 *
 * The navigation passes any blocker: asking "Discard your changes?" makes no sense when the
 * changes can no longer be saved, and "Keep editing" would leave a logged-out user on the form.
 */
export async function endSession(
  queryClient: QueryClient,
  router: AppRouter,
  {loggedOut}: {loggedOut: boolean}
): Promise<void> {
  queryClient.removeQueries({queryKey: meQueryKey, exact: true});
  const {href} = router.state.location;
  await router.navigate({
    to: '/login',
    search: loggedOut ? {loggedOut: true, redirect: href} : {},
    replace: true,
    // The session is over either way: an unsaved-changes dialog must not keep the page open.
    ignoreBlocker: true,
  });
  queryClient.clear();
}
