import {act, fireEvent, screen, waitFor, within} from '@testing-library/react';
import type {Todo} from '../api/types';
import {
  networkFailure,
  problem,
  requestsTo,
  type MockResponse,
  type MockRoute,
} from '../test/apiMock';
import {findToast, renderApp} from '../test/render';
import {aTodo, completed, todoBackend} from '../test/todos';
import {todoQueryKey} from '../todos/queries';

const todo = aTodo({
  key: 'ZEN00002',
  title: 'Call the printer',
  description: 'Ask about the paper.\nAnd the deadline.',
});

/** The detail of `ZEN00002` against a fake API with `todos`; resolves once it is shown. */
async function renderDetail(todos: Todo[] = [todo]) {
  const backend = todoBackend(todos);
  const router = renderApp('/todos/ZEN00002', {api: backend.routes});
  await screen.findByRole('heading', {level: 1, name: todos[0].title});
  return {router, ...backend};
}

/** A promise the test resolves when it wants the API to answer. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return {promise, resolve};
}

test('shows the todo from the API in full, line breaks included', async () => {
  await renderDetail();

  expect(screen.getByText('ZEN00002')).toBeInTheDocument();
  expect(screen.getByText(/Ask about the paper/)).toHaveTextContent(
    'Ask about the paper. And the deadline.'
  );
  expect(screen.getByText(/Ask about the paper/).textContent).toBe(todo.description);
  expect(document.title).toBe('Task ZEN00002 - Zentask');
});

test('says when the todo has no description', async () => {
  await renderDetail([{...todo, description: null}]);

  expect(screen.getByText('No description.')).toBeInTheDocument();
});

test('a todo that does not exist shows the not-found card under the top bar', async () => {
  const {routes} = todoBackend([todo]);
  routes['GET /api/todos/ZEN00009'] = {status: 404, body: problem(404)};
  renderApp('/todos/ZEN00009', {api: routes});

  expect(await screen.findByRole('heading', {level: 1})).toHaveTextContent('Page not found');
  expect(screen.getByRole('button', {name: 'anette.black'})).toBeInTheDocument();
  expect(screen.getByRole('link', {name: 'Back to your tasks'})).toHaveAttribute('href', '/');
  expect(document.title).toBe('Page not found - Zentask');
  expect(screen.queryByRole('region', {name: /^Notifications/})).not.toHaveTextContent(/./);
});

describe('when the todo cannot be loaded', () => {
  // React and the router log the error that the page then shows.
  beforeEach(() => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  test.each<[string, MockRoute, string]>([
    [
      'a network failure',
      networkFailure,
      "We couldn't reach Zentask. Check your connection and try again.",
    ],
    [
      'a server error',
      {status: 500, body: problem(500)},
      'Something went wrong. Please try again.',
    ],
  ])('%s shows a toast and the same text in the card', async (_, answer, message) => {
    const {routes} = todoBackend([todo]);
    routes['GET /api/todos/ZEN00002'] = answer;
    renderApp('/todos/ZEN00002', {api: routes});

    expect(await findToast()).toHaveTextContent(message);
    const main = screen.getByRole('main');
    expect(within(main).getByText(message)).toBeInTheDocument();
    expect(within(main).queryByRole('button')).not.toBeInTheDocument();
  });
});

test('Edit opens the edit page', async () => {
  await renderDetail();

  expect(screen.getByRole('link', {name: 'Edit'})).toHaveAttribute('href', '/todos/ZEN00002/edit');
});

test('the toggle completes the todo through the API, and then says what it will do', async () => {
  await renderDetail();

  fireEvent.click(screen.getByRole('button', {name: 'Mark as completed'}));
  expect(await screen.findByRole('button', {name: 'Mark as incomplete'})).toBeEnabled();
  expect(requestsTo('PATCH /api/todos/ZEN00002')).toEqual([{body: {completed: true}}]);

  fireEvent.click(screen.getByRole('button', {name: 'Mark as incomplete'}));
  expect(await screen.findByRole('button', {name: 'Mark as completed'})).toBeEnabled();
  expect(requestsTo('PATCH /api/todos/ZEN00002')[1]).toEqual({body: {completed: false}});
});

test('while the change runs, the toggle waits, unchanged, and keeps the focus', async () => {
  const {routes} = await renderDetail();
  const answer = deferred<MockResponse>();
  routes['PATCH /api/todos/ZEN00002'] = () => answer.promise;
  const toggle = screen.getByRole('button', {name: 'Mark as completed'});
  toggle.focus();

  fireEvent.click(toggle);

  await waitFor(() => expect(toggle).toHaveAttribute('aria-disabled', 'true'));
  // Why not `disabled`: a disabled button loses the focus, and keyboard users with it their place.
  expect(toggle).toHaveFocus();
  fireEvent.click(toggle);
  expect(requestsTo('PATCH /api/todos/ZEN00002')).toHaveLength(1);

  await act(async () => answer.resolve({status: 200, body: completed(todo)}));
  const done = await screen.findByRole('button', {name: 'Mark as incomplete'});
  expect(done).not.toHaveAttribute('aria-disabled');
  expect(done).toHaveFocus();
});

test('while a delete runs, focus stays on Delete, which waits, also when the delete fails', async () => {
  const {routes} = await renderDetail();
  const answer = deferred<MockResponse>();
  routes['DELETE /api/todos/ZEN00002'] = () => answer.promise;
  const deleteButton = screen.getByRole('button', {name: 'Delete'});
  // As a click does in most browsers; jsdom's click does not move the focus.
  deleteButton.focus();

  fireEvent.click(deleteButton);
  fireEvent.click(
    within(await screen.findByRole('alertdialog')).getByRole('button', {name: 'Delete'})
  );

  // Why: the dialog gives the focus back to Delete. Disabled, it would drop it to the page.
  await waitFor(() => expect(deleteButton).toHaveFocus());
  expect(deleteButton).toHaveAttribute('aria-disabled', 'true');
  fireEvent.click(deleteButton);
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();

  await act(async () => answer.resolve({status: 500, body: problem(500)}));
  expect(await findToast()).toHaveTextContent('Something went wrong. Please try again.');
  expect(deleteButton).toHaveFocus();
  expect(deleteButton).not.toHaveAttribute('aria-disabled');
});

test('a change that fails after the user has left does not move them again', async () => {
  const {router, routes} = await renderDetail();
  const answer = deferred<MockResponse>();
  routes['PATCH /api/todos/ZEN00002'] = () => answer.promise;
  fireEvent.click(screen.getByRole('button', {name: 'Mark as completed'}));
  await act(() => router.navigate({to: '/new'}));

  await act(async () => answer.resolve({status: 404, body: problem(404)}));

  // Why: the toast still reports it, but opening the list belongs to the page that is gone.
  expect(await findToast()).toHaveTextContent('This task no longer exists.');
  expect(router.state.location.pathname).toBe('/new');
});

test('Delete asks first, deletes through the API, then opens the list', async () => {
  const {router} = await renderDetail();
  const {queryClient} = router.options.context;

  fireEvent.click(screen.getByRole('button', {name: 'Delete'}));
  const dialog = await screen.findByRole('alertdialog', {name: 'Delete the task?'});
  expect(router.state.location.pathname).toBe('/todos/ZEN00002');

  fireEvent.click(within(dialog).getByRole('button', {name: 'Delete'}));

  await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  expect(requestsTo('DELETE /api/todos/ZEN00002')).toHaveLength(1);
  expect(await screen.findByText('A fresh start!')).toBeInTheDocument();
  // The deleted todo was not asked for again, and is forgotten once the page has left.
  expect(requestsTo('GET /api/todos/ZEN00002')).toHaveLength(1);
  await waitFor(() => expect(queryClient.getQueryState(todoQueryKey('ZEN00002'))).toBeUndefined());
});

test('a failed delete shows a toast and stays on the detail', async () => {
  const {router, routes} = await renderDetail();
  routes['DELETE /api/todos/ZEN00002'] = {status: 500, body: problem(500)};

  fireEvent.click(screen.getByRole('button', {name: 'Delete'}));
  fireEvent.click(
    within(await screen.findByRole('alertdialog')).getByRole('button', {name: 'Delete'})
  );

  expect(await findToast()).toHaveTextContent('Something went wrong. Please try again.');
  expect(router.state.location.pathname).toBe('/todos/ZEN00002');
});

test('a todo deleted elsewhere: the toast says so and the list opens', async () => {
  const {router, todos} = await renderDetail();
  // Deleted in another tab.
  todos.delete('ZEN00002');

  fireEvent.click(screen.getByRole('button', {name: 'Mark as completed'}));

  expect(await findToast()).toHaveTextContent('This task no longer exists.');
  await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  expect(await screen.findByText('A fresh start!')).toBeInTheDocument();
  expect(requestsTo('GET /api/todos/ZEN00002')).toHaveLength(1);
});

test('a todo deleted elsewhere, found by a refetch in the background, gets the toast', async () => {
  const {router, routes} = await renderDetail();
  routes['GET /api/todos/ZEN00002'] = {status: 404, body: problem(404)};

  await act(() =>
    router.options.context.queryClient.invalidateQueries({queryKey: todoQueryKey('ZEN00002')})
  );

  // Why: the page keeps showing the todo it has; the toast is the only sign it is gone.
  expect(await findToast()).toHaveTextContent('This task no longer exists.');
});
