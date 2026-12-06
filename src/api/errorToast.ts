import {isNetworkError} from './client';

/**
 * The i18n key of the toast for a failed request that the page does not handle itself (ADR-026):
 * "couldn't reach" when there was no response at all, "something went wrong" for anything else.
 */
export function errorToastKey(error: unknown): 'error.generic' | 'error.network' {
  return isNetworkError(error) ? 'error.network' : 'error.generic';
}
