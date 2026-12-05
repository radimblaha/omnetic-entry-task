# Implementation plan

The order in which Zentask gets built. The backend and the frontend are built in parallel within each phase. The contract between them is [ADR-031](./decisions.md#adr-031-rest-api-contract), so the frontend does not wait for finished endpoints: it builds pages with static data first and connects them to the API once the endpoints are ready.

**Riskiest first.** Each phase starts with what could make it fail: the things the decision log marks "to verify" or "to resolve during implementation" are checked at the start of the phase that depends on them, not at the end. Phase 4 only collects the results.

**Every phase is done only when:**

- a fresh clone starts with `docker compose up` within the assignment's 5 minutes, with no manual steps,
- the frontend works against that backend through the Vite proxy,
- `npm run lint && npm run format:check && npm run typecheck && npm test` and the backend tests pass.

Each item is one pull request or a small group of them, one side at a time.

## Phase 0: contract

Done: the API contract (ADR-031), the data model (ADR-032), the versions (ADR-033) and the frontend's API types (ADR-034).

## Phase 1: skeletons and the path through the proxy

The two sides meet at the end of the phase: a request from the frontend's dev server reaches the backend.

### Backend

- `docker-compose.yml` with nginx, PHP-FPM (`php:8.5-fpm`) and PostgreSQL (ADR-009, ADR-010, ADR-033), following the [implementation recommendations, section 5](./analysis/02-implementation-recommendations.md#5-docker-and-secrets):
  - a database healthcheck and `depends_on: condition: service_healthy`,
  - migrations run automatically at start,
  - the database port is not published,
  - `.env` holds only clearly labeled placeholders, `APP_SECRET` included,
  - images that run on arm64 (Apple Silicon) too, with pinned versions.
- **Where `vendor/` comes from.** `backend/` is mounted into the container so that code can be changed live in the interview, and that mount hides a `vendor/` installed during the image build. Decide how dependencies get in (for example `composer install` in the entrypoint when `vendor/` is missing, or a separate volume for it) and test it on a fresh clone.
- Symfony 8.2 skeleton in `backend/` (ADR-003), Doctrine and migrations.
- Entities and the first migration from ADR-032, the sessions table included (ADR-020). Check that UUIDs are stored as native `uuid` columns.
- The key settings in YAML (ADR-014) and the start check in the PHP container's entrypoint, after the migrations (ADR-013).
- The exception listener that returns Problem Details (ADR-031).
- NelmioApiDocBundle with Swagger UI (ADR-011).
- PHPUnit with a test database, run with `docker compose exec` (the exact command goes to the README).
- `.gitignore`, `.prettierignore` and `.eslintignore` cover `backend/vendor/`, `backend/var/` and the database data. Jest gets `roots: ['<rootDir>/src']`, so it never walks `backend/` (ADR-003).
- Decide: static analysis and code style for PHP (open decision).

### Frontend

Three pull requests, in this order:

1. **Infrastructure:**
   - the priority items from the [implementation recommendations, section 0](./analysis/02-implementation-recommendations.md#0-priority-before-the-first-run) (dependency upgrades with known advisories),
   - Tailwind with the tokens (ADR-004), replacing styled-components, and the global style fixes from the recommendations,
   - TanStack Router with the prototype's routes (ADR-016) and TanStack Query (ADR-005),
   - the Vite proxy from `/api` to the backend, so the browser sees one origin (ADR-018, ADR-028),
   - the API client: JSON requests with the session cookie, Problem Details parsed into field errors and messages, the API types written by hand (ADR-034).
2. **Building blocks** (ADR-017): Button, Input, Textarea, Checkbox, Card, Avatar, the dropdown menu, the confirm dialog, the toast.
3. **Pages:** every page laid out as in the prototype, with static data.

**The proxy must keep the `Host` header.** Examples of Vite's proxy often set `changeOrigin: true`, which rewrites `Host` to the backend's address. Symfony would then take the backend as its own origin, and every state-changing request from `http://localhost:5173` would fail the `Origin` check (ADR-028) with a 403. Our reasoning, not tested; checked in phase 2.

### Done when

On top of the checks for every phase: a request from the browser to an unknown `/api/…` route, through the Vite dev server, gets a 404 as `application/problem+json`. This proves the whole path (Vite proxy, nginx, PHP-FPM, Symfony, the error listener) before any feature depends on it.

## Phase 2: authentication

### Verify first

Before the endpoints are built out, a minimal login with `json_login` and one `POST` through the proxy check what the decision log leaves open:

- `json_login` starts the session, logout ends it on the server, the session ID is renewed on login (ADR-019, ADR-030),
- `login_throttling` applies to `json_login`, and a throttled login can be answered with 429 instead of 401 (ADR-030, ADR-031),
- a `POST` from the frontend passes the `Origin` check; a request with no `Origin` and no `Referer`, or with `Origin: null`, gets a 403; which origin Symfony treats as its own; whether a token value is still needed (ADR-028),
- the session cookie with `SameSite=Strict` is sent with the frontend's requests through the proxy (ADR-018),
- React Hook Form works with the React Compiler, and sets a server error on a field (ADR-027).

If one of them fails, the affected decision is revisited before going on.

### Backend

- Register, login, logout and `/api/me` (ADR-019, ADR-030), the sodium hasher (ADR-029).
- Session settings: 30-day lifetime, cookie flags, the login-time check (ADR-018), PostgreSQL storage (ADR-020).
- Attempt limits for login and registration (ADR-019).
- CSRF protection (ADR-028).
- Tests: registration logs in, the session ID is renewed, a wrong password and an unknown user get the same 401, logout ends the session on the server, the limits return 429, a request from another origin gets a 403.

### Frontend

- Login and registration forms with Zod and React Hook Form (ADR-021, ADR-027), field errors from the API under the field.
- Routes that need a login send the user to the login page.
- **Two kinds of 401** (ADR-018): the first `GET /api/me` when the app starts shows the login page without a message; a 401 in a running app shows "You've been logged out. Please log in again."
- Username in the top bar and the greeting, avatar initials, logout in the avatar menu (ADR-022). The initials function gets Jest tests.

### Done when

On top of the checks for every phase: a user can register, log in, reload the page and stay logged in, and log out, against the real backend.

## Phase 3: todos

### Backend

- The todo endpoints from ADR-031, every query scoped to the logged-in user.
- Key generation with the counter table and the limit (ADR-009, ADR-012, ADR-013, ADR-032); soft delete (ADR-024); only the canonical key form matches (ADR-031).
- `PATCH` tells a missing field from an explicit `null` (ADR-031).
- Tests: another user's todo, a deleted todo and a non-canonical key return 404, keys are sequential and never reused after a delete, the key limit returns 409, a body that is not valid JSON returns 400, and the concurrency test from the [key generation analysis](./analysis/03-key-generation-under-concurrency.md) against the real endpoint.

### Frontend

- The list: To-do and Completed sections with their order, two-line descriptions, the two empty states (ADR-025). The grouping and ordering function gets Jest tests.
- Quick actions: complete or mark as incomplete, edit, delete with confirmation (ADR-006, ADR-024).
- Detail, new and edit pages; the unsaved-changes dialog (ADR-026).
- Loading, error and success states on every request; errors in toasts (ADR-026).

### Done when

On top of the checks for every phase:

- everything the assignment lists under Frontend works against the real backend,
- the OpenAPI schema, a required deliverable, is complete, as the [implementation recommendations, section 3.5](./analysis/02-implementation-recommendations.md#35-validation-errors-openapi) list: cookie authentication as a `securityScheme`, every error response with the Problem Details schema.

## Phase 4: finishing

- Record the results of every "to verify" and "to resolve during implementation" item in the decision log.
- Compare every page and state with the prototype.
- README: setup, how to run the backend tests, where the OpenAPI schema is, how to switch to `prod` (ADR-015), the considered extensions.
- Run the submission checklist from [README.task.md](../README.task.md) on a clean machine.
- Check the whole history for sensitive data before the repository is made public (ADR-007, AGENTS.md).
