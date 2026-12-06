import {fireEvent, screen, waitFor} from '@testing-library/react';
import {
  loggedOut,
  networkFailure,
  noTodos,
  problem,
  requestsTo,
  type MockRoute,
  type MockRoutes,
} from '../test/apiMock';
import {findToast, renderApp} from '../test/render';
import {RegisterForm} from './RegisterForm';
import {meQueryKey} from './session';

const mia = {username: 'mia.k'};
const USERNAME_HINT = '3–32 characters: lowercase letters a–z, digits and . _ -';
const PASSWORD_HINT = 'At least 15 characters.';
const TAKEN = 'This username is already taken.';

/** The registration page with no session, and `POST /api/register` answering with `answer`. */
async function renderRegister(answer: MockRoute) {
  const api: MockRoutes = {...loggedOut, ...noTodos, 'POST /api/register': answer};
  const router = renderApp('/register', {api});
  await screen.findByRole('heading', {level: 1, name: 'Create your account!'});
  return router;
}

// The labels start with the required mark, which is hidden from the accessible name.
const usernameField = () => screen.getByRole('textbox', {name: 'Username'});
const passwordField = () => screen.getByLabelText(/Password$/);

function submit(username: string, password: string) {
  fireEvent.change(usernameField(), {target: {value: username}});
  fireEvent.change(passwordField(), {target: {value: password}});
  fireEvent.click(screen.getByRole('button', {name: 'Register'}));
}

const fieldErrors = (errors: {pointer: string; detail: string}[]) => ({
  status: 422,
  body: problem(422, {errors}),
});

test('checks the rules before sending, and keeps the hints visible', async () => {
  await renderRegister({status: 201, body: mia});

  submit('Anna', 'too short');

  await waitFor(() =>
    expect(usernameField()).toHaveAccessibleDescription(
      `Use only lowercase letters a–z, digits and . _ -, starting and ending with a letter or digit. ${USERNAME_HINT}`
    )
  );
  expect(passwordField()).toHaveAccessibleDescription(
    `Use at least 15 characters. ${PASSWORD_HINT}`
  );
  expect(screen.getByText(USERNAME_HINT)).toBeVisible();
  expect(screen.getByText(PASSWORD_HINT)).toBeVisible();
  expect(requestsTo('POST /api/register')).toHaveLength(0);
});

test('sends the username trimmed and the password in NFC, not trimmed', async () => {
  await renderRegister({status: 201, body: mia});

  submit('  mia.k  ', ` ${'e\u0301'.repeat(15)} `);

  await waitFor(() => expect(requestsTo('POST /api/register')).toHaveLength(1));
  expect(requestsTo('POST /api/register')[0].body).toEqual({
    username: 'mia.k',
    password: ` ${'\u00e9'.repeat(15)} `,
  });
});

test('a taken username is shown under the field, with the hint still there', async () => {
  const router = await renderRegister(fieldErrors([{pointer: '#/username', detail: TAKEN}]));

  submit('mia.k', 'correct horse battery');

  await waitFor(() =>
    expect(usernameField()).toHaveAccessibleDescription(`${TAKEN} ${USERNAME_HINT}`)
  );
  expect(usernameField()).toHaveAttribute('aria-invalid', 'true');
  expect(screen.getByText(USERNAME_HINT)).toBeVisible();
  expect(router.state.location.pathname).toBe('/register');
  // Why: as with the form's own errors, the field to correct gets the focus.
  expect(usernameField()).toHaveFocus();
});

test('field errors from the server go under their fields', async () => {
  await renderRegister(
    fieldErrors([
      {pointer: '#/username', detail: 'Use 3 to 32 characters.'},
      {pointer: '#/password', detail: 'Use at most 128 characters.'},
    ])
  );

  submit('mia.k', 'correct horse battery');

  await waitFor(() =>
    expect(passwordField()).toHaveAccessibleDescription(
      `Use at most 128 characters. ${PASSWORD_HINT}`
    )
  );
  expect(usernameField()).toHaveAccessibleDescription(`Use 3 to 32 characters. ${USERNAME_HINT}`);
});

test('too many attempts show their message above the form', async () => {
  await renderRegister({status: 429, body: problem(429)});

  submit('mia.k', 'correct horse battery');

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Too many attempts. Please wait a moment and try again.'
  );
});

test.each<[string, MockRoute, string]>([
  [
    'a 422 without field errors',
    {status: 422, body: problem(422)},
    'Something went wrong. Please try again.',
  ],
  [
    'a 422 for a field the form does not have',
    fieldErrors([{pointer: '#/roles', detail: 'Not allowed.'}]),
    'Something went wrong. Please try again.',
  ],
  ['a server error', {status: 500, body: problem(500)}, 'Something went wrong. Please try again.'],
  [
    'a network failure',
    networkFailure,
    "We couldn't reach Zentask. Check your connection and try again.",
  ],
])('%s shows a toast', async (_, answer, message) => {
  const router = await renderRegister(answer);

  submit('mia.k', 'correct horse battery');

  expect(await findToast()).toHaveTextContent(message);
  expect(router.state.location.pathname).toBe('/register');
});

test('registering logs in and opens the list', async () => {
  const router = await renderRegister({status: 201, body: mia});
  const meRequests = requestsTo('GET /api/me').length;
  // Data of a previous user, left in the cache.
  const {queryClient} = router.options.context;
  queryClient.setQueryData(['todos'], ['a todo of the previous user']);

  submit('mia.k', 'correct horse battery');

  await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  expect(await screen.findByRole('heading', {level: 1})).toHaveTextContent('Hello mia.k!');
  expect(queryClient.getQueryData(meQueryKey)).toEqual(mia);
  expect(queryClient.getQueryData(['todos'])).toBeUndefined();
  expect(requestsTo('GET /api/me')).toHaveLength(meRequests);
});

test('the form is left out of the React Compiler (ADR-027)', () => {
  // See src/forms/reactHookForm.test.tsx: a compiled component calls `_compilerRuntime.c`.
  expect(RegisterForm.toString()).not.toMatch(/_compilerRuntime\.c\)\(\d+\)/);
});

test('a second click while the first submit runs sends nothing more', async () => {
  await renderRegister({status: 429, body: problem(429)});

  submit('mia.k', 'correct horse battery');
  fireEvent.click(screen.getByRole('button', {name: 'Register'}));

  expect(await screen.findByRole('alert')).toBeInTheDocument();
  expect(requestsTo('POST /api/register')).toHaveLength(1);
});

test('the password of a failed attempt is not kept after leaving the page', async () => {
  const router = await renderRegister({status: 429, body: problem(429)});
  submit('mia.k', 'correct horse battery');
  await screen.findByRole('alert');

  fireEvent.click(screen.getByRole('link', {name: 'Log in'}));

  await waitFor(() => expect(router.state.location.pathname).not.toBe('/register'));
  await waitFor(() =>
    expect(router.options.context.queryClient.getMutationCache().getAll()).toHaveLength(0)
  );
});
