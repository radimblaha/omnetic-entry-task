import {QueryClient} from '@tanstack/react-query';
import {isApiError} from './client';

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

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {retry: shouldRetry},
    },
  });
}
