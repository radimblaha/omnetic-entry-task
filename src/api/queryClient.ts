import {MutationCache, QueryCache, QueryClient} from '@tanstack/react-query';
import {meQueryKey} from '../auth/session';
import {isApiError, isUnauthorized} from './client';

// TanStack Query's own default for queries.
const MAX_RETRIES = 3;

/**
 * Retry a failed query only when repeating it can help: after a network failure or a 5xx.
 * A 4xx (401, 404, 422, ...) gets the same answer again, so it is not retried.
 */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (isApiError(error) && error.status < 500) {
    return false;
  }
  return failureCount < MAX_RETRIES;
}

type QueryClientOptions = {
  /** Called when a request gets a 401 while a user is logged in: the session is over (ADR-018). */
  onUnauthorized?: () => void;
};

export function createQueryClient({onUnauthorized}: QueryClientOptions = {}) {
  // A 401 means "logged out" only while the app has a user. Without one, it is the answer to a
  // wrong password at login or to the start-up check, which the page handles itself.
  const onError = (error: unknown) => {
    if (isUnauthorized(error) && queryClient.getQueryData(meQueryKey) !== undefined) {
      onUnauthorized?.();
    }
  };
  const queryClient = new QueryClient({
    queryCache: new QueryCache({onError}),
    mutationCache: new MutationCache({onError}),
    defaultOptions: {
      queries: {retry: shouldRetry},
    },
  });
  // The user stays cached until the session ends, also when the login form puts it there with
  // `setQueryData`, which uses these defaults rather than `meQueryOptions` (see there).
  queryClient.setQueryDefaults(meQueryKey, {gcTime: Infinity});
  return queryClient;
}
