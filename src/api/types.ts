// Request and response types of the API, written by hand from the contract (ADR-031, ADR-034).

export interface User {
  username: string;
}

export interface Todo {
  /** The todo's identifier in URLs, for example `ZEN00006`. */
  key: string;
  title: string;
  /** `null` when empty. */
  description: string | null;
  completed: boolean;
  /** ISO 8601 in UTC; `null` while the todo is not completed. */
  completedAt: string | null;
  /** ISO 8601 in UTC. */
  createdAt: string;
}

/** The body of `POST /api/register` and `POST /api/login`. */
export interface Credentials {
  username: string;
  password: string;
}

/** The body of `POST /api/todos`. */
export interface CreateTodoRequest {
  title: string;
  description?: string | null;
}

/**
 * The body of `PATCH /api/todos/{key}`: only the fields sent are changed, and
 * `description: null` clears the description.
 */
export interface UpdateTodoRequest {
  title?: string;
  description?: string | null;
  completed?: boolean;
}

/** One item of the `errors` extension of a 422 problem. */
export interface ProblemFieldError {
  detail: string;
  /** A JSON Pointer to the field in the request body, for example `#/username`. */
  pointer: string;
}

/** An error response, Problem Details (RFC 9457), `application/problem+json`. */
export interface Problem {
  type: string;
  title: string;
  status: number;
  detail?: string;
  errors?: ProblemFieldError[];
}
