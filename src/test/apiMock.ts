// A fake API for tests: `fetch` answers from a table of routes, so no backend is needed.
import type {Problem, User} from '../api/types';

export type MockResponse = {status: number; body?: unknown};

/**
 * The answer to one route: a response, or a function that returns one (to answer differently
 * over time or to check the request). A function that throws makes `fetch` reject, as it does
 * when the network fails.
 */
export type MockRoute =
  | MockResponse
  | ((init: RequestInit) => MockResponse | Promise<MockResponse>);

/** Routes keyed by method and path, for example `'GET /api/me'`. */
export type MockRoutes = Record<string, MockRoute>;

/** A Problem Details body (ADR-031) for an error status. */
export function problem(status: number, extra: Partial<Problem> = {}): Problem {
  return {type: 'about:blank', title: '', status, ...extra};
}

/** The user the app's tests are logged in as unless they say otherwise: the prototype's. */
export const testUser: User = {username: 'anette.black'};

/** `GET /api/me` answering with a logged-in user. */
export function loggedInAs(user: User = testUser): MockRoutes {
  return {'GET /api/me': {status: 200, body: user}};
}

/**
 * `GET /api/todos` answering with no todos, for tests that open the list without being about it.
 * Not answered by default, so a test does not fetch the list unnoticed.
 */
export const noTodos: MockRoutes = {'GET /api/todos': {status: 200, body: []}};

/** `GET /api/me` answering that there is no session. */
export const loggedOut: MockRoutes = {'GET /api/me': {status: 401, body: problem(401)}};

/** The error `fetch` rejects with when the network fails, as browsers do. */
export function networkFailure(): never {
  throw new TypeError('Failed to fetch');
}

function toResponse({status, body}: MockResponse) {
  const contentType =
    body === undefined ? '' : status >= 400 ? 'application/problem+json' : 'application/json';
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: '',
    headers: {get: (name: string) => (name.toLowerCase() === 'content-type' ? contentType : null)},
    json: async () => body,
  };
}

/**
 * Installs a `fetch` that answers from `routes` and returns it, as a Jest mock. A request to a
 * route that is not in the table rejects with an error that names it. `routes` is read on every
 * request, so a test can change an answer midway.
 */
export function mockApi(routes: MockRoutes) {
  const fetchMock = jest.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const key = `${init.method ?? 'GET'} ${String(input)}`;
    const route = routes[key];
    if (!route) {
      throw new Error(`No mocked response for ${key}`);
    }
    return toResponse(typeof route === 'function' ? await route(init) : route);
  });
  global.fetch = fetchMock as unknown as typeof fetch;
  return fetchMock;
}

/** The requests made so far to `key` (`'POST /api/login'`), with their JSON bodies parsed. */
export function requestsTo(key: string): {body: unknown}[] {
  const calls = (global.fetch as jest.Mock).mock.calls as [string, RequestInit | undefined][];
  return calls
    .filter(([path, init]) => `${init?.method ?? 'GET'} ${path}` === key)
    .map(([, init]) => ({
      body: init?.body === undefined ? undefined : JSON.parse(String(init.body)),
    }));
}
