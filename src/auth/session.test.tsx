import {act, screen, waitFor} from '@testing-library/react';
import {ApiError} from '../api/client';
import {loggedInAs, loggedOut, problem, requestsTo} from '../test/apiMock';
import {renderApp} from '../test/render';
import {endSession, meQueryKey} from './session';

/** The app on its list page with `mia.k` logged in; `api` can be changed afterwards. */
async function renderLoggedIn() {
  const api = {...loggedInAs({username: 'mia.k'})};
  const router = renderApp('/', {api});
  expect(await screen.findByRole('heading', {level: 1})).toHaveTextContent('Hello mia.k!');
  const {queryClient} = router.options.context;
  return {api, router, queryClient};
}

test.each([
  [true, {loggedOut: true}],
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
  expect(router.state.location.search).toEqual({loggedOut: true});
});
