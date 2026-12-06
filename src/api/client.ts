// The API client: JSON over `fetch`, with the session cookie, errors as `ApiError` (ADR-031).
import {getFieldErrors, parseProblem} from './problem';
import type {Credentials, CreateTodoRequest, Problem, Todo, UpdateTodoRequest, User} from './types';

/** An error response of the API. A request that got no response is a `NetworkError`. */
export class ApiError extends Error {
  readonly status: number;
  readonly problem: Problem;
  /** `{field: message}` from a 422's `errors`; empty for other problems. */
  readonly fieldErrors: Record<string, string>;

  constructor(problem: Problem) {
    super(problem.detail ?? (problem.title || `HTTP ${problem.status}`));
    this.name = 'ApiError';
    this.status = problem.status;
    this.problem = problem;
    this.fieldErrors = getFieldErrors(problem);
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

/**
 * A request that got no response: `fetch` rejected (offline, the server unreachable, CORS). Its
 * own class, so that it is not mistaken for any other error, such as a bug that throws a
 * `TypeError` too. The original error is the `cause`.
 */
export class NetworkError extends Error {
  constructor(cause: unknown) {
    super('The request got no response.', {cause});
    this.name = 'NetworkError';
  }
}

export function isNetworkError(error: unknown): error is NetworkError {
  return error instanceof NetworkError;
}

/** The session is missing or over (ADR-018). Callers decide what a 401 means where they are. */
export function isUnauthorized(error: unknown): boolean {
  return isApiError(error) && error.status === 401;
}

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE';

async function readJson(response: Response): Promise<unknown> {
  const contentType = response.headers.get('Content-Type') ?? '';
  if (!contentType.includes('json')) {
    return null;
  }
  try {
    return await response.json();
  } catch {
    return null;
  }
}

export async function request<T>(method: Method, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = {Accept: 'application/json, application/problem+json'};
  const init: RequestInit = {method, headers, credentials: 'same-origin'};
  if (body !== undefined) {
    // Only a request with a body has a type; the API rejects a body that is not JSON (ADR-031).
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }

  let response: Response;
  try {
    response = await fetch(`/api${path}`, init);
  } catch (error) {
    throw new NetworkError(error);
  }
  if (!response.ok) {
    const problemBody = await readJson(response);
    throw new ApiError(parseProblem(problemBody, response.status, response.statusText));
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

const todoPath = (key: string) => `/todos/${encodeURIComponent(key)}`;

/** The endpoints of ADR-031. */
export const api = {
  register: (credentials: Credentials) => request<User>('POST', '/register', credentials),
  login: (credentials: Credentials) => request<User>('POST', '/login', credentials),
  logout: () => request<void>('POST', '/logout'),
  me: () => request<User>('GET', '/me'),
  listTodos: () => request<Todo[]>('GET', '/todos'),
  createTodo: (todo: CreateTodoRequest) => request<Todo>('POST', '/todos', todo),
  getTodo: (key: string) => request<Todo>('GET', todoPath(key)),
  updateTodo: (key: string, changes: UpdateTodoRequest) =>
    request<Todo>('PATCH', todoPath(key), changes),
  deleteTodo: (key: string) => request<void>('DELETE', todoPath(key)),
};
