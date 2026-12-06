import {getRouteApi} from '@tanstack/react-router';
import type {User} from '../api/types';

const protectedRoute = getRouteApi('/protected');

/**
 * The logged-in user, on the pages behind the login. Read from the route context that the login
 * check filled in, not from a query, so it never fetches: when the session ends and the cache is
 * cleared, the open page does not ask for the user again (see `endSession`).
 */
export function useCurrentUser(): User {
  return protectedRoute.useRouteContext({select: (context) => context.user});
}
