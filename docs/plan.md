# Implementation plan

The order in which Zentask gets built. The backend and the frontend are built in parallel within each phase. The contract between them is [ADR-031](./decisions.md#adr-031-rest-api-contract), so the frontend does not wait for finished endpoints: it builds pages with static data first and connects them to the API once the endpoints are ready.

Each item is one pull request or a small group of them, one side at a time. Every phase ends with the frontend and the backend working together.

## Phase 0: contract

Done: the API contract (ADR-031), the data model (ADR-032) and the versions (ADR-033).

## Phase 1: skeletons

Nothing in this phase depends on the other side.

**Backend**

- `docker-compose.yml` with nginx, PHP-FPM (`php:8.4-fpm`) and PostgreSQL (ADR-009, ADR-010, ADR-033). `docker compose up` starts all three.
- Symfony 8.2 skeleton in `backend/` (ADR-003), Doctrine and migrations.
- Entities and the first migration from ADR-032, the sessions table included (ADR-020).
- The key settings in YAML (ADR-014) and the start check in the PHP container's entrypoint, after the migrations (ADR-013).
- The exception listener that returns Problem Details (ADR-031).
- NelmioApiDocBundle with Swagger UI (ADR-011).
- PHPUnit with a test database.
- `.gitignore`, `.prettierignore` and `.eslintignore` cover `backend/vendor/`, `backend/var/` and the database data.
- Decide: static analysis and code style for PHP (open decision).

Done when `docker compose up` on a clean checkout serves the OpenAPI schema and `GET /api/me` answers 401 in the Problem Details format.

**Frontend**

- The priority items from the [implementation recommendations, section 0](./analysis/02-implementation-recommendations.md#0-priority-before-the-first-run) (dependency upgrades with known advisories).
- Tailwind with the tokens (ADR-004), replacing styled-components; the global style fixes from the recommendations.
- TanStack Router with the prototype's routes (ADR-016) and TanStack Query (ADR-005).
- Vite proxy from `/api` to the backend, so the browser sees one origin (ADR-018, ADR-028).
- The API client: JSON requests with the session cookie, Problem Details parsed into field errors and messages, 401 handled in one place (ADR-018, ADR-026).
- Decide: TypeScript types for the API (open decision).
- The building blocks (ADR-017): Button, Input, Textarea, Checkbox, Card, Avatar, the dropdown menu, the confirm dialog, the toast.
- Every page laid out as in the prototype, with static data.

Done when every page matches the prototype with static data and `npm run lint && npm run format:check && npm run typecheck && npm test` passes.

## Phase 2: authentication

**Backend**

- Register, login, logout and `/api/me` (ADR-019, ADR-030), the sodium hasher (ADR-029).
- Session settings: 30-day lifetime, cookie flags, the login-time check (ADR-018), PostgreSQL storage (ADR-020).
- Attempt limits for login and registration (ADR-019).
- CSRF protection (ADR-028).
- Tests: registration logs in, the session ID is renewed, a wrong password and an unknown user get the same 401, logout ends the session on the server, the limits apply, a request from another origin gets a 403.

**Frontend**

- Login and registration forms with Zod and React Hook Form (ADR-021, ADR-027), field errors from the API under the field.
- Routes that need a login send the user to the login page; a 401 in a running app shows the logged-out message (ADR-018).
- Username in the top bar and the greeting, avatar initials, logout in the avatar menu (ADR-022). The initials function gets Jest tests.

Done when a user can register, log in, reload the page and stay logged in, and log out, against the real backend.

## Phase 3: todos

**Backend**

- The todo endpoints from ADR-031, every query scoped to the logged-in user.
- Key generation with the per-user counter and the limit (ADR-009, ADR-012, ADR-013); soft delete (ADR-024); `PATCH` semantics (ADR-031).
- Tests: another user's todo and a deleted todo return 404, keys are sequential and never reused after a delete, the key limit returns 409, and the concurrency test from the [key generation analysis](./analysis/03-key-generation-under-concurrency.md) against the real endpoint.

**Frontend**

- The list: To-do and Completed sections with their order, two-line descriptions, the two empty states (ADR-025). The grouping and ordering function gets Jest tests.
- Quick actions: complete or mark as incomplete, edit, delete with confirmation (ADR-006, ADR-024).
- Detail, new and edit pages; the unsaved-changes dialog (ADR-026).
- Loading, error and success states on every request; errors in toasts (ADR-026).

Done when everything the assignment lists under Frontend works against the real backend.

## Phase 4: finishing

- Go through every "to verify" and "to resolve during implementation" item in the decision log and record the results.
- Compare every page and state with the prototype.
- README: setup, where the OpenAPI schema is, how to switch to `prod` (ADR-015), the considered extensions.
- Run the submission checklist from [README.task.md](../README.task.md) on a clean machine.
- Check the whole history for sensitive data before the repository is made public (ADR-007, AGENTS.md).
