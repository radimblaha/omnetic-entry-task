import {act, fireEvent, screen, waitFor, within} from '@testing-library/react';
import type {Todo} from '../api/types';
import {
  loggedOut,
  networkFailure,
  problem,
  requestsTo,
  type MockResponse,
  type MockRoute,
} from '../test/apiMock';
import {findToast, renderApp} from '../test/render';
import {aTodo, todoBackend} from '../test/todos';
import {TodoForm} from './TodoForm';

const todo = aTodo({
  key: 'ZEN00002',
  title: 'Call the printer',
  description: 'Ask about the paper.',
});

/** `path` against a fake API with `todos`; resolves once the form is shown. */
async function renderForm(path: '/new' | '/todos/ZEN00002/edit', todos: Todo[] = [todo]) {
  const backend = todoBackend(todos);
  const router = renderApp(path, {api: backend.routes});
  await screen.findByRole('heading', {
    level: 1,
    name: path === '/new' ? 'New task' : todo.title,
  });
  return {router, ...backend};
}

// The label starts with the required mark, which is hidden from the accessible name.
const titleField = () => screen.getByRole('textbox', {name: 'Task name'});
const descriptionField = () => screen.getByRole('textbox', {name: 'Description (Optional)'});

function type(field: HTMLElement, value: string) {
  fireEvent.change(field, {target: {value}});
}

const unsavedDialog = () => screen.queryByRole('alertdialog', {name: 'Discard your changes?'});

/** A promise the test resolves when it wants the API to answer. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return {promise, resolve};
}

describe('new task', () => {
  test('creates the task with the values trimmed and no description as null, then opens the list', async () => {
    const {router} = await renderForm('/new', []);

    type(titleField(), '  Buy paper ');
    type(descriptionField(), '   ');
    fireEvent.click(screen.getByRole('button', {name: 'Create task'}));

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(requestsTo('POST /api/todos')).toEqual([
      {body: {title: 'Buy paper', description: null}},
    ]);
    expect(await screen.findByRole('link', {name: 'Buy paper'})).toBeInTheDocument();
    expect(unsavedDialog()).not.toBeInTheDocument();
  });

  test('sends the description trimmed, with its line breaks', async () => {
    await renderForm('/new', []);

    type(titleField(), 'Buy paper');
    type(descriptionField(), '\nA4, 80 g.\nTwo boxes. ');
    fireEvent.click(screen.getByRole('button', {name: 'Create task'}));

    await waitFor(() => expect(requestsTo('POST /api/todos')).toHaveLength(1));
    expect(requestsTo('POST /api/todos')[0].body).toEqual({
      title: 'Buy paper',
      description: 'A4, 80 g.\nTwo boxes.',
    });
  });

  test('checks the rules before sending', async () => {
    await renderForm('/new', []);

    type(descriptionField(), 'a'.repeat(5001));
    fireEvent.click(screen.getByRole('button', {name: 'Create task'}));

    await waitFor(() => expect(titleField()).toHaveAccessibleDescription('The field is mandatory'));
    expect(titleField()).toHaveAttribute('aria-invalid', 'true');
    expect(descriptionField()).toHaveAccessibleDescription('Use at most 5,000 characters.');
    expect(requestsTo('POST /api/todos')).toHaveLength(0);
  });

  test('a field error from the API goes under its field', async () => {
    const {routes, router} = await renderForm('/new', []);
    routes['POST /api/todos'] = {
      status: 422,
      body: problem(422, {errors: [{pointer: '#/title', detail: 'Use a single line.'}]}),
    };

    type(titleField(), 'Buy paper');
    fireEvent.click(screen.getByRole('button', {name: 'Create task'}));

    await waitFor(() => expect(titleField()).toHaveAccessibleDescription('Use a single line.'));
    expect(router.state.location.pathname).toBe('/new');
    // Why: as with the form's own errors, the field to correct gets the focus.
    expect(titleField()).toHaveFocus();
  });

  test.each<[string, MockRoute, string]>([
    [
      'no more keys (409)',
      {status: 409, body: problem(409, {detail: 'all task numbers up to ZEN99999 are used.'})},
      'No more tasks can be created: all task numbers are used.',
    ],
    [
      'a 422 for a field the form does not have',
      {status: 422, body: problem(422, {errors: [{pointer: '#/owner', detail: 'No.'}]})},
      'Something went wrong. Please try again.',
    ],
    [
      'a server error',
      {status: 500, body: problem(500)},
      'Something went wrong. Please try again.',
    ],
    [
      'a network failure',
      networkFailure,
      "We couldn't reach Zentask. Check your connection and try again.",
    ],
  ])('%s shows a toast and keeps the form', async (_, answer, message) => {
    const {routes, router} = await renderForm('/new', []);
    routes['POST /api/todos'] = answer;

    type(titleField(), 'Buy paper');
    fireEvent.click(screen.getByRole('button', {name: 'Create task'}));

    expect(await findToast()).toHaveTextContent(message);
    expect(router.state.location.pathname).toBe('/new');
    expect(titleField()).toHaveValue('Buy paper');
    expect(screen.getByRole('button', {name: 'Create task'})).toBeEnabled();
  });

  test('a second click while the first submit runs sends nothing more', async () => {
    const {routes} = await renderForm('/new', []);
    const answer = deferred<MockResponse>();
    routes['POST /api/todos'] = () => answer.promise;

    type(titleField(), 'Buy paper');
    fireEvent.click(screen.getByRole('button', {name: 'Create task'}));
    fireEvent.click(screen.getByRole('button', {name: 'Create task'}));

    await waitFor(() => expect(screen.getByRole('button', {name: 'Create task'})).toBeDisabled());
    fireEvent.click(screen.getByRole('button', {name: 'Create task'}));
    await act(async () => answer.resolve({status: 201, body: aTodo({title: 'Buy paper'})}));

    expect(requestsTo('POST /api/todos')).toHaveLength(1);
  });

  test('Cancel on an unchanged form opens the list without asking', async () => {
    const {router} = await renderForm('/new', []);

    fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(unsavedDialog()).not.toBeInTheDocument();
  });
});

describe('edit task', () => {
  test('is filled in with the todo, saves title and description, then opens the list', async () => {
    const {router} = await renderForm('/todos/ZEN00002/edit');
    expect(titleField()).toHaveValue('Call the printer');
    expect(descriptionField()).toHaveValue('Ask about the paper.');
    expect(document.title).toBe('Edit task ZEN00002 - Zentask');

    type(titleField(), 'Call the printer again ');
    type(descriptionField(), '');
    fireEvent.click(screen.getByRole('button', {name: 'Save changes'}));

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(requestsTo('PATCH /api/todos/ZEN00002')).toEqual([
      {body: {title: 'Call the printer again', description: null}},
    ]);
    expect(await screen.findByRole('link', {name: 'Call the printer again'})).toBeInTheDocument();
    expect(unsavedDialog()).not.toBeInTheDocument();
  });

  test('a todo that does not exist shows the not-found card', async () => {
    const {routes} = todoBackend([todo]);
    routes['GET /api/todos/ZEN00009'] = {status: 404, body: problem(404)};
    renderApp('/todos/ZEN00009/edit', {api: routes});

    expect(await screen.findByRole('heading', {level: 1})).toHaveTextContent('Page not found');
  });

  test('a todo deleted elsewhere: the toast says so and the list opens, without asking', async () => {
    const {router, todos} = await renderForm('/todos/ZEN00002/edit');
    todos.delete('ZEN00002');

    type(titleField(), 'Call the printer again');
    fireEvent.click(screen.getByRole('button', {name: 'Save changes'}));

    expect(await findToast()).toHaveTextContent('This task no longer exists.');
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(unsavedDialog()).not.toBeInTheDocument();
  });

  test('what the user typed stays when the todo is loaded again', async () => {
    const {router, todos} = await renderForm('/todos/ZEN00002/edit');
    type(titleField(), 'My new title');

    todos.set('ZEN00002', {...todo, title: 'Changed elsewhere'});
    await act(() => router.options.context.queryClient.refetchQueries({queryKey: ['todos']}));

    await waitFor(() =>
      expect(screen.getByRole('heading', {level: 1})).toHaveTextContent('Changed elsewhere')
    );
    expect(titleField()).toHaveValue('My new title');
  });

  test('"Discard changes" on an unchanged form opens the list without asking', async () => {
    const {router} = await renderForm('/todos/ZEN00002/edit');

    fireEvent.click(screen.getByRole('button', {name: 'Discard changes'}));

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(unsavedDialog()).not.toBeInTheDocument();
  });
});

describe('while saving', () => {
  test('leaving the page waits for the answer, without asking', async () => {
    const {routes, router} = await renderForm('/todos/ZEN00002/edit');
    const answer = deferred<MockResponse>();
    routes['PATCH /api/todos/ZEN00002'] = () => answer.promise;
    type(titleField(), 'Call the printer again');
    fireEvent.click(screen.getByRole('button', {name: 'Save changes'}));
    await waitFor(() => expect(requestsTo('PATCH /api/todos/ZEN00002')).toHaveLength(1));

    fireEvent.click(screen.getByRole('link', {name: 'Back'}));

    // Why: "What you changed will be lost" would not be true while the changes are being saved,
    // and the answer is shown on this page (a field error) or opens the list.
    await act(async () => {});
    expect(unsavedDialog()).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/todos/ZEN00002/edit');

    await act(async () =>
      answer.resolve({status: 200, body: {...todo, title: 'Call the printer again'}})
    );
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  });

  test('a save that answers after the user has left does not move them again', async () => {
    const {routes, router} = await renderForm('/todos/ZEN00002/edit');
    const answer = deferred<MockResponse>();
    routes['PATCH /api/todos/ZEN00002'] = () => answer.promise;
    type(titleField(), 'Call the printer again');
    fireEvent.click(screen.getByRole('button', {name: 'Save changes'}));
    await waitFor(() => expect(requestsTo('PATCH /api/todos/ZEN00002')).toHaveLength(1));
    // Left in a way that passes the blocker, and started a new task there.
    await act(() => router.navigate({to: '/new', ignoreBlocker: true}));
    type(titleField(), 'Buy paper');

    await act(async () =>
      answer.resolve({status: 200, body: {...todo, title: 'Call the printer again'}})
    );

    // Why: opening the list after saving belongs to the form that saved. Done from here, it
    // would also pass this form's blocker and lose what the user is typing now.
    expect(router.state.location.pathname).toBe('/new');
    expect(titleField()).toHaveValue('Buy paper');
  });
});

describe('unsaved changes', () => {
  test.each([
    ['"Discard changes"', () => screen.getByRole('button', {name: 'Discard changes'})],
    ['the back arrow', () => screen.getByRole('link', {name: 'Back'})],
  ])('%s asks first; "Keep editing" stays, "Discard" leaves', async (_, control) => {
    const {router} = await renderForm('/todos/ZEN00002/edit');
    type(titleField(), 'Call the printer again');

    fireEvent.click(control());
    const dialog = await screen.findByRole('alertdialog', {name: 'Discard your changes?'});
    expect(dialog).toHaveAccessibleDescription('What you changed will be lost.');

    fireEvent.click(within(dialog).getByRole('button', {name: 'Keep editing'}));
    await waitFor(() => expect(unsavedDialog()).not.toBeInTheDocument());
    expect(router.state.location.pathname).toBe('/todos/ZEN00002/edit');
    expect(titleField()).toHaveValue('Call the printer again');

    fireEvent.click(control());
    fireEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', {name: 'Discard'})
    );
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(requestsTo('PATCH /api/todos/ZEN00002')).toHaveLength(0);
  });

  test('Cancel on a changed new task asks too', async () => {
    const {router} = await renderForm('/new', []);
    type(descriptionField(), 'Two boxes');

    fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));

    expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/new');
  });

  test('a form changed back to its values does not ask', async () => {
    const {router} = await renderForm('/todos/ZEN00002/edit');
    type(titleField(), 'Call the printer again');
    type(titleField(), 'Call the printer');

    fireEvent.click(screen.getByRole('button', {name: 'Discard changes'}));

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(unsavedDialog()).not.toBeInTheDocument();
  });

  test('the browser asks before a reload or closing the tab only while the form is changed', async () => {
    const {router} = await renderForm('/todos/ZEN00002/edit');
    const beforeUnload = () =>
      router.history._getBlockers().map((blocker) => blocker.enableBeforeUnload);

    expect(beforeUnload()).not.toContain(true);
    type(titleField(), 'Call the printer again');
    await waitFor(() => expect(beforeUnload()).toContain(true));
  });

  test('a session that ends while the form is changed opens the login page without asking', async () => {
    const {routes, router} = await renderForm('/todos/ZEN00002/edit');
    routes['PATCH /api/todos/ZEN00002'] = () => {
      Object.assign(routes, loggedOut);
      return {status: 401, body: problem(401)};
    };

    type(titleField(), 'Call the printer again');
    fireEvent.click(screen.getByRole('button', {name: 'Save changes'}));

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    expect(await screen.findByRole('status')).toHaveTextContent('logged out');
    expect(unsavedDialog()).not.toBeInTheDocument();
    expect(screen.queryByRole('region', {name: /^Notifications/})).not.toHaveTextContent(
      /went wrong|reach/
    );
  });

  test('logging out while the form is changed opens the login page without asking', async () => {
    const {routes, router} = await renderForm('/todos/ZEN00002/edit');
    routes['POST /api/logout'] = () => {
      Object.assign(routes, loggedOut);
      return {status: 204};
    };
    type(titleField(), 'Call the printer again');

    fireEvent.keyDown(screen.getByRole('button', {name: 'anette.black'}), {key: 'Enter'});
    fireEvent.click(await screen.findByRole('menuitem', {name: 'Log out'}));

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    expect(unsavedDialog()).not.toBeInTheDocument();
  });
});

test('the form is left out of the React Compiler (ADR-027)', () => {
  // See src/forms/reactHookForm.test.tsx: a compiled component calls `_compilerRuntime.c`.
  expect(TodoForm.toString()).not.toMatch(/_compilerRuntime\.c\)\(\d+\)/);
});
