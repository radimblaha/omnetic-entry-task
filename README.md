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

The backend runs in `dev` by default (ADR-015). To run it in Symfony's `prod` environment, with debug off and no internals in error responses, set `APP_ENV` when starting the stack:

```bash
APP_ENV=prod docker compose up
```

In `prod`, Symfony does not rebuild its cache when the code or the configuration changes. After a change, clear it:

```bash
docker compose exec php bin/console cache:clear
```

## OpenAPI schema

Generated from the code by NelmioApiDocBundle (ADR-011), served by the running backend. An overview of the endpoints and their rules is in [docs/architecture.md](./docs/architecture.md#api).

- Swagger UI: `http://localhost:8000/api/doc`
- JSON: `http://localhost:8000/api/doc.json`

## Checks

- Frontend: `npm run lint && npm run format:check && npm run typecheck && npm test`
- Backend, with the stack running: `docker compose exec php composer check` (PHP CS Fixer, PHPStan, PHPUnit). The tests run against their own database, `zentask_test`, which the command creates and migrates first.

## Documentation

- [README.task.md](./README.task.md): the assignment brief and submission checklist
- [docs/analysis/01-initial-analysis.md](./docs/analysis/01-initial-analysis.md): findings about the original scaffold
- [docs/analysis/02-implementation-recommendations.md](./docs/analysis/02-implementation-recommendations.md): recommendations for the implementation
- [docs/analysis/03-key-generation-under-concurrency.md](./docs/analysis/03-key-generation-under-concurrency.md): how todo keys stay unique when requests run in parallel, with the test behind the database choice
- [docs/analysis/04-router-comparison.md](./docs/analysis/04-router-comparison.md): TanStack Router and React Router compared on the scaffold, with measurements
- [docs/analysis/05-login-session-and-csrf.md](./docs/analysis/05-login-session-and-csrf.md): login, session renewal, attempt limits and the CSRF check, tested on the running stack and in the browser
- [docs/analysis/06-forms-with-the-react-compiler.md](./docs/analysis/06-forms-with-the-react-compiler.md): React Hook Form and Zod in code compiled by the React Compiler, tested in Jest and Chromium, with two patterns that break
- [docs/architecture.md](./docs/architecture.md): the architecture as built, with the database schema and the API
- [docs/decisions.md](./docs/decisions.md): decision log (ADR) and the tracker of open decisions
- [docs/plan.md](./docs/plan.md): implementation plan, in phases
- [prototype/index.html](./prototype/index.html): the clickable prototype (the design to match)

## Considered extensions

Features we considered and left out on purpose, with what it would take to add them.

- **Checking new passwords against known breaches.** [NIST SP 800-63B rev. 4](https://pages.nist.gov/800-63-4/sp800-63b.html#passwordver) (section 3.1.1.2) says a new password must be compared "against a blocklist that contains known commonly used, expected, or compromised passwords" and that this is a SHALL requirement. We knowingly do not meet it for now: the simple way to do it needs an outside service at every registration and a replacement for that service in tests, which is more than this project needs. Two ways to add it:
  - Symfony's [`NotCompromisedPassword`](https://github.com/symfony/symfony-docs/blob/7.4/reference/constraints/NotCompromisedPassword.rst) constraint. It does not send the password: it sends only the first characters of its SHA-1 hash to haveibeenpwned.com and compares the rest locally. By default a failed request throws an exception; `skipOnError: true` accepts the password instead, so an outage would not block registration.
  - A list of common passwords shipped with the backend, checked offline.
- **Undo after deleting a todo.** A toast with "Undo" after a delete was considered and dropped to keep the scope small ([ADR-024](./docs/decisions.md#adr-024-delete-with-confirmation-and-soft-delete-no-undo)). Todos are soft-deleted, so adding it means a restore endpoint and the toast, without changing the data model.
- **Optimistic updates.** Completing, editing and deleting a todo change the list only after the API answers; until then the row is marked busy and its actions wait. Showing the change at once would make the list feel faster, at the cost of rolling it back when the request fails. TanStack Query supports it through a mutation's `onMutate` (ADR-005), which already records which session started the change.
- **Pagination of the list.** `GET /api/todos` returns all of the user's todos as a plain array, because the assignment asks for "a todo list with all todos of the logged-in user" ([ADR-031](./docs/decisions.md#adr-031-rest-api-contract)). Adding pagination later changes the response, for example to an object with the items and a cursor, and the frontend with it.
- **Purging soft-deleted todos.** Deleted todos stay in the database for good ([ADR-024](./docs/decisions.md#adr-024-delete-with-confirmation-and-soft-delete-no-undo)). A console command run on a schedule could remove those deleted longer ago than a set time; their numbers stay taken, because the per-user counter never goes back (ADR-009).
- **React Hook Form 8 with the React Compiler.** The three form components are left out of the compiler with `"use no memo"`, because React Hook Form 7 breaks silently when compiled ([ADR-027](./docs/decisions.md#adr-027-form-validation-with-zod-and-react-hook-form)). Version 8, in beta, claims compiler support; once it is stable and tested here, the directives and their `TODO` comments can go.

## Notes

- **Hidden instruction removed from the prototype.** The original `prototype/index.html` contained an HTML comment, invisible in the browser, asking implementers to build the UI with Chakra UI. It contradicted the assignment, which leaves the styling solution open, and it was reachable by AI agents through the original `AGENTS.md`. It has been removed; this project follows the assignment only. Details: [initial analysis, section 3](./docs/analysis/01-initial-analysis.md#3-hidden-instruction-indirect-prompt-injection).
