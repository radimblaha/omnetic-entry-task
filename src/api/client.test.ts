import {ApiError, api, isApiError, isNetworkError, isUnauthorized} from './client';

// jsdom has no `fetch`; each test gives it the response it needs.
const fetchMock = jest.fn();
global.fetch = fetchMock;

function respond(status: number, body?: unknown, contentType = 'application/json') {
  fetchMock.mockResolvedValueOnce({
    ok: status >= 200 && status < 300,
    status,
    statusText: '',
    headers: {get: (name: string) => (name === 'Content-Type' ? contentType : null)},
    json: async () => body,
  });
}

function sentInit(): RequestInit & {headers: Record<string, string>} {
  return fetchMock.mock.calls[0][1];
}

beforeEach(() => fetchMock.mockReset());

test('sends a body as JSON with the session cookie', async () => {
  const todo = {key: 'ZEN00001', title: 'Buy milk'};
  respond(201, todo);

  await expect(api.createTodo({title: 'Buy milk'})).resolves.toEqual(todo);

  expect(fetchMock.mock.calls[0][0]).toBe('/api/todos');
  expect(sentInit()).toMatchObject({
    method: 'POST',
    credentials: 'same-origin',
    body: '{"title":"Buy milk"}',
    headers: {'Content-Type': 'application/json'},
  });
});

test('sends no Content-Type without a body, and reads a 204 as no data', async () => {
  respond(204, undefined, '');

  await expect(api.logout()).resolves.toBeUndefined();

  expect(sentInit().headers).not.toHaveProperty('Content-Type');
  expect(sentInit().body).toBeUndefined();
});

test('puts the todo key into the path', async () => {
  respond(204, undefined, '');

  await api.deleteTodo('ZEN00006');

  expect(fetchMock.mock.calls[0][0]).toBe('/api/todos/ZEN00006');
});

test('throws an ApiError with the field errors of a problem', async () => {
  respond(
    422,
    {
      type: 'about:blank',
      title: 'Unprocessable Content',
      status: 422,
      errors: [{detail: 'This username is taken.', pointer: '#/username'}],
    },
    'application/problem+json'
  );

  const error = await api.register({username: 'anette', password: 'secret'}).catch((e) => e);

  expect(error).toBeInstanceOf(ApiError);
  expect(error.status).toBe(422);
  expect(error.fieldErrors).toEqual({username: 'This username is taken.'});
});

test('throws an ApiError for an error response that is not JSON', async () => {
  respond(502, undefined, 'text/html');

  const error = await api.listTodos().catch((e) => e);

  expect(error).toBeInstanceOf(ApiError);
  expect(error.status).toBe(502);
  expect(isUnauthorized(error)).toBe(false);
});

test('tells a 401 apart', async () => {
  respond(401, {title: 'Unauthorized', status: 401}, 'application/problem+json');

  const error = await api.me().catch((e) => e);

  expect(isUnauthorized(error)).toBe(true);
});

test('a request that gets no response throws a NetworkError, not an ApiError', async () => {
  const failure = new TypeError('Failed to fetch');
  fetchMock.mockRejectedValueOnce(failure);

  const error = await api.me().catch((e) => e);

  expect(isNetworkError(error)).toBe(true);
  expect(isApiError(error)).toBe(false);
  expect(error.cause).toBe(failure);
  expect(isNetworkError(new TypeError('x is undefined'))).toBe(false);
});
