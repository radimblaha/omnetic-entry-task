# Architecture

How Zentask is built today. It describes the current state; the reasons behind each choice are in the [decision log](./decisions.md), linked as `ADR-0xx`. Keep this document in step with the code: a change to the structure, the database schema or the API updates it in the same pull request.

## Overview

A React single-page app talks to a Symfony JSON API over one origin; the API stores everything in PostgreSQL. The backend starts with `docker compose up`; the frontend runs on the Vite dev server, which forwards `/api` to the backend ([ADR-003], [ADR-010]).

```mermaid
flowchart LR
  B[Browser] -->|":5173 pages, /api"| V[Vite dev server<br/>React app]
  V -->|"/api, Host kept"| N[nginx :8000]
  N -->|FastCGI| P[PHP-FPM<br/>Symfony 8.2]
  P --> D[(PostgreSQL 18)]
```

- **One origin for the browser.** The Vite proxy forwards `/api` to `http://localhost:8000` without `changeOrigin`, so Symfony sees `Host: localhost:5173`, the same origin as the page. The session cookie and the CSRF check rely on it ([ADR-018], [ADR-028]).
- **No server-side rendering.** The backend serves only `/api/…`; the frontend is static files in production (`npm run build`).

## Repository layout

| Path                                  | Contents                                                                                              |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `docker-compose.yml`                  | The three backend services                                                                            |
| `backend/`                            | Symfony application ([ADR-002], [ADR-033]); its `Dockerfile` and `docker/` (entrypoint, nginx config) |
| `src/`                                | React frontend ([ADR-003])                                                                            |
| `prototype/index.html`                | The design the UI matches ([ADR-008])                                                                 |
| `docs/decisions.md`, `docs/analysis/` | Decision log and the analyses behind it                                                               |

## Runtime

| Service    | Image                                | Role                                                                                    |
| ---------- | ------------------------------------ | --------------------------------------------------------------------------------------- |
| `database` | `postgres:18-alpine`                 | Data and sessions; port not published; healthcheck with `pg_isready`                    |
| `php`      | `php:8.5-fpm-bookworm` + `pdo_pgsql` | Symfony on PHP-FPM; `backend/` mounted at `/app`, so code changes apply without a build |
| `nginx`    | `nginx:1.30-alpine`                  | Port 8000; sends every request that is not a file in `public/` to `index.php`           |

Start order: `database` healthy → `php` entrypoint → `php` healthy (FPM listens on 9000) → `nginx`. The entrypoint (`backend/docker/entrypoint.sh`), on every start:

1. `composer install`: the mount hides anything installed in the image, so dependencies are installed at start.
2. `doctrine:migrations:migrate`.
3. `app:todo-keys:check`: stops the container if the configured key digits cannot show numbers already given out ([ADR-013]).
4. Gives `var/` to `www-data`, then starts PHP-FPM.

`APP_ENV` is `dev` by default; `APP_ENV=prod docker compose up` runs `prod`, where a code or configuration change needs `bin/console cache:clear` ([ADR-015], [README](../README.md#running-in-prod)).

## Backend

### Structure (`backend/src/`)

| Directory        | Contents                                                                                                                                                |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Controller/`    | `AuthController` (register, login, logout, me) and `TodoController` (CRUD); OpenAPI attributes on each action ([ADR-011])                               |
| `Dto/`           | Request bodies with their validation rules (`RegisterRequest`, `CreateTodoRequest`, `UpdateTodoRequest`) and responses (`UserResponse`, `TodoResponse`) |
| `Entity/`        | `User`, `Todo`, `TodoCounter` (Doctrine)                                                                                                                |
| `Repository/`    | `TodoRepository`: the only place todos are read, always for one user and without deleted ones                                                           |
| `Todo/`          | `TodoCreator` (key numbers from the counter), `KeyLimitReachedHttpException`                                                                            |
| `TodoKey/`       | `TodoKeyFormat` (number ⇄ key), the configuration check at container build and its exception                                                            |
| `EventListener/` | The request checks and the error format, below                                                                                                          |
| `Security/`      | `LoginFailureHandler`: 401 or 429 as Problem Details                                                                                                    |
| `Http/`          | `ApiPath` (is the request for the API, on the decoded path) and `HasPublicDetail` (an exception whose message the client may see)                       |
| `Command/`       | `app:todo-keys:check`                                                                                                                                   |
| `Migrations/`    | Doctrine migrations                                                                                                                                     |

### Request pipeline

Every request to `/api/…` passes these steps in order (`kernel.request` priorities in brackets):

1. **Router** (32): matches the route on the percent-decoded path.
2. **`SameOriginListener`** (16): CSRF check for every `POST`, `PUT`, `PATCH` and `DELETE`, login and logout included: Symfony's stateless same-origin check of `Sec-Fetch-Site`, `Origin` and `Referer`, plus a refused `Origin: null`. Fails with 403 ([ADR-028]).
3. **`JsonRequestListener`** (15): a `POST`, `PUT` or `PATCH` must have a JSON `Content-Type`, otherwise 415 ([ADR-031]).
4. **`LoginAgeListener`** (9): ends a session whose login is older than 30 days, so the request continues without a user ([ADR-018]).
5. **Firewall** (8): loads the user from the session; `json_login` handles `POST /api/login` with `login_throttling` ([ADR-030], [ADR-019]).
6. **Controller**: `#[IsGranted('IS_AUTHENTICATED')]` on everything except register and login; bodies through `#[MapRequestPayload]` (invalid JSON 400, invalid fields 422).
7. **Errors**: `ProblemDetailsListener` turns every exception into Problem Details ([API: errors](#errors)).

### Authentication and session

- **Passwords:** `sodium` hasher, Argon2id ([ADR-029]).
- **Register** creates the user and its `todo_counters` row in one transaction, then logs the user in with `Security::login()` ([ADR-019]).
- **Login** is Symfony's `json_login`; the session ID is renewed on login and registration. **Logout** is the firewall's logout; `LogoutListener` answers 204 ([ADR-030]).
- **Session:** PHP session in the `sessions` table (`PdoSessionHandler`, [ADR-020]). The cookie (`PHPSESSID`) is `HttpOnly`, `SameSite=Strict`, `Secure` over HTTPS, and lasts 30 days, as does the stored session. The login time is kept in the session (`zentask_logged_in_at`) and enforced by `LoginAgeListener` ([ADR-018]).
- **Attempt limits:** login 5 failed attempts per minute per username and IP, 25 per IP (`login_throttling`); registration 10 per hour per IP (`#[RateLimit('registration')]`). Over a limit: 429 with `Retry-After` ([ADR-019]).

### Todo keys

A todo stores its per-user `number`; the key (`ZEN00001`) is built on read from `todo_key.prefix` and `todo_key.digits` in `config/packages/todo_keys.yaml` ([ADR-012], [ADR-014]).

- **Next number:** `TodoCreator` runs `UPDATE todo_counters SET last_number = last_number + 1 WHERE user_id = :user AND last_number < :max RETURNING last_number` and inserts the todo in the same transaction. The row lock serializes concurrent creates; no sequence, trigger or autoincrement is involved ([ADR-009], [analysis 03](./analysis/03-key-generation-under-concurrency.md)).
- **Never reused:** deletes are soft and the counter never goes back ([ADR-024]).
- **Limit:** at `10^digits − 1` the update matches no row and the API answers 409 ([ADR-013]).
- **Configuration checks:** invalid settings stop the container build (`TodoKeyConfigurationPass`); digits too small for numbers already given out stop the start (`app:todo-keys:check`) ([ADR-013]).

## Database

PostgreSQL 18, schema from Doctrine migrations ([ADR-009], [ADR-032]).

```mermaid
erDiagram
  users ||--|| todo_counters : "has one"
  users ||--o{ todos : owns

  users {
    uuid id PK "UUIDv7, generated in PHP"
    varchar(32) username UK
    varchar(255) password "Argon2id hash"
    timestamptz created_at
  }
  todo_counters {
    uuid user_id PK,FK "ON DELETE CASCADE"
    int last_number "last number given out, starts at 0"
  }
  todos {
    uuid id PK "UUIDv7, generated in PHP"
    uuid user_id FK "ON DELETE CASCADE"
    int number "UNIQUE (user_id, number), deleted rows included"
    varchar(255) title
    text description "nullable"
    timestamptz completed_at "nullable; completed = NOT NULL"
    timestamptz deleted_at "nullable; soft delete"
    timestamptz created_at
    timestamptz updated_at
  }
  sessions {
    varchar(128) sess_id PK
    bytea sess_data
    int sess_lifetime "indexed"
    int sess_time
  }
```

- `sessions` is the table of Symfony's `PdoSessionHandler`; it has no foreign key to `users`.
- `todo_counters` is changed only with SQL; the application never loads its entity.
- Times are stored with time zone, in whole seconds, and returned in UTC.
- Description length (5,000) is checked by the application, not the column ([ADR-023]).

## API

JSON over HTTP under `/api`, cookie session, errors as Problem Details ([ADR-031]). The complete, generated schema is served by the running backend: Swagger UI at `http://localhost:8000/api/doc`, JSON at `/api/doc.json` ([ADR-011]).

### Endpoints

| Method and path           | Auth | Body                                     | Success              | Errors                                       |
| ------------------------- | ---- | ---------------------------------------- | -------------------- | -------------------------------------------- |
| `POST /api/register`      | no   | `{username, password}`                   | 201 user, logged in  | 400, 403, 415, 422, 429                      |
| `POST /api/login`         | no   | `{username, password}`                   | 200 user             | 400, 401 (one generic answer), 403, 415, 429 |
| `POST /api/logout`        | —    | none                                     | 204                  | 403                                          |
| `GET /api/me`             | yes  |                                          | 200 user             | 401                                          |
| `GET /api/todos`          | yes  |                                          | 200 array of todos   | 401                                          |
| `POST /api/todos`         | yes  | `{title, description?}`                  | 201 todo, `Location` | 400, 401, 403, 409 key limit, 415, 422       |
| `GET /api/todos/{key}`    | yes  |                                          | 200 todo             | 401, 404                                     |
| `PATCH /api/todos/{key}`  | yes  | any of `{title, description, completed}` | 200 todo             | 400, 401, 403, 404, 415, 422                 |
| `DELETE /api/todos/{key}` | yes  |                                          | 204                  | 401, 403, 404                                |

### Resources

- **User:** `{"username": "anette.black"}`.
- **Todo:** `{"key": "ZEN00001", "title": "…", "description": "…" | null, "completed": false, "completedAt": "2026-12-06T10:15:00Z" | null, "createdAt": "2026-12-06T10:00:00Z"}`. No internal ID and no owner.
- **The list** is a plain array of all the user's todos that are not deleted, without pagination and in no defined order; the frontend groups and orders them ([ADR-025]).

### Rules

- **Keys:** only the canonical form matches (`^ZEN\d{5}$` with the defaults, case-sensitive). Another user's todo, a deleted todo and any other form all answer the same 404.
- **`PATCH`** changes only the fields sent. `description: null`, `""` or spaces clear it; `title: null` is 422; `completed: true` sets `completedAt` to now unless already set, `false` clears it. `{}` changes nothing.
- **Unknown fields** are ignored.
- **Validation** ([ADR-021], [ADR-023]):
  - username: trimmed, 3–32 characters `a–z 0–9 . _ -`, starting and ending with a letter or digit, unique;
  - password: 15–128 Unicode code points, NFC, never trimmed;
  - title: trimmed, required, one line, at most 255 characters;
  - description: trimmed, optional, at most 5,000 characters;
  - title and description refuse the NUL character.
- **Client requirements:** state-changing requests need an `Origin` (or `Referer`) of the API's own origin, and those with a body need `Content-Type: application/json` ([ADR-028]). Browsers send `Origin` themselves; `curl` and tests must add it.

### Errors

Every error is `application/problem+json` (RFC 9457):

```json
{
  "type": "about:blank",
  "title": "Unprocessable Content",
  "status": 422,
  "errors": [{"detail": "The field is mandatory", "pointer": "#/title"}]
}
```

- `type` is always `about:blank` and `title` the HTTP status phrase.
- **Field errors** are a 422 with `errors`: one `{detail, pointer}` per field, for the first rule it breaks. The messages are the frontend's own copy word for word; a value of the wrong JSON type gets Symfony's "This value should be of type string."
- **`detail`** is sent only for the key limit (409) outside `dev`; in `dev` every exception message is included.
- **429** carries `Retry-After` in seconds.

## Frontend

React 19 with the React Compiler, Vite, TypeScript ([ADR-003]).

### Structure (`src/`)

| Directory     | Contents                                                                                                               |
| ------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `api/`        | `fetch` client, `ApiError` / `NetworkError`, Problem Details parsing, hand-written API types ([ADR-034]), query client |
| `auth/`       | Login and registration forms with their Zod schemas, the session (`GET /api/me`) and the post-login redirect           |
| `todos/`      | List, item, form, delete dialog, grouping and ordering (`groupTodos`), queries and mutations                           |
| `pages/`      | One component per route, the two layouts, the user menu, error and not-found pages                                     |
| `components/` | Building blocks: Button, fields, Checkbox, Card, Avatar, DropdownMenu, ConfirmDialog, Toast, EmptyState ([ADR-017])    |
| `theme/`      | Design tokens from the prototype and the Tailwind config ([ADR-004])                                                   |
| `i18n/`       | i18next with all UI texts in `en.json` ([ADR-035])                                                                     |
| `router.tsx`  | The route tree                                                                                                         |

### Routes

TanStack Router ([ADR-016]):

| Path               | Page         | Access                                                                |
| ------------------ | ------------ | --------------------------------------------------------------------- |
| `/login`           | Login        | Logged out; a logged-in user goes to `/`. `?loggedOut`, `?redirect=…` |
| `/register`        | Registration | Logged out                                                            |
| `/`                | Todo list    | Logged in                                                             |
| `/new`             | New todo     | Logged in                                                             |
| `/todos/$key`      | Detail       | Logged in; 404 shows the not-found card                               |
| `/todos/$key/edit` | Edit         | Logged in; 404 shows the not-found card                               |

- The protected routes share a parent whose `beforeLoad` asks `GET /api/me`. A 401 redirects to `/login?redirect=…`; a network error or 5xx shows the start-up error page ([ADR-026]).
- The todo pages load their data in the route `loader`, so they render with it. Unknown paths show the not-found page.

### Server state

TanStack Query holds all server data ([ADR-005]):

| Query key                  | Request                | Kept                   |
| -------------------------- | ---------------------- | ---------------------- |
| `['me']`                   | `GET /api/me`          | Until the session ends |
| `['todos', 'list']`        | `GET /api/todos`       | `staleTime` 10 s       |
| `['todos', 'detail', key]` | `GET /api/todos/{key}` | `staleTime` 10 s       |

- **Mutations** write the returned todo into the detail and the list cache, then mark the list stale. They wait for the API: the row is busy until it answers, so there are no optimistic updates. An answer that arrives after the logged-in user has changed is dropped.
- **Retries:** only after a network error or a 5xx; the page loaders and `me` never retry.
- **Session end:** a 401 while a user is cached clears the cache and opens `/login?loggedOut`, which says "You've been logged out" ([ADR-018]).
- **Errors:** field errors under the field, everything else in a toast with the frontend's own text by status. A failed background refetch of a shown page toasts too ([ADR-026]).

### Forms and UI

- **Forms:** React Hook Form with Zod schemas that mirror the backend rules; server field errors map onto the fields by `pointer` ([ADR-027]). The three form components opt out of the React Compiler with `"use no memo"` ([ADR-027]).
- **Leaving a changed form** asks first, through the router's `useBlocker` ([ADR-026]).
- **Styling:** Tailwind with the prototype's tokens ([ADR-004]). Own components, with Radix for the dropdown menu, the confirm dialog and toasts ([ADR-017]).
- **Behaviour:** delete asks for confirmation ([ADR-024]); edit is also in the quick actions menu ([ADR-006]); the top bar shows the username ([ADR-022]).

## Quality

- **Frontend:** ESLint, Prettier, `tsc`, and Jest with Testing Library, tests next to the code.
- **Backend:** PHP CS Fixer, PHPStan ([ADR-036]), and PHPUnit in `backend/tests/` against its own database `zentask_test`. The tests cover the API end to end (`tests/Api/`), including a concurrency test that creates todos from parallel processes.
- **Commands:** [README, Checks](../README.md#checks).

[ADR-002]: ./decisions.md#adr-002-backend-in-php-and-symfony
[ADR-003]: ./decisions.md#adr-003-repository-structure-backend-in-backend-frontend-stays-in-the-root
[ADR-004]: ./decisions.md#adr-004-styling-with-tailwind-css
[ADR-005]: ./decisions.md#adr-005-data-fetching-with-tanstack-query
[ADR-006]: ./decisions.md#adr-006-edit-in-the-quick-actions-menu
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
[ADR-021]: ./decisions.md#adr-021-username-and-password-rules
[ADR-022]: ./decisions.md#adr-022-username-in-the-top-bar-and-greeting-logout-in-the-avatar-menu
[ADR-023]: ./decisions.md#adr-023-todo-title-and-description-rules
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
