import {isApiError} from './client';

/**
 * The i18n key of the toast for a failed request that the page does not handle itself (ADR-026):
 * an error response from the API, or no response at all (`fetch` rejected).
 */
export function errorToastKey(error: unknown): 'error.generic' | 'error.network' {
  return isApiError(error) ? 'error.generic' : 'error.network';
}
