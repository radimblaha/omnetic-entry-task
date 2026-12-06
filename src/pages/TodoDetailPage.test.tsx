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
  beforeEach(() => jest.spyOn(console, 'error').mockImplementation(() => {}));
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

test('while the change runs, the toggle is disabled and unchanged', async () => {
  const {routes} = await renderDetail();
  const answer = deferred<MockResponse>();
  routes['PATCH /api/todos/ZEN00002'] = () => answer.promise;

  fireEvent.click(screen.getByRole('button', {name: 'Mark as completed'}));

  await waitFor(() =>
    expect(screen.getByRole('button', {name: 'Mark as completed'})).toBeDisabled()
  );
  await act(async () => answer.resolve({status: 200, body: completed(todo)}));
  expect(await screen.findByRole('button', {name: 'Mark as incomplete'})).toBeEnabled();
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
