import {ApiError} from './client';
import {shouldRetry} from './queryClient';

const apiError = (status: number) => new ApiError({type: 'about:blank', title: '', status});

test.each([400, 401, 404, 409, 422, 429])('does not retry a %i', (status) => {
  expect(shouldRetry(0, apiError(status))).toBe(false);
});

test('retries a 5xx and a network failure up to three times', () => {
  for (const error of [apiError(503), new TypeError('Failed to fetch')]) {
    expect(shouldRetry(0, error)).toBe(true);
    expect(shouldRetry(2, error)).toBe(true);
    expect(shouldRetry(3, error)).toBe(false);
  }
});
