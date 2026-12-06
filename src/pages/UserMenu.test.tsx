import {act, fireEvent, screen, waitFor} from '@testing-library/react';
import {
  loggedInAs,
  loggedOut,
  networkFailure,
  noTodos,
  problem,
  requestsTo,
  type MockRoute,
  type MockRoutes,
} from '../test/apiMock';
import {findToast, renderApp} from '../test/render';

/**
 * The list page with `mia.k` logged in. `POST /api/logout` answers with `logout`; by default it
 * ends the session, so `GET /api/me` answers 401 afterwards.
 */
async function renderAsMia(logout?: MockRoute) {
  const api: MockRoutes = {...loggedInAs({username: 'mia.k'}), ...noTodos};
  api['POST /api/logout'] =
    logout ??
    (() => {
      Object.assign(api, loggedOut);
      return {status: 204};
    });
  const router = renderApp('/', {api});
  await screen.findByRole('heading', {level: 1, name: 'Hello mia.k!'});
  return router;
}

/** Opens the avatar menu, as the keyboard does (jsdom has no pointer events), and logs out. */
async function logOut() {
  fireEvent.keyDown(screen.getByRole('button', {name: 'mia.k'}), {key: 'Enter'});
  fireEvent.click(await screen.findByRole('menuitem', {name: 'Log out'}));
}

test('the top bar and the greeting show the logged-in user', async () => {
  await renderAsMia();

  expect(screen.getByRole('button', {name: 'mia.k'})).toHaveTextContent('MK');
  expect(screen.getByRole('heading', {level: 1})).toHaveTextContent('Hello mia.k!');
});

test('logging out opens the login page, without the logged-out message or an error', async () => {
  const router = await renderAsMia();

  await logOut();

  await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
  expect(requestsTo('POST /api/logout')).toHaveLength(1);
  expect(router.state.location.search).toEqual({});
  expect(
    await screen.findByRole('heading', {level: 1, name: 'It’s good to have you back!'})
  ).toBeInTheDocument();
  expect(screen.queryByText(/logged out/)).not.toBeInTheDocument();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('after logging out, Back asks for a login again instead of showing the old user', async () => {
  const router = await renderAsMia();
  await act(() => router.navigate({to: '/new'}));
  await logOut();
  await screen.findByRole('heading', {level: 1, name: 'It’s good to have you back!'});

  act(() => router.history.back());

  // The login page replaced the page logged out from, so Back goes to the list. It checked the
  // session again and sent the user to the login page, to come back after.
  await waitFor(() => expect(router.state.location.href).toBe('/login?redirect=%2F'));
  expect(screen.queryByText('mia.k')).not.toBeInTheDocument();
  expect(screen.getByRole('heading', {level: 1})).toHaveTextContent('It’s good to have you back!');
});

test.each<[string, MockRoute, string]>([
  [
    'a network failure',
    networkFailure,
    "We couldn't reach Zentask. Check your connection and try again.",
  ],
  ['a server error', {status: 500, body: problem(500)}, 'Something went wrong. Please try again.'],
])('%s when logging out shows a toast and stays on the page', async (_, answer, message) => {
  const router = await renderAsMia(answer);

  await logOut();

  expect(await findToast()).toHaveTextContent(message);
  expect(router.state.location.pathname).toBe('/');
  expect(screen.getByRole('heading', {level: 1})).toHaveTextContent('Hello mia.k!');
});
