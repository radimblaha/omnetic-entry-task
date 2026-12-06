import {fireEvent, screen, waitFor} from '@testing-library/react';
import {
  loggedOut,
  networkFailure,
  problem,
  requestsTo,
  type MockRoute,
  type MockRoutes,
} from '../test/apiMock';
import {findToast, renderApp} from '../test/render';
import {aTodo, todoBackend} from '../test/todos';
import {LoginForm} from './LoginForm';
import {meQueryKey} from './session';

const mia = {username: 'mia.k'};

/**
 * The login page with no session, and `POST /api/login` answering with `login`. After login, the
 * list and the todo `ZEN00001` answer as the API would.
 */
async function renderLogin(login: MockRoute, path = '/login') {
  const api: MockRoutes = {
    ...todoBackend([aTodo()]).routes,
    ...loggedOut,
    'POST /api/login': login,
  };
  const router = renderApp(path, {api});
  await screen.findByRole('heading', {level: 1, name: 'It’s good to have you back!'});
  return router;
}

// The labels start with the required mark, which is hidden from the accessible name.
const usernameField = () => screen.getByRole('textbox', {name: 'Username'});
const passwordField = () => screen.getByLabelText(/Password$/);

function submit(username: string, password: string) {
  fireEvent.change(usernameField(), {target: {value: username}});
  fireEvent.change(passwordField(), {target: {value: password}});
  fireEvent.click(screen.getByRole('button', {name: 'Log in'}));
}

test('an empty form shows "The field is mandatory" under both fields and sends nothing', async () => {
  await renderLogin({status: 200, body: mia});

  fireEvent.click(screen.getByRole('button', {name: 'Log in'}));

  await waitFor(() =>
    expect(usernameField()).toHaveAccessibleDescription('The field is mandatory')
  );
  expect(passwordField()).toHaveAccessibleDescription('The field is mandatory');
  expect(requestsTo('POST /api/login')).toHaveLength(0);
});

test('a username of spaces only is empty', async () => {
  await renderLogin({status: 200, body: mia});

  submit('   ', 'a password of fifteen');

  await waitFor(() =>
    expect(usernameField()).toHaveAccessibleDescription('The field is mandatory')
  );
  expect(requestsTo('POST /api/login')).toHaveLength(0);
});

test('sends the username trimmed and the password in NFC, not trimmed', async () => {
  await renderLogin({status: 200, body: mia});

  // "e" followed by a combining acute accent (NFD), with spaces around it.
  submit('  mia.k  ', ' e\u0301 password ');

  await waitFor(() => expect(requestsTo('POST /api/login')).toHaveLength(1));
  expect(requestsTo('POST /api/login')[0].body).toEqual({
    username: 'mia.k',
    password: ' \u00e9 password ',
  });
});

test('a wrong password shows the generic message above the form, not "logged out"', async () => {
  const router = await renderLogin({status: 401, body: problem(401)});

  submit('mia.k', 'not the password');

  expect(await screen.findByRole('alert')).toHaveTextContent('Incorrect username or password.');
  expect(router.state.location.pathname).toBe('/login');
  expect(screen.queryByText(/logged out/)).not.toBeInTheDocument();
  expect(screen.getByRole('button', {name: 'Log in'})).toBeEnabled();
});

test('too many attempts show their message above the form', async () => {
  await renderLogin({status: 429, body: problem(429)});

  submit('mia.k', 'not the password');

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Too many attempts. Please wait a moment and try again.'
  );
});

test.each<[string, MockRoute, string]>([
  ['a server error', {status: 500, body: problem(500)}, 'Something went wrong. Please try again.'],
  ['a bad request', {status: 400, body: problem(400)}, 'Something went wrong. Please try again.'],
  [
    'a network failure',
    networkFailure,
    "We couldn't reach Zentask. Check your connection and try again.",
  ],
])('%s shows a toast', async (_, answer, message) => {
  const router = await renderLogin(answer);

  submit('mia.k', 'the right password');

  expect(await findToast()).toHaveTextContent(message);
  expect(router.state.location.pathname).toBe('/login');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('the button is disabled while logging in', async () => {
  let answer!: () => void;
  await renderLogin(
    () =>
      new Promise((resolve) => {
        answer = () => resolve({status: 401, body: problem(401)});
      })
  );

  submit('mia.k', 'the right password');

  await waitFor(() => expect(screen.getByRole('button', {name: 'Log in'})).toBeDisabled());
  answer();
  await waitFor(() => expect(screen.getByRole('button', {name: 'Log in'})).toBeEnabled());
});

test('logging in opens the list with the user, without asking for it again', async () => {
  const router = await renderLogin({status: 200, body: mia});
  const meRequests = requestsTo('GET /api/me').length;
  // Data of a previous user, left in the cache.
  const {queryClient} = router.options.context;
  queryClient.setQueryData(['todos'], ['a todo of the previous user']);

  submit('mia.k', 'the right password');

  await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  expect(await screen.findByRole('heading', {level: 1})).toHaveTextContent('Hello mia.k!');
  expect(queryClient.getQueryData(meQueryKey)).toEqual(mia);
  expect(queryClient.getQueryData(['todos'])).toBeUndefined();
  expect(requestsTo('GET /api/me')).toHaveLength(meRequests);
});

test.each([
  ['/todos/ZEN00001', '/todos/ZEN00001'],
  ['/todos/ZEN00001?x=1', '/todos/ZEN00001?x=1'],
  ['//evil.example', '/'],
  ['https://evil.example', '/'],
  ['/.//evil.example', '/'],
  ['/\t/evil.example', '/'],
])('after login with redirect=%j it opens %s', async (target, expected) => {
  const router = await renderLogin(
    {status: 200, body: mia},
    `/login?redirect=${encodeURIComponent(target)}`
  );

  submit('mia.k', 'the right password');

  await waitFor(() => expect(router.state.location.href).toBe(expected));
});

test('the form is left out of the React Compiler (ADR-027)', () => {
  // See src/forms/reactHookForm.test.tsx: a compiled component calls `_compilerRuntime.c`.
  expect(LoginForm.toString()).not.toMatch(/_compilerRuntime\.c\)\(\d+\)/);
});

test('a second click while the first submit runs sends nothing more', async () => {
  await renderLogin({status: 401, body: problem(401)});

  submit('mia.k', 'the right password');
  fireEvent.click(screen.getByRole('button', {name: 'Log in'}));

  expect(await screen.findByRole('alert')).toBeInTheDocument();
  expect(requestsTo('POST /api/login')).toHaveLength(1);
});

test('a new submit removes the message of the previous one, also when it is not sent', async () => {
  await renderLogin({status: 401, body: problem(401)});
  submit('mia.k', 'not the password');
  await screen.findByRole('alert');

  submit('', 'not the password');

  await waitFor(() =>
    expect(usernameField()).toHaveAccessibleDescription('The field is mandatory')
  );
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('the password of a failed attempt is not kept after leaving the page', async () => {
  const router = await renderLogin({status: 401, body: problem(401)});
  submit('mia.k', 'not the password');
  await screen.findByRole('alert');

  fireEvent.click(screen.getByRole('link', {name: 'Register'}));

  await waitFor(() => expect(router.state.location.pathname).not.toBe('/login'));
  await waitFor(() =>
    expect(router.options.context.queryClient.getMutationCache().getAll()).toHaveLength(0)
  );
});
