# Architecture

How Zentask is built today, at the level of principles. The reasons behind each choice are in the [decision log](./decisions.md), linked as `ADR-0xx`; exact rules and formats are in the code, the OpenAPI schema and the tests.

## Overview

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

## Backend

Own Symfony controllers with request and response DTOs; Doctrine for the entities; the OpenAPI schema generated from the code ([ADR-011], [ADR-033]).

- **Before a controller runs,** every API request passes the same checks: a state-changing request must come from the app's own origin (CSRF, 403) and carry JSON (415); a login older than 30 days is ended; then the firewall loads the user from the session ([ADR-028], [ADR-031], [ADR-018]).
- **Every error** leaves the API as Problem Details (RFC 9457), from one exception listener ([ADR-031]).
- **Todos are read only through `TodoRepository`,** which always filters by the logged-in user and leaves out deleted todos. Another user's todo is indistinguishable from one that does not exist ([ADR-024], [ADR-032]).

### Authentication

- **Cookie session, server-side.** A login creates a PHP session stored in PostgreSQL; the browser holds only the session cookie (`HttpOnly`, `SameSite=Strict`, `Secure` over HTTPS) ([ADR-018], [ADR-020]).
- **Login** uses Symfony's `json_login`, **logout** the firewall's logout, which deletes the session on the server. **Registration** creates the user and logs them in at once. Both renew the session ID ([ADR-019], [ADR-030]).
- **A login lasts 30 days** from the moment it happened, enforced by the server from the login time kept in the session, not by the cookie's expiry. No inactivity timeout ([ADR-018]).
- **Protection:** passwords hashed with Argon2id ([ADR-029]); one generic answer for a wrong username or password; attempt limits for login and registration per IP ([ADR-019]); CSRF through Symfony's stateless same-origin check plus the `SameSite=Strict` cookie ([ADR-028]).
- **The frontend** asks `GET /api/me` when it starts. A 401 there shows the login page; a 401 later, in the running app, means the session ended, and the app returns to the login page with "You've been logged out" ([ADR-018]).

### Todo keys

Each user's todos are numbered `ZEN00001`, `ZEN00002`, … in their own sequence, generated in application code ([ADR-009], [ADR-012], [ADR-013], [ADR-014]).

- **The database stores the number,** the key is built on read from the configured prefix and digits (`config/packages/todo_keys.yaml`).
- **The next number** comes from a per-user counter row: one `UPDATE … SET last_number = last_number + 1 … RETURNING` in the same transaction as the insert. The row lock makes parallel requests for the same user wait for each other, so no number is given twice; a unique index on `(user_id, number)` backs it up. No sequence, trigger or autoincrement ([analysis 03](./analysis/03-key-generation-under-concurrency.md)).
- **Numbers are never reused:** deletes are soft and the counter never goes back ([ADR-024]).
- **Limits:** when the configured digits are used up, creating a todo fails with 409. Invalid settings, or digits too few for numbers already given out, stop the backend at start ([ADR-013]).

## Database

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

## API

REST over JSON under `/api`, authenticated by the session cookie ([ADR-031]). The complete reference is the OpenAPI schema served by the running backend: Swagger UI at `/api/doc`, JSON at `/api/doc.json` ([ADR-011]).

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

## Frontend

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

## Quality

ESLint, Prettier, TypeScript and Jest for the frontend; PHP CS Fixer, PHPStan ([ADR-036]) and PHPUnit for the backend, whose tests cover the API end to end, parallel todo creation included. Commands: [README, Checks](../README.md#checks).

[ADR-002]: ./decisions.md#adr-002-backend-in-php-and-symfony
[ADR-003]: ./decisions.md#adr-003-repository-structure-backend-in-backend-frontend-stays-in-the-root
[ADR-004]: ./decisions.md#adr-004-styling-with-tailwind-css
[ADR-005]: ./decisions.md#adr-005-data-fetching-with-tanstack-query
[ADR-008]: ./decisions.md#adr-008-the-ui-matches-the-prototype-closely
[ADR-009]: ./decisions.md#adr-009-postgresql-as-the-database
[ADR-010]: ./decisions.md#adr-010-php-fpm-and-nginx-as-the-runtime
[ADR-011]: ./decisions.md#adr-011-own-symfony-controllers-openapi-generated-by-nelmioapidocbundle
[ADR-012]: ./decisions.md#adr-012-store-the-todo-number-build-the-key-on-read
[ADR-013]: ./decisions.md#adr-013-key-number-limits-and-configuration-checks
[ADR-014]: ./decisions.md#adr-014-key-prefix-and-digits-as-yaml-parameters
[ADR-015]: ./decisions.md#adr-015-backend-runs-in-dev-mode-prod-by-switching-app_env
[ADR-016]: ./decisions.md#adr-016-routing-with-tanstack-router
[ADR-017]: ./decisions.md#adr-017-own-components-in-tailwind-radix-for-the-quick-actions-menu
[ADR-018]: ./decisions.md#adr-018-a-login-lasts-30-days-no-inactivity-timeout
[ADR-019]: ./decisions.md#adr-019-registration-logs-in-generic-login-error-attempt-limits
[ADR-020]: ./decisions.md#adr-020-sessions-stored-in-postgresql
[ADR-024]: ./decisions.md#adr-024-delete-with-confirmation-and-soft-delete-no-undo
[ADR-025]: ./decisions.md#adr-025-todo-list-two-line-descriptions-order-two-empty-states
[ADR-026]: ./decisions.md#adr-026-form-errors-error-toasts-and-unsaved-changes
[ADR-027]: ./decisions.md#adr-027-form-validation-with-zod-and-react-hook-form
[ADR-028]: ./decisions.md#adr-028-csrf-protection-symfonys-stateless-csrf-json-only-samesitestrict
[ADR-029]: ./decisions.md#adr-029-password-hashing-with-sodium-argon2id
[ADR-030]: ./decisions.md#adr-030-login-with-symfonys-built-in-json_login
[ADR-031]: ./decisions.md#adr-031-rest-api-contract
[ADR-032]: ./decisions.md#adr-032-data-model
[ADR-033]: ./decisions.md#adr-033-symfony-82-on-php-85
[ADR-034]: ./decisions.md#adr-034-typescript-types-for-the-api-written-by-hand
[ADR-035]: ./decisions.md#adr-035-ui-texts-through-i18next
[ADR-036]: ./decisions.md#adr-036-php-cs-fixer-and-phpstan-for-the-backend
