// Reading Problem Details (RFC 9457, https://www.rfc-editor.org/rfc/rfc9457.html) from an error
// response. Pure functions, so they can be tested without a server.
import type {Problem, ProblemFieldError} from './types';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFieldError(value: unknown): value is ProblemFieldError {
  return isRecord(value) && typeof value.detail === 'string' && typeof value.pointer === 'string';
}

/**
 * Builds a `Problem` from a parsed response body, or from the status alone when the body is not
 * a problem (for example an HTML error page from a proxy).
 *
 * The HTTP status wins over the body's `status`, which RFC 9457 calls "only advisory". Members of
 * the wrong type are ignored, as the RFC requires ("the member MUST be ignored"); a missing `type`
 * "is assumed to be "about:blank"".
 */
export function parseProblem(body: unknown, status: number, statusText = ''): Problem {
  const problem: Problem = {type: 'about:blank', title: statusText, status};
  if (!isRecord(body)) {
    return problem;
  }
  if (typeof body.type === 'string') {
    problem.type = body.type;
  }
  if (typeof body.title === 'string') {
    problem.title = body.title;
  }
  if (typeof body.detail === 'string') {
    problem.detail = body.detail;
  }
  if (Array.isArray(body.errors)) {
    problem.errors = body.errors.filter(isFieldError);
  }
  return problem;
}

/**
 * Turns a JSON Pointer to a field of the request body into a field name: `#/username` becomes
 * `username`, and a nested `#/profile/color` becomes `profile.color`, the path notation form
 * libraries use. Returns `null` for the whole document (`#` or an empty pointer).
 *
 * Accepts the URI fragment form (`#/…`, percent-encoded) and the plain form (`/…`), and decodes
 * `~1` to `/` and `~0` to `~`, in that order (RFC 6901, https://www.rfc-editor.org/rfc/rfc6901).
 */
export function pointerToField(pointer: string): string | null {
  let path = pointer;
  if (path.startsWith('#')) {
    try {
      path = decodeURIComponent(path.slice(1));
    } catch {
      return null;
    }
  }
  if (path === '') {
    return null;
  }
  if (!path.startsWith('/')) {
    return null;
  }
  return path
    .slice(1)
    .split('/')
    .map((token) => token.replace(/~1/g, '/').replace(/~0/g, '~'))
    .join('.');
}

/**
 * The field errors of a problem as `{field: message}`, for showing each message under its field.
 * When a field has several errors, the first one is kept: a field shows one message at a time.
 */
export function getFieldErrors(problem: Problem): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const {pointer, detail} of problem.errors ?? []) {
    const field = pointerToField(pointer);
    if (field !== null && !(field in fieldErrors)) {
      fieldErrors[field] = detail;
    }
  }
  return fieldErrors;
}
