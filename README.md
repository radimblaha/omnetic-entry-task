# Zentask

A full-stack todo app built as the Omnetic entry task.

> **The assignment is in [README.task.md](./README.task.md).** It is the single source of truth for what this project must do. It is kept exactly as received from [Omnetic/entry-task](https://github.com/Omnetic/entry-task) (`dca65a1`).

## Status

Everything the assignment asks for is implemented. The last phase, finishing, is in progress: [docs/plan.md](./docs/plan.md).

## Running it

Requirements: Docker with Compose, and Node.js `^20.19.0 || >=22.0.0`.

1. Start the backend and its database:

   ```bash
   docker compose up
   ```

   The first start downloads the images and installs the PHP dependencies. The API is ready when the `php` service is healthy, on `http://localhost:8000`.

   **Measured on a clean machine** (2026-12-06, commit `c18c136`): a fresh clone, on Linux with no Docker images and no build cache, answered `GET /api/me` with 401 **54 seconds** after `docker compose up`; the assignment's limit is 5 minutes. The time includes downloading the images and the PHP packages, so it depends on the network (not measured separately). In the same run, `npm install` and the frontend and backend checks passed, and so did the app's main flows in a browser against that backend.

2. In another terminal, start the frontend:

   ```bash
   npm install
   npm start
   ```

   It runs on `http://localhost:5173` and sends `/api` requests to the backend through the Vite dev server.

Notes:

- **The backend runs in Symfony's `dev` environment, with debug on.** Error responses then carry the exception message in `detail`, which can include SQL errors and other internals. It is meant for local development only.
- **On a Linux host, `composer install` runs as root inside the container.** `backend/vendor/` and the PHP tools' cache files then belong to root on the host, and `backend/var/` to the container's `www-data` user (UID 33). Removing them from the host needs `sudo`, or running the removal inside the container (`docker compose exec php rm -rf vendor`). Not checked with Docker Desktop on macOS or Windows, which shares files with the container differently.

### Running in `prod`

The backend runs in `dev` by default ([ADR-015]). To run it in Symfony's `prod` environment, with debug off and no internals in error responses, set `APP_ENV` when starting the stack:

```bash
APP_ENV=prod docker compose up
```

In `prod`, Symfony does not rebuild its cache when the code or the configuration changes. After a change, clear it:

```bash
docker compose exec php bin/console cache:clear
```

## Architecture

How Zentask is built, at the level of principles. The reasons behind each choice are in the [decision log](./docs/decisions.md), linked as `ADR-0xx`; exact rules and formats are in the code, the OpenAPI schema and the tests.

### Overview

A React single-page app talks to a Symfony JSON API; the API keeps all data, sessions included, in PostgreSQL ([ADR-002], [ADR-009]).

```mermaid
flowchart LR
  B[Browser] -->|"pages, /api"| V[Vite dev server<br/>React app]
  V -->|"/api proxy"| N[nginx]
  N -->|FastCGI| P[PHP-FPM<br/>Symfony]
  P --> D[(PostgreSQL)]
```

- **One origin.** The frontend's dev server forwards `/api` to the backend and keeps the `Host` header, so the browser and Symfony see the same origin. The session cookie and the CSRF check depend on it ([ADR-018], [ADR-028]).
- **Backend in Docker.** `docker compose up` starts PostgreSQL, PHP-FPM and nginx; the PHP container installs dependencies, runs migrations and checks the key settings at start. The code is mounted, so changes apply without a rebuild. `dev` by default, `prod` by switching `APP_ENV` ([ADR-010], [ADR-015]).
- **Repository:** `backend/` holds the API, the frontend stays in the root (`src/`) ([ADR-003]).

### Backend

Own Symfony controllers with request and response DTOs; Doctrine for the entities; the OpenAPI schema generated from the code ([ADR-011], [ADR-033]). The code in `backend/src/`:

| Directory        | Contents                                                                                                                                                |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Controller/`    | `AuthController` (register, login, logout, me) and `TodoController` (CRUD); OpenAPI attributes on each action ([ADR-011])                               |
| `Dto/`           | Request bodies with their validation rules (`RegisterRequest`, `CreateTodoRequest`, `UpdateTodoRequest`) and responses (`UserResponse`, `TodoResponse`) |
| `Entity/`        | `User`, `Todo`, `TodoCounter` (Doctrine)                                                                                                                |
| `Repository/`    | `TodoRepository`: the only place todos are read, always for one user and without deleted ones                                                           |
| `Todo/`          | `TodoCreator` (key numbers from the counter), `KeyLimitReachedHttpException`                                                                            |
| `TodoKey/`       | `TodoKeyFormat` (number ⇄ key), the configuration check at container build and its exception                                                            |
| `EventListener/` | The checks every API request passes before its controller, and the error format                                                                         |
| `Security/`      | `LoginFailureHandler`: 401 or 429 as Problem Details                                                                                                    |
| `Http/`          | `ApiPath` (is the request for the API, on the decoded path) and `HasPublicDetail` (an exception whose message the client may see)                       |
| `Command/`       | `app:todo-keys:check`                                                                                                                                   |
| `Migrations/`    | Doctrine migrations                                                                                                                                     |

- **Before a controller runs,** every API request passes the same checks: a state-changing request must come from the app's own origin (CSRF, 403) and carry JSON (415); a login older than 30 days is ended; then the firewall loads the user from the session ([ADR-028], [ADR-031], [ADR-018]).
- **Every error** leaves the API as Problem Details (RFC 9457), from one exception listener ([ADR-031]).
- **Todos are read only through `TodoRepository`,** which always filters by the logged-in user and leaves out deleted todos. Another user's todo is indistinguishable from one that does not exist ([ADR-024], [ADR-032]).

#### Authentication

- **Cookie session, server-side.** A login creates a PHP session stored in PostgreSQL; the browser holds only the session cookie (`HttpOnly`, `SameSite=Strict`, `Secure` over HTTPS) ([ADR-018], [ADR-020]).
- **Login** uses Symfony's `json_login`, **logout** the firewall's logout, which deletes the session on the server. **Registration** creates the user and logs them in at once. Both renew the session ID ([ADR-019], [ADR-030]).
- **A login lasts 30 days** from the moment it happened, enforced by the server from the login time kept in the session, not by the cookie's expiry. No inactivity timeout ([ADR-018]).
- **Protection:** passwords hashed with Argon2id ([ADR-029]); one generic answer for a wrong username or password; attempt limits for login and registration per IP ([ADR-019]); CSRF through Symfony's stateless same-origin check plus the `SameSite=Strict` cookie ([ADR-028]).
- **The frontend** asks `GET /api/me` when it starts. A 401 there shows the login page; a 401 later, in the running app, means the session ended, and the app returns to the login page with "You've been logged out" ([ADR-018]).

#### Todo keys

Each user's todos are numbered `ZEN00001`, `ZEN00002`, … in their own sequence, generated in application code ([ADR-009], [ADR-012], [ADR-013], [ADR-014]).

- **The database stores the number,** the key is built on read from the configured prefix and digits (`config/packages/todo_keys.yaml`).
- **The next number** comes from a per-user counter row: one `UPDATE … SET last_number = last_number + 1 … RETURNING` in the same transaction as the insert. The row lock makes parallel requests for the same user wait for each other, so no number is given twice; a unique index on `(user_id, number)` backs it up. No sequence, trigger or autoincrement ([analysis 03](./docs/analysis/03-key-generation-under-concurrency.md)).
- **Numbers are never reused:** deletes are soft and the counter never goes back ([ADR-024]).
- **Why `todo_counters` is a table of its own, not a column on `users`:** the logged-in `User` entity is loaded on every request. A counter on it would be a copy in memory that is out of date as soon as the `UPDATE` runs, and one line of code that set it in PHP would write the old number back. The application never loads `todo_counters`, so nothing can overwrite it ([ADR-032]; this risk is our reasoning, not tested). The design itself is verified: parallel requests for one user got every number exactly once, in the [key generation analysis](./docs/analysis/03-key-generation-under-concurrency.md) and in the backend's concurrency test against the real endpoint (`TodoConcurrencyTest`).
- **Limits:** when the configured digits are used up, creating a todo fails with 409. Invalid settings, or digits too few for numbers already given out, stop the backend at start ([ADR-013]).

### Database

PostgreSQL, schema from Doctrine migrations ([ADR-032]).

```mermaid
erDiagram
  users ||--|| todo_counters : "has one"
  users ||--o{ todos : owns

  users {
    uuid id PK
    varchar username UK
    varchar password "hash"
    timestamptz created_at
  }
  todo_counters {
    uuid user_id PK,FK
    int last_number "last number given out"
  }
  todos {
    uuid id PK
    uuid user_id FK
    int number "unique per user"
    varchar title
    text description "nullable"
    timestamptz completed_at "nullable; completed when set"
    timestamptz deleted_at "nullable; soft delete"
    timestamptz created_at
    timestamptz updated_at
  }
  sessions {
    varchar sess_id PK
    bytea sess_data
    int sess_lifetime
    int sess_time
  }
```

- Primary keys are UUIDv7 generated in PHP; they never leave the backend, the API identifies todos by their key.
- `sessions` belongs to Symfony's session handler and is not linked to `users`.

### API and OpenAPI schema

REST over JSON under `/api`, authenticated by the session cookie ([ADR-031]). The complete reference is the OpenAPI schema, generated from the code by NelmioApiDocBundle and served by the running backend ([ADR-011]):

- Swagger UI: `http://localhost:8000/api/doc`
- JSON: `http://localhost:8000/api/doc.json`

| Method and path           | Purpose                                 | Success              |
| ------------------------- | --------------------------------------- | -------------------- |
| `POST /api/register`      | Create an account and log in            | 201 user             |
| `POST /api/login`         | Log in                                  | 200 user             |
| `POST /api/logout`        | Log out                                 | 204                  |
| `GET /api/me`             | The logged-in user                      | 200 user             |
| `GET /api/todos`          | All of the user's todos                 | 200 array of todos   |
| `POST /api/todos`         | Create a todo                           | 201 todo, `Location` |
| `GET /api/todos/{key}`    | One todo                                | 200 todo             |
| `PATCH /api/todos/{key}`  | Change title, description or completion | 200 todo             |
| `DELETE /api/todos/{key}` | Delete a todo                           | 204                  |

- **Resources:** a user is `{username}`; a todo is `{key, title, description, completed, completedAt, createdAt}`. The list is unpaginated; the frontend groups and orders it ([ADR-025]).
- **`PATCH`** changes only the fields it sends ([ADR-031]).
- **Errors** are Problem Details; validation errors are a 422 with one message per field, which the frontend shows under that field ([ADR-026]). Other notable answers: 401 without a session, 404 for a todo the user cannot see, 409 when no key is left, 429 over an attempt limit.

### Frontend

React 19 with the React Compiler, Vite and TypeScript, matching the prototype ([ADR-008]).

| Directory     | Contents                                                               |
| ------------- | ---------------------------------------------------------------------- |
| `api/`        | The `fetch` client, error types and hand-written API types ([ADR-034]) |
| `auth/`       | Login, registration and the session                                    |
| `todos/`      | The list, the todo form, queries and mutations                         |
| `pages/`      | One component per route, layouts                                       |
| `components/` | Shared building blocks ([ADR-017])                                     |
| `theme/`      | Design tokens from the prototype for Tailwind ([ADR-004])              |
| `i18n/`       | All UI texts ([ADR-035])                                               |

- **Routes** (TanStack Router, [ADR-016]): `/login`, `/register`, `/` (list), `/new`, `/todos/$key`, `/todos/$key/edit`. The logged-in routes share a parent that checks the session; todo pages load their data before they render.
- **Server state** lives in TanStack Query ([ADR-005]). Changes wait for the API's answer and then update the cache; there are no optimistic updates.
- **Forms** use React Hook Form with Zod schemas that mirror the backend's rules; field errors from either side show under the field, other errors in a toast, and leaving a changed form asks first ([ADR-026], [ADR-027]).
- **UI:** own Tailwind components, Radix for the menu, the dialog and toasts ([ADR-004], [ADR-017]).

## Checks

- Frontend (ESLint, Prettier, TypeScript, Jest): `npm run lint && npm run format:check && npm run typecheck && npm test`
- Backend, with the stack running: `docker compose exec php composer check` (PHP CS Fixer, PHPStan ([ADR-036]), PHPUnit). The tests cover the API end to end, parallel todo creation included, and run against their own database, `zentask_test`, which the command creates and migrates first.

## Documentation

- [README.task.md](./README.task.md): the assignment brief and submission checklist
- [docs/analysis/01-initial-analysis.md](./docs/analysis/01-initial-analysis.md): findings about the original scaffold
- [docs/analysis/02-implementation-recommendations.md](./docs/analysis/02-implementation-recommendations.md): recommendations for the implementation
- [docs/analysis/03-key-generation-under-concurrency.md](./docs/analysis/03-key-generation-under-concurrency.md): how todo keys stay unique when requests run in parallel, with the test behind the database choice
- [docs/analysis/04-router-comparison.md](./docs/analysis/04-router-comparison.md): TanStack Router and React Router compared on the scaffold, with measurements
- [docs/analysis/05-login-session-and-csrf.md](./docs/analysis/05-login-session-and-csrf.md): login, session renewal, attempt limits and the CSRF check, tested on the running stack and in the browser
- [docs/analysis/06-forms-with-the-react-compiler.md](./docs/analysis/06-forms-with-the-react-compiler.md): React Hook Form and Zod in code compiled by the React Compiler, tested in Jest and Chromium, with two patterns that break
- [docs/decisions.md](./docs/decisions.md): decision log (ADR) and the tracker of open decisions
- [docs/plan.md](./docs/plan.md): implementation plan, in phases
- [prototype/index.html](./prototype/index.html): the clickable prototype (the design to match)

## Considered extensions

Features we considered and left out on purpose, with what it would take to add them.

- **Checking new passwords against known breaches.** [NIST SP 800-63B rev. 4](https://pages.nist.gov/800-63-4/sp800-63b.html#passwordver) (section 3.1.1.2) says a new password must be compared "against a blocklist that contains known commonly used, expected, or compromised passwords" and that this is a SHALL requirement. We knowingly do not meet it for now: the simple way to do it needs an outside service at every registration and a replacement for that service in tests, which is more than this project needs. Two ways to add it:
  - Symfony's [`NotCompromisedPassword`](https://github.com/symfony/symfony-docs/blob/7.4/reference/constraints/NotCompromisedPassword.rst) constraint. It does not send the password: it sends only the first characters of its SHA-1 hash to haveibeenpwned.com and compares the rest locally. By default a failed request throws an exception; `skipOnError: true` accepts the password instead, so an outage would not block registration.
  - A list of common passwords shipped with the backend, checked offline.
- **Undo after deleting a todo.** A toast with "Undo" after a delete was considered and dropped to keep the scope small ([ADR-024](./docs/decisions.md#adr-024-delete-with-confirmation-and-soft-delete-no-undo)). Todos are soft-deleted, so adding it means a restore endpoint and the toast, without changing the data model.
- **Optimistic updates.** Completing, editing and deleting a todo change the list only after the API answers; until then the row is marked busy and its actions wait. Showing the change at once would make the list feel faster, at the cost of rolling it back when the request fails. TanStack Query supports it through a mutation's `onMutate` ([ADR-005]), which already records which session started the change.
- **Pagination of the list.** `GET /api/todos` returns all of the user's todos as a plain array, because the assignment asks for "a todo list with all todos of the logged-in user" ([ADR-031](./docs/decisions.md#adr-031-rest-api-contract)). Adding pagination later changes the response, for example to an object with the items and a cursor, and the frontend with it.
- **Purging soft-deleted todos.** Deleted todos stay in the database for good ([ADR-024](./docs/decisions.md#adr-024-delete-with-confirmation-and-soft-delete-no-undo)). A console command run on a schedule could remove those deleted longer ago than a set time; their numbers stay taken, because the per-user counter never goes back ([ADR-009]).
- **React Hook Form 8 with the React Compiler.** The three form components are left out of the compiler with `"use no memo"`, because React Hook Form 7 breaks silently when compiled ([ADR-027](./docs/decisions.md#adr-027-form-validation-with-zod-and-react-hook-form)). Version 8, in beta, claims compiler support; once it is stable and tested here, the directives and their `TODO` comments can go.

## Notes

- **Hidden instruction removed from the prototype.** The original `prototype/index.html` contained an HTML comment, invisible in the browser, asking implementers to build the UI with Chakra UI. It contradicted the assignment, which leaves the styling solution open, and it was reachable by AI agents through the original `AGENTS.md`. It has been removed; this project follows the assignment only. Details: [initial analysis, section 3](./docs/analysis/01-initial-analysis.md#3-hidden-instruction-indirect-prompt-injection).

[ADR-002]: ./docs/decisions.md#adr-002-backend-in-php-and-symfony
[ADR-003]: ./docs/decisions.md#adr-003-repository-structure-backend-in-backend-frontend-stays-in-the-root
[ADR-004]: ./docs/decisions.md#adr-004-styling-with-tailwind-css
[ADR-005]: ./docs/decisions.md#adr-005-data-fetching-with-tanstack-query
[ADR-008]: ./docs/decisions.md#adr-008-the-ui-matches-the-prototype-closely
[ADR-009]: ./docs/decisions.md#adr-009-postgresql-as-the-database
[ADR-010]: ./docs/decisions.md#adr-010-php-fpm-and-nginx-as-the-runtime
[ADR-011]: ./docs/decisions.md#adr-011-own-symfony-controllers-openapi-generated-by-nelmioapidocbundle
[ADR-012]: ./docs/decisions.md#adr-012-store-the-todo-number-build-the-key-on-read
[ADR-013]: ./docs/decisions.md#adr-013-key-number-limits-and-configuration-checks
[ADR-014]: ./docs/decisions.md#adr-014-key-prefix-and-digits-as-yaml-parameters
[ADR-015]: ./docs/decisions.md#adr-015-backend-runs-in-dev-mode-prod-by-switching-app_env
[ADR-016]: ./docs/decisions.md#adr-016-routing-with-tanstack-router
[ADR-017]: ./docs/decisions.md#adr-017-own-components-in-tailwind-radix-for-the-quick-actions-menu
[ADR-018]: ./docs/decisions.md#adr-018-a-login-lasts-30-days-no-inactivity-timeout
[ADR-019]: ./docs/decisions.md#adr-019-registration-logs-in-generic-login-error-attempt-limits
[ADR-020]: ./docs/decisions.md#adr-020-sessions-stored-in-postgresql
[ADR-024]: ./docs/decisions.md#adr-024-delete-with-confirmation-and-soft-delete-no-undo
[ADR-025]: ./docs/decisions.md#adr-025-todo-list-two-line-descriptions-order-two-empty-states
[ADR-026]: ./docs/decisions.md#adr-026-form-errors-error-toasts-and-unsaved-changes
[ADR-027]: ./docs/decisions.md#adr-027-form-validation-with-zod-and-react-hook-form
[ADR-028]: ./docs/decisions.md#adr-028-csrf-protection-symfonys-stateless-csrf-json-only-samesitestrict
[ADR-029]: ./docs/decisions.md#adr-029-password-hashing-with-sodium-argon2id
[ADR-030]: ./docs/decisions.md#adr-030-login-with-symfonys-built-in-json_login
[ADR-031]: ./docs/decisions.md#adr-031-rest-api-contract
[ADR-032]: ./docs/decisions.md#adr-032-data-model
[ADR-033]: ./docs/decisions.md#adr-033-symfony-82-on-php-85
[ADR-034]: ./docs/decisions.md#adr-034-typescript-types-for-the-api-written-by-hand
[ADR-035]: ./docs/decisions.md#adr-035-ui-texts-through-i18next
[ADR-036]: ./docs/decisions.md#adr-036-php-cs-fixer-and-phpstan-for-the-backend
