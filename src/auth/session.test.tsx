import {act, screen, waitFor} from '@testing-library/react';
import {ApiError} from '../api/client';
import {loggedInAs, loggedOut, problem, requestsTo} from '../test/apiMock';
import {renderApp} from '../test/render';
import {aTodo, todoBackend} from '../test/todos';
import {endSession, meQueryKey} from './session';

/** The app on its list page with `mia.k` logged in; `api` can be changed afterwards. */
async function renderLoggedIn() {
  // The list, and the todo one test opens, answer as the API would.
  const api = {...todoBackend([aTodo()]).routes, ...loggedInAs({username: 'mia.k'})};
  const router = renderApp('/', {api});
  expect(await screen.findByRole('heading', {level: 1})).toHaveTextContent('Hello mia.k!');
  const {queryClient} = router.options.context;
  return {api, router, queryClient};
}

test.each([
  // After a 401, the login page leads back to the page the user was on (ADR-016).
  [true, {loggedOut: true, redirect: '/'}],
  [false, {}],
])(
  'ending the session (loggedOut: %s) from a page behind the login opens the login page',
  async (loggedOutFlag, search) => {
    const {api, router, queryClient} = await renderLoggedIn();
    const meRequestsBefore = requestsTo('GET /api/me').length;
    Object.assign(api, loggedOut);

    await act(() => endSession(queryClient, router, {loggedOut: loggedOutFlag}));

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    expect(router.state.location.search).toEqual(search);
    expect(screen.getByRole('heading', {level: 1})).toHaveTextContent(
      'It’s good to have you back!'
    );
    if (loggedOutFlag) {
      expect(screen.getByRole('status')).toHaveTextContent(
        "You've been logged out. Please log in again."
      );
    } else {
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
    }
    // The page that was open did not ask for the user again; only the login page checked
    // whether there is a session.
    expect(requestsTo('GET /api/me').length - meRequestsBefore).toBe(1);
    expect(queryClient.getQueryData(meQueryKey)).toBeUndefined();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  }
);

test('a 401 from any request while logged in ends the session with the message', async () => {
  const {api, router, queryClient} = await renderLoggedIn();
  Object.assign(api, loggedOut);

  await act(() =>
    queryClient
      .fetchQuery({
        queryKey: ['todos'],
        queryFn: () => Promise.reject(new ApiError(problem(401))),
        retry: false,
      })
      .catch(() => {})
  );

  await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
  expect(router.state.location.search).toEqual({loggedOut: true, redirect: '/'});
});

test('the login page replaces the page that lost its session, so Back does not repeat the message', async () => {
  const {api, router, queryClient} = await renderLoggedIn();
  await act(() => router.navigate({to: '/todos/$key', params: {key: 'ZEN00001'}, search: {}}));
  Object.assign(api, loggedOut);

  await act(() => endSession(queryClient, router, {loggedOut: true}));
  await waitFor(() =>
    expect(router.state.location.href).toBe('/login?loggedOut=true&redirect=%2Ftodos%2FZEN00001')
  );

  act(() => router.history.back());

  // Back went to the list, which checked the session and opened the login page again, now
  // without the message.
  await waitFor(() => expect(router.state.location.href).toBe('/login?redirect=%2F'));
  expect(screen.queryByText(/logged out/)).not.toBeInTheDocument();
});

test('ending the session passes any unsaved-changes blocker, so it cannot keep the user on a page', async () => {
  const {router, queryClient} = await renderLoggedIn();
  const navigate = jest.spyOn(router, 'navigate');

  await act(() => endSession(queryClient, router, {loggedOut: true}));

  expect(navigate).toHaveBeenCalledWith(expect.objectContaining({ignoreBlocker: true}));
});
