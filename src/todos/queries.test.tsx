import type {ReactNode} from 'react';
import {act, renderHook} from '@testing-library/react';
import {QueryClientProvider, QueryObserver, type QueryClient} from '@tanstack/react-query';
import {ApiError, NetworkError} from '../api/client';
import {createQueryClient} from '../api/queryClient';
import type {Todo} from '../api/types';
import {meQueryKey} from '../auth/session';
import {
  mockApi,
  problem,
  requestsTo,
  testUser,
  type MockResponse,
  type MockRoutes,
} from '../test/apiMock';
import {aTodo, completed} from '../test/todos';
import {
  todoErrorToastKey,
  todoListQueryKey,
  todoListQueryOptions,
  todoQueryKey,
  todoQueryOptions,
  useCreateTodo,
  useDeleteTodo,
  useUpdateTodo,
} from './queries';

const first = aTodo();
const second = aTodo({key: 'ZEN00002', title: 'Call the printer'});

/**
 * A query client with the list `[first, second]` and the detail of `first` cached, as after
 * visiting both pages, and the API answering from `api`.
 */
function setUp(api: MockRoutes) {
  mockApi(api);
  const queryClient = createQueryClient();
  queryClient.setQueryData(meQueryKey, testUser);
  queryClient.setQueryData(todoListQueryKey, [first, second]);
  queryClient.setQueryData(todoQueryKey(first.key), first);
  const wrapper = ({children}: {children: ReactNode}) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return {queryClient, wrapper};
}

const listOf = (queryClient: ReturnType<typeof createQueryClient>) =>
  queryClient.getQueryData<Todo[]>(todoListQueryKey);
const listIsInvalidated = (queryClient: ReturnType<typeof createQueryClient>) =>
  queryClient.getQueryState(todoListQueryKey)?.isInvalidated;

test('the list and a todo have keys that do not overlap, and stay fresh for 10 s', () => {
  expect(todoListQueryOptions.queryKey).toEqual(['todos', 'list']);
  expect(todoQueryOptions('ZEN00006').queryKey).toEqual(['todos', 'detail', 'ZEN00006']);
  expect(todoListQueryOptions.staleTime).toBe(10_000);
  expect(todoQueryOptions('ZEN00006').staleTime).toBe(10_000);
});

test.each<[string, string, (queryClient: QueryClient) => Promise<unknown>]>([
  ['the list', 'GET /api/todos', (queryClient) => queryClient.query(todoListQueryOptions)],
  [
    'a todo',
    'GET /api/todos/ZEN00001',
    (queryClient) => queryClient.query(todoQueryOptions('ZEN00001')),
  ],
])('%s is not retried when it fails', async (_, route, load) => {
  mockApi({[route]: {status: 500, body: problem(500)}});
  // The app's client, which retries a 5xx three times by default.
  const queryClient = createQueryClient();

  await expect(load(queryClient)).rejects.toThrow();

  // Why: the route loaders fetch with these options, and the page shows "Loading…" until they
  // give up: three retries with back-off would keep the error from the user for about 7 s.
  expect(requestsTo(route)).toHaveLength(1);
});

test('creating a todo adds it to the cached list and caches its detail', async () => {
  const created = aTodo({key: 'ZEN00003', title: 'Buy paper'});
  const {queryClient, wrapper} = setUp({'POST /api/todos': {status: 201, body: created}});
  const {result} = renderHook(() => useCreateTodo(), {wrapper});

  await act(() => result.current.mutateAsync({title: 'Buy paper', description: null}));

  expect(requestsTo('POST /api/todos')[0].body).toEqual({title: 'Buy paper', description: null});
  expect(listOf(queryClient)).toEqual([first, second, created]);
  expect(queryClient.getQueryData(todoQueryKey(created.key))).toEqual(created);
  expect(listIsInvalidated(queryClient)).toBe(true);
});

test('changing a todo replaces it in the cached list and in its detail', async () => {
  const changed = completed(first);
  const {queryClient, wrapper} = setUp({'PATCH /api/todos/ZEN00001': {status: 200, body: changed}});
  const {result} = renderHook(() => useUpdateTodo(), {wrapper});

  await act(() => result.current.mutateAsync({key: first.key, changes: {completed: true}}));

  expect(requestsTo('PATCH /api/todos/ZEN00001')[0].body).toEqual({completed: true});
  expect(listOf(queryClient)).toEqual([changed, second]);
  expect(queryClient.getQueryData(todoQueryKey(first.key))).toEqual(changed);
  expect(listIsInvalidated(queryClient)).toBe(true);
});

test('a change to a todo that is not in the cached list does not add it', async () => {
  const third = aTodo({key: 'ZEN00003'});
  const {queryClient, wrapper} = setUp({'PATCH /api/todos/ZEN00003': {status: 200, body: third}});
  const {result} = renderHook(() => useUpdateTodo(), {wrapper});

  await act(() => result.current.mutateAsync({key: third.key, changes: {title: third.title}}));

  // Why: a change that answers after the todo was deleted here would bring it back to the list.
  expect(listOf(queryClient)).toEqual([first, second]);
});

test('deleting a todo removes it from the cached list and forgets its detail', async () => {
  const {queryClient, wrapper} = setUp({'DELETE /api/todos/ZEN00001': {status: 204}});
  const {result} = renderHook(() => useDeleteTodo(), {wrapper});

  await act(() => result.current.mutateAsync(first.key));

  expect(requestsTo('DELETE /api/todos/ZEN00001')).toHaveLength(1);
  expect(listOf(queryClient)).toEqual([second]);
  expect(queryClient.getQueryState(todoQueryKey(first.key))).toBeUndefined();
  expect(listIsInvalidated(queryClient)).toBe(true);
});

test('the detail of a deleted todo that a page still shows is kept until the page leaves', async () => {
  const {queryClient, wrapper} = setUp({'DELETE /api/todos/ZEN00001': {status: 204}});
  // The detail page observes the query; removing it now would make the page fetch it again.
  const unsubscribe = new QueryObserver(queryClient, todoQueryOptions(first.key)).subscribe(
    () => {}
  );
  const {result} = renderHook(() => useDeleteTodo(), {wrapper});

  await act(() => result.current.mutateAsync(first.key));

  expect(queryClient.getQueryData(todoQueryKey(first.key))).toEqual(first);
  unsubscribe();
});

test('a 404 from a change refetches the list and leaves the cache as it was', async () => {
  const {queryClient, wrapper} = setUp({
    'PATCH /api/todos/ZEN00001': {status: 404, body: problem(404)},
  });
  const {result} = renderHook(() => useUpdateTodo(), {wrapper});

  await act(() =>
    result.current.mutateAsync({key: first.key, changes: {completed: true}}).catch(() => {})
  );

  expect(listIsInvalidated(queryClient)).toBe(true);
  expect(listOf(queryClient)).toEqual([first, second]);
});

test('a 404 from a delete refetches the list', async () => {
  const {queryClient, wrapper} = setUp({
    'DELETE /api/todos/ZEN00001': {status: 404, body: problem(404)},
  });
  const {result} = renderHook(() => useDeleteTodo(), {wrapper});

  await act(() => result.current.mutateAsync(first.key).catch(() => {}));

  expect(listIsInvalidated(queryClient)).toBe(true);
});

const apiError = (status: number) => new ApiError(problem(status));

test.each([
  [apiError(404), 'todo.notFound'],
  [apiError(409), 'todo.keyLimit'],
  [apiError(422), 'error.generic'],
  [apiError(500), 'error.generic'],
  [new NetworkError(new TypeError('Failed to fetch')), 'error.network'],
  [new Error('a bug'), 'error.generic'],
])('the toast for %s says %s', (error, key) => {
  expect(todoErrorToastKey(error)).toBe(key);
});

describe('a change that answers after the session has changed', () => {
  // Another user, logged in on the same page after a logout, has todos with the same keys.
  const eddies = aTodo({title: 'Eddie’s own'});

  test.each<[string, string, MockResponse, (wrapper: Wrapper) => () => Promise<unknown>]>([
    [
      'a create',
      'POST /api/todos',
      {status: 201, body: aTodo({key: 'ZEN00003'})},
      (wrapper) => {
        const {result} = renderHook(() => useCreateTodo(), {wrapper});
        return () => result.current.mutateAsync({title: 'Buy paper', description: null});
      },
    ],
    [
      'a change',
      'PATCH /api/todos/ZEN00001',
      {status: 200, body: completed(first)},
      (wrapper) => {
        const {result} = renderHook(() => useUpdateTodo(), {wrapper});
        return () => result.current.mutateAsync({key: first.key, changes: {completed: true}});
      },
    ],
    [
      'a delete',
      'DELETE /api/todos/ZEN00001',
      {status: 204},
      (wrapper) => {
        const {result} = renderHook(() => useDeleteTodo(), {wrapper});
        return () => result.current.mutateAsync(first.key);
      },
    ],
  ])('%s leaves the next user’s cache alone', async (_, route, response, render) => {
    const answer = deferred();
    const {queryClient, wrapper} = setUp({[route]: () => answer.promise.then(() => response)});
    const start = render(wrapper);

    const done = act(start);
    // Logout, then another user logs in, as `endSession` and `startSession` do.
    queryClient.clear();
    queryClient.setQueryData(meQueryKey, {username: 'eddie.brown'});
    queryClient.setQueryData(todoListQueryKey, [eddies]);
    answer.resolve(undefined);
    await done;

    // Why: the answer is the previous user's todo; cached under the same key, the next user
    // would see it as theirs.
    expect(listOf(queryClient)).toEqual([eddies]);
    expect(queryClient.getQueryData(todoQueryKey(first.key))).toBeUndefined();
    expect(queryClient.getQueryData(todoQueryKey('ZEN00003'))).toBeUndefined();
  });

  test('a failure reports nothing to the next user', async () => {
    const answer = deferred();
    const {queryClient, wrapper} = setUp({
      'PATCH /api/todos/ZEN00001': () =>
        answer.promise.then(() => ({status: 404, body: problem(404)})),
    });
    const onError = jest.fn();
    const {result} = renderHook(() => useUpdateTodo({onError}), {wrapper});

    const done = act(() =>
      result.current.mutateAsync({key: first.key, changes: {completed: true}}).catch(() => {})
    );
    queryClient.clear();
    queryClient.setQueryData(meQueryKey, {username: 'eddie.brown'});
    answer.resolve(undefined);
    await done;

    // Why: "This task no longer exists." would be about a todo the next user never had.
    expect(onError).not.toHaveBeenCalled();
  });
});

type Wrapper = ReturnType<typeof setUp>['wrapper'];

/** A promise the test resolves when it wants the API to answer. */
function deferred() {
  let resolve!: (value: undefined) => void;
  const promise = new Promise<undefined>((done) => {
    resolve = done;
  });
  return {promise, resolve};
}
