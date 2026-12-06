import {act, fireEvent, screen, waitFor} from '@testing-library/react';
import {
  loggedInAs,
  loggedOut,
  networkFailure,
  noTodos,
  problem,
  requestsTo,
  type MockRoutes,
} from './test/apiMock';
import {renderApp} from './test/render';
import {prototypeTodos, todoBackend} from './test/todos';

const loggedOutMessage = "You've been logged out. Please log in again.";

/** The prototype's todos behind the fake API; `ZEN99999` does not exist. */
function withTodos(): MockRoutes {
  const {routes} = todoBackend(prototypeTodos);
  routes['GET /api/todos/ZEN99999'] = {status: 404, body: problem(404)};
  return routes;
}

test.each([
  ['/login', 'It’s good to have you back!', 'Log in - Zentask', loggedOut],
  ['/register', 'Create your account!', 'Register - Zentask', loggedOut],
  ['/', 'Hello anette.black!', 'Tasks - Zentask', withTodos()],
  ['/new', 'New task', 'New task - Zentask', withTodos()],
  ['/todos/ZEN00001', 'Meeting with the contributors', 'Task ZEN00001 - Zentask', withTodos()],
  [
    '/todos/ZEN00001/edit',
    'Meeting with the contributors',
    'Edit task ZEN00001 - Zentask',
    withTodos(),
  ],
  ['/todos/ZEN99999', 'Page not found', 'Page not found - Zentask', withTodos()],
  ['/no-such-page', 'Page not found', 'Page not found - Zentask', loggedOut],
])('%s shows "%s" titled "%s"', async (path, heading, title, api) => {
  renderApp(path, {api});
  expect(await screen.findByRole('heading', {level: 1})).toHaveTextContent(heading);
  expect(document.title).toBe(title);
});

describe('without a session', () => {
  test('the list opens the login page, without the logged-out message', async () => {
    const router = renderApp('/', {api: loggedOut});

    expect(await screen.findByRole('heading', {level: 1})).toHaveTextContent(
      'It’s good to have you back!'
    );
    expect(router.state.location.pathname).toBe('/login');
    expect(screen.queryByText(loggedOutMessage)).not.toBeInTheDocument();
  });

  test('a page behind the login opens the login page, which remembers it', async () => {
    const router = renderApp('/todos/ZEN00001', {api: loggedOut});

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    expect(router.state.location.search).toEqual({redirect: '/todos/ZEN00001'});
    expect(router.state.location.href).toBe('/login?redirect=%2Ftodos%2FZEN00001');
  });

  test('the login page shows the logged-out message when asked to', async () => {
    renderApp('/login?loggedOut=true', {api: loggedOut});

    expect(await screen.findByRole('status')).toHaveTextContent(loggedOutMessage);
  });

  test('the login page ignores search parameters that are not valid', async () => {
    const router = renderApp('/login?loggedOut=yes&redirect=5&x=1', {api: loggedOut});

    await screen.findByRole('heading', {level: 1});
    expect(router.state.matches.at(-1)?.search).toMatchObject({
      loggedOut: undefined,
      redirect: undefined,
    });
    expect(screen.queryByText(loggedOutMessage)).not.toBeInTheDocument();
  });
});

describe('with a session', () => {
  test.each(['/login', '/register'])('%s opens the list', async (path) => {
    const router = renderApp(path);

    expect(await screen.findByRole('heading', {level: 1})).toHaveTextContent('Hello anette.black!');
    expect(router.state.location.pathname).toBe('/');
  });

  test('pages behind the login ask for the user once', async () => {
    const router = renderApp('/');
    await screen.findByRole('heading', {level: 1, name: 'Hello anette.black!'});

    await act(() => router.navigate({to: '/new'}));
    await screen.findByRole('heading', {level: 1, name: 'New task'});

    expect(requestsTo('GET /api/me')).toHaveLength(1);
  });
});

describe('when the API cannot be reached at start', () => {
  const unreachable = "We couldn't reach Zentask. Check your connection and try again.";

  // React and the router log the error that the start-up page then shows.
  beforeEach(() => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  test.each<[string, MockRoutes['x']]>([
    ['a 500', {status: 500, body: problem(500)}],
    ['a network failure', networkFailure],
  ])('%s shows the start-up error page; "Try again" opens the app', async (_, failure) => {
    const api: MockRoutes = {'GET /api/me': failure, ...noTodos};
    renderApp('/', {api});

    expect(await screen.findByRole('alert')).toHaveTextContent(unreachable);

    Object.assign(api, loggedInAs());
    fireEvent.click(screen.getByRole('button', {name: 'Try again'}));

    expect(await screen.findByRole('heading', {level: 1})).toHaveTextContent('Hello anette.black!');
    expect(screen.queryByText(unreachable)).not.toBeInTheDocument();
  });

  test.each<[string, MockRoutes['x']]>([
    ['a 403', {status: 403, body: problem(403)}],
    // A bug, not the network: the API answers, but the page cannot show the answer.
    ['an answer the page cannot show', {status: 200, body: null}],
  ])('%s shows the start-up page with the generic message', async (_, answer) => {
    renderApp('/', {api: {'GET /api/me': answer}});

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Something went wrong. Please try again.'
    );
    expect(screen.queryByText(unreachable)).not.toBeInTheDocument();
  });

  test.each(['/', '/login', '/register'])(
    '%s shows a loading state while the session is checked',
    async (path) => {
      renderApp(path, {api: {'GET /api/me': () => new Promise(() => {})}});

      expect(await screen.findByRole('status', {}, {timeout: 3000})).toHaveTextContent('Loading…');
    }
  );
});
