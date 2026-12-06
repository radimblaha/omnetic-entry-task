import {MutationObserver} from '@tanstack/react-query';
import {meQueryKey} from '../auth/session';
import {ApiError} from './client';
import {createQueryClient, shouldRetry} from './queryClient';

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

/** A query client with a user in the cache, or none, and its `onUnauthorized` callback. */
function setUp({loggedIn}: {loggedIn: boolean}) {
  const onUnauthorized = jest.fn();
  const queryClient = createQueryClient({onUnauthorized});
  if (loggedIn) {
    queryClient.setQueryData(meQueryKey, {username: 'mia.k'});
  }
  return {queryClient, onUnauthorized};
}

function failQuery(queryClient: ReturnType<typeof createQueryClient>, error: unknown) {
  return queryClient
    .fetchQuery({queryKey: ['todos'], queryFn: () => Promise.reject(error), retry: false})
    .catch(() => {});
}

function failMutation(queryClient: ReturnType<typeof createQueryClient>, error: unknown) {
  return new MutationObserver(queryClient, {mutationFn: () => Promise.reject(error)})
    .mutate()
    .catch(() => {});
}

describe.each([
  ['query', failQuery],
  ['mutation', failMutation],
])('a %s that fails', (_, fail) => {
  test('with a 401 while a user is cached ends the session once', async () => {
    const {queryClient, onUnauthorized} = setUp({loggedIn: true});

    await fail(queryClient, apiError(401));

    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  test('with a 401 while no user is cached does not (a wrong password at login)', async () => {
    const {queryClient, onUnauthorized} = setUp({loggedIn: false});

    await fail(queryClient, apiError(401));

    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  test.each([403, 500])('with a %i does not', async (status) => {
    const {queryClient, onUnauthorized} = setUp({loggedIn: true});

    await fail(queryClient, apiError(status));

    expect(onUnauthorized).not.toHaveBeenCalled();
  });
});
