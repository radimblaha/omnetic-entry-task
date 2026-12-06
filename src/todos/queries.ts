// The todos as server state (ADR-005): queries for the pages and their loaders, and mutations that
// keep the cache in step with the API. Changes are not optimistic: the cache changes when the API
// has answered.
import {queryOptions, useMutation, useQueryClient, type QueryClient} from '@tanstack/react-query';
import {useNavigate} from '@tanstack/react-router';
import {useTranslation} from 'react-i18next';
import {api, isApiError, isUnauthorized} from '../api/client';
import {errorToastKey} from '../api/errorToast';
import type {CreateTodoRequest, Todo, UpdateTodoRequest, User} from '../api/types';
import {meQueryKey} from '../auth/session';
import {useToast} from '../components/Toast';

// `['todos', 'list']` is not a prefix of a detail's key, so invalidating the list does not
// refetch a detail, such as the one of a todo just deleted.
export const todoListQueryKey = ['todos', 'list'] as const;
export const todoQueryKey = (key: string) => ['todos', 'detail', key] as const;

// The route loaders fetch the data before a page shows, and the page then reads it with a query.
// Without a `staleTime`, the page's query would find the loader's answer stale at once and fetch
// it a second time. The mutations update the cache themselves, so 10 s is short enough.
//
// Not retried, as the session check is not (ADR-026): the page shows "Loading…" until the loader
// has an answer, and three retries with back-off would keep an error from the user for about
// 7 s. The user reloads instead.
const STALE_TIME = 10_000;

/** All of the user's todos, `GET /api/todos`. */
export const todoListQueryOptions = queryOptions({
  queryKey: todoListQueryKey,
  queryFn: api.listTodos,
  staleTime: STALE_TIME,
  retry: false,
});

/** One todo, `GET /api/todos/{key}`. */
export function todoQueryOptions(key: string) {
  return queryOptions({
    queryKey: todoQueryKey(key),
    queryFn: () => api.getTodo(key),
    staleTime: STALE_TIME,
    retry: false,
  });
}

/**
 * Puts a todo the API returned into the cache: its detail, and its row in the list. A new todo
 * is added to the list; a changed one only replaces its row, so a change that answers after the
 * todo was deleted here does not bring it back.
 */
function cacheTodo(queryClient: QueryClient, todo: Todo, {created}: {created: boolean}) {
  queryClient.setQueryData(todoQueryKey(todo.key), todo);
  queryClient.setQueryData<Todo[]>(todoListQueryKey, (list) => {
    if (!list) return list;
    return created ? [...list, todo] : list.map((item) => (item.key === todo.key ? todo : item));
  });
}

/**
 * Marks the list as out of date after any change, so it is fetched again: refetched at once
 * while it is shown, otherwise when a page needs it next. Not awaited, so the change does not
 * wait for the list.
 */
function refreshList(queryClient: QueryClient) {
  void queryClient.invalidateQueries({queryKey: todoListQueryKey});
}

/**
 * A 404 from a change means the todo is gone, deleted in another tab or by another session
 * (ADR-024): the list is fetched again, and it goes from there.
 */
function refreshListIfGone(queryClient: QueryClient, error: unknown) {
  if (isApiError(error) && error.status === 404) {
    refreshList(queryClient);
  }
}

/**
 * The user a change was started for, so its answer can be dropped when the session has changed
 * meanwhile: after a logout and another user's login on the same page, the previous user's todo
 * would otherwise go into the next user's cache under a key they have too, and a failure would
 * be reported to them. `endSession` and `startSession` clear the cache, but a change still
 * running answers afterwards.
 */
type Started = {username: string | undefined};

const currentUsername = (queryClient: QueryClient) =>
  queryClient.getQueryData<User>(meQueryKey)?.username;

function started(queryClient: QueryClient): Started {
  return {username: currentUsername(queryClient)};
}

function sameSession(queryClient: QueryClient, start: Started | undefined) {
  return start?.username !== undefined && start.username === currentUsername(queryClient);
}

/**
 * What a page reports when a change fails: a toast, a field error. Given to the hook rather than
 * to `mutate`, as `mutate`'s own callbacks run only for the latest call, so a failure of an
 * earlier toggle would go unreported, and only while the page is shown. Navigation is the
 * opposite: it goes into `mutate`'s callbacks, so that a change answering after the user has
 * left does not move them again.
 */
type MutationOptions = {onError?: (error: unknown) => void};

/** `POST /api/todos`. */
export function useCreateTodo({onError}: MutationOptions = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (todo: CreateTodoRequest) => api.createTodo(todo),
    onMutate: () => started(queryClient),
    onSuccess: (todo, _, start) => {
      if (!sameSession(queryClient, start)) return;
      cacheTodo(queryClient, todo, {created: true});
      refreshList(queryClient);
    },
    onError: (error, _, start) => {
      if (!sameSession(queryClient, start)) return;
      onError?.(error);
    },
  });
}

// Keys of their own, so that the list can tell which of its todos are being changed or deleted.
export const updateTodoMutationKey = ['todos', 'update'] as const;
export const deleteTodoMutationKey = ['todos', 'delete'] as const;

/** `PATCH /api/todos/{key}`: only the fields in `changes` change (ADR-031). */
export function useUpdateTodo({onError}: MutationOptions = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: updateTodoMutationKey,
    mutationFn: ({key, changes}: {key: string; changes: UpdateTodoRequest}) =>
      api.updateTodo(key, changes),
    onMutate: () => started(queryClient),
    onSuccess: (todo, _, start) => {
      if (!sameSession(queryClient, start)) return;
      cacheTodo(queryClient, todo, {created: false});
      refreshList(queryClient);
    },
    onError: (error, _, start) => {
      if (!sameSession(queryClient, start)) return;
      refreshListIfGone(queryClient, error);
      onError?.(error);
    },
  });
}

/** `DELETE /api/todos/{key}`, with the key as the variable. */
export function useDeleteTodo({onError}: MutationOptions = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: deleteTodoMutationKey,
    mutationFn: (key: string) => api.deleteTodo(key),
    onMutate: () => started(queryClient),
    onSuccess: (_, key, start) => {
      if (!sameSession(queryClient, start)) return;
      queryClient.setQueryData<Todo[]>(todoListQueryKey, (list) =>
        list?.filter((item) => item.key !== key)
      );
      // A page that still shows the todo removes it once it has left (see `useLeaveTodo`): removed
      // under it, the page's query would fetch it again and get a 404.
      queryClient.removeQueries({queryKey: todoQueryKey(key), exact: true, type: 'inactive'});
      refreshList(queryClient);
    },
    onError: (error, _, start) => {
      if (!sameSession(queryClient, start)) return;
      refreshListIfGone(queryClient, error);
      onError?.(error);
    },
  });
}

/**
 * Leaves the page of a todo that is gone, deleted here or elsewhere, for the list, as the
 * prototype does for a missing todo. The todo is forgotten only once the page has left: removed
 * under the page, its query would fetch it again. Left in the cache, going back to it within the
 * `staleTime` would show it. The navigation passes the unsaved-changes blocker of the edit page:
 * there is nothing left to save.
 */
export function useLeaveTodo() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return async (key: string) => {
    await navigate({to: '/', ignoreBlocker: true});
    queryClient.removeQueries({queryKey: todoQueryKey(key), exact: true});
  };
}

/**
 * The i18n key of the toast for a failed todo request (ADR-026): the todo is gone (404), no more
 * keys are left (409, ADR-013), else the network or the generic message. A 422 lands here only
 * when the form has no field for its errors, so it is the generic message too. The API's own
 * `detail` is never shown: the copy is the frontend's.
 */
export function todoErrorToastKey(
  error: unknown
): 'todo.notFound' | 'todo.keyLimit' | 'error.network' | 'error.generic' {
  if (isApiError(error) && error.status === 404) {
    return 'todo.notFound';
  }
  if (isApiError(error) && error.status === 409) {
    return 'todo.keyLimit';
  }
  return errorToastKey(error);
}

/**
 * Shows the toast for a failed todo request. Not for a 401: the session is over, and the app
 * opens the login page with its own message (ADR-018).
 */
export function useTodoErrorToast() {
  const {t} = useTranslation();
  const {showError} = useToast();
  return (error: unknown) => {
    if (!isUnauthorized(error)) {
      showError(t(todoErrorToastKey(error)));
    }
  };
}
