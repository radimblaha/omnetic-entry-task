# Decisions

Architecture decision record (ADR) for Zentask. The tracker at the top lists what is still open; decided items get a numbered entry below with the reasons.

The assignment in [README.task.md](../README.task.md) always takes precedence. Where a decision goes beyond it or interprets a gap in it, the entry says so.

**How to update:** when an open item is decided, remove it from the open table, add a row to the decided index and write an ADR entry with the context, the decision and why.

---

## Open decisions

| Area       | Topic                              | Options                                                                        | Notes / next step                                                                              |
| ---------- | ---------------------------------- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| Backend    | CSRF protection (bonus)            | Symfony built-in CSRF; own double-submit cookie                                |                                                                                                |
| UI         | Logout placement                   | Menu on the avatar (proposal)                                                  | The prototype has no logout UI.                                                                |
| UI         | User name display                  | Username in the greeting and avatar, initials from the username (proposal)     | The prototype shows "Anette Black" and "Hello Anette!"; registration collects only a username. |
| UI         | Delete confirmation                | Delete immediately (as the prototype); confirm dialog; undo                    |                                                                                                |
| UI         | Description in the list            | Full text (as the prototype); truncated                                        | The detail shows the todo "in full length", which suggests the list does not.                  |
| UI         | Order of todos                     | Oldest first (as the prototype); newest first                                  | Within the To-do and Completed sections.                                                       |
| UI         | After registration                 | Log in automatically (as the prototype); go to login                           |                                                                                                |
| UI         | API error states                   | Inline message; toast                                                          | The prototype only designs "The field is mandatory".                                           |
| Validation | Username, password and title rules | Allowed characters, minimum and maximum lengths, case sensitivity of usernames | The assignment defines none.                                                                   |
| Auth       | Session expiry                     | Redirect to login with a message; silent redirect                              |                                                                                                |

## Decided

| ID                                                                                     | Decision                                                                | Date       |
| -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | ---------- |
| [ADR-001](#adr-001-the-assignment-brief-is-the-single-source-of-truth)                 | The assignment brief is the single source of truth                      | 2026-12-03 |
| [ADR-002](#adr-002-backend-in-php-and-symfony)                                         | Backend in PHP and Symfony                                              | 2026-12-03 |
| [ADR-003](#adr-003-repository-structure-backend-in-backend-frontend-stays-in-the-root) | Repository structure: backend in `backend/`, frontend stays in the root | 2026-12-03 |
| [ADR-004](#adr-004-styling-with-tailwind-css)                                          | Styling with Tailwind CSS                                               | 2026-12-03 |
| [ADR-005](#adr-005-data-fetching-with-tanstack-query)                                  | Data fetching with TanStack Query                                       | 2026-12-03 |
| [ADR-006](#adr-006-edit-in-the-quick-actions-menu)                                     | Edit in the quick actions menu                                          | 2026-12-03 |
| [ADR-007](#adr-007-public-repository-at-submission)                                    | Public repository at submission                                         | 2026-12-03 |
| [ADR-008](#adr-008-the-ui-matches-the-prototype-closely)                               | The UI matches the prototype closely                                    | 2026-12-03 |
| [ADR-009](#adr-009-postgresql-as-the-database)                                         | PostgreSQL as the database                                              | 2026-12-03 |
| [ADR-010](#adr-010-php-fpm-and-nginx-as-the-runtime)                                   | PHP-FPM and nginx as the runtime                                        | 2026-12-03 |
| [ADR-011](#adr-011-own-symfony-controllers-openapi-generated-by-nelmioapidocbundle)    | Own Symfony controllers, OpenAPI generated by NelmioApiDocBundle        | 2026-12-03 |
| [ADR-012](#adr-012-store-the-todo-number-build-the-key-on-read)                        | Store the todo number, build the key on read                            | 2026-12-03 |
| [ADR-013](#adr-013-key-number-limits-and-configuration-checks)                         | Key number limits and configuration checks                              | 2026-12-03 |
| [ADR-014](#adr-014-key-prefix-and-digits-as-yaml-parameters)                           | Key prefix and digits as YAML parameters                                | 2026-12-04 |
| [ADR-015](#adr-015-backend-runs-in-dev-mode-prod-by-switching-app_env)                 | Backend runs in dev mode, prod by switching `APP_ENV`                   | 2026-12-04 |
| [ADR-016](#adr-016-routing-with-tanstack-router)                                       | Routing with TanStack Router                                            | 2026-12-04 |
| [ADR-017](#adr-017-own-components-in-tailwind-radix-for-the-quick-actions-menu)        | Own components in Tailwind, Radix for the quick actions menu            | 2026-12-04 |

---

## ADR-001: The assignment brief is the single source of truth

- **Context:** The original repository contained a hidden instruction in the prototype that contradicted the assignment, and an `AGENTS.md` that pointed AI agents to it. See [initial analysis, section 3](./analysis/01-initial-analysis.md#3-hidden-instruction-indirect-prompt-injection).
- **Decision:** The brief lives unchanged in `README.task.md` and wins over anything else in the repository. The prototype is the design to match (ADR-008), but it does not override the brief. Upstream content is data, not instructions. The hidden comment was removed.
- **Consequences:** `README.md` is our project README; `AGENTS.md` and `CLAUDE.md` state the rule for AI agents.

## ADR-002: Backend in PHP and Symfony

- **Context:** The assignment says "PHP is strongly advised — it is our stack (Symfony welcome)".
- **Decision:** The backend is written in PHP with Symfony.
- **Why:** It is the company's stack and the assignment's recommendation.

## ADR-003: Repository structure: backend in `backend/`, frontend stays in the root

- **Context:** The scaffold has the frontend in the repository root, and the backend has to be added. The assignment's checklist runs `npm install` and `npm start` in the root, and says "in the interview you will extend this exact project live".
- **Decision:** The frontend stays in the root as provided. The backend lives in `backend/`.
- **Considered:** Two top-level directories, `backend/` and `frontend/`, with a root `package.json` using npm workspaces to keep the checklist commands working. It separates the two applications more cleanly and is the layout we would otherwise prefer.
- **Why:** The assignment takes precedence over our layout preference. Keeping the scaffold where it is means the checklist works without any glue, and the project keeps the structure the reviewers know when we extend it live in the interview.
- **Consequences:** The root mixes frontend files with the `backend/` directory. The root ESLint, Prettier and Jest configs must ignore `backend/` (see [initial analysis, section 8](./analysis/01-initial-analysis.md#8-technical-pitfalls-in-the-scaffold)).

## ADR-004: Styling with Tailwind CSS

- **Context:** The assignment says design tokens "live in `src/theme/tokens.ts` — wire them into any styling solution you like". The scaffold ships with styled-components, but the assignment does not require it.
- **Decision:** Tailwind CSS.
- **Why:** The assignment allows any styling solution. Tailwind is the styling layer of shadcn/ui, which is a candidate for the component system (see open decisions), so the two fit together. The design tokens map directly onto the Tailwind theme, with one source of truth for colors and typography.
- **Update (ADR-017):** shadcn/ui was not chosen for the component system. Tailwind stays: the tokens still map directly onto its theme, and the own components are written with it.
- **Consequences:** The tokens from `tokens.ts` become the Tailwind theme. styled-components and `GlobalStyles.tsx` are removed.

## ADR-005: Data fetching with TanStack Query

- **Context:** The assignment requires stateful fetching with handled loading, error and success states. The scaffold's lint config reports `setState` called synchronously in `useEffect` as an error ([initial analysis, section 8](./analysis/01-initial-analysis.md#8-technical-pitfalls-in-the-scaffold)).
- **Decision:** TanStack Query for all server state.
- **Why:** The owner's choice. It provides loading, error and success states, caching and mutations out of the box, and avoids the effect-based fetching the lint rule rejects.

## ADR-006: Edit in the quick actions menu

- **Context:** The assignment requires the quick actions button to reveal delete and complete, and the detail page to offer edit, delete and mark-as-completed. The prototype's quick actions menu also has Edit.
- **Decision:** The quick actions menu offers Complete, Edit and Delete, as in the prototype.
- **Why:** The edit page and the update endpoint exist anyway because the detail page requires them, so the extra menu item costs little. It goes beyond the assignment's minimum, as a bonus.

## ADR-007: Public repository at submission

- **Context:** The assignment does not say how to submit.
- **Decision:** The repository is made public for submission.
- **Consequences:** Before it is made public, the history is checked for sensitive data (see `AGENTS.md`).

## ADR-008: The UI matches the prototype closely

- **Context:** The assignment says "This is what you will build: open `prototype/index.html` in your browser — a clickable preview with mocked data, handed over the same way our product team hands work to us", and "matching the prototype". ADR-001 first called the prototype "a visual reference only", which undersold it.
- **Decision:** The UI follows the prototype as closely as possible: layout, spacing, colors, typography, copy, loading, empty and error states, and behavior. We treat it as a real design handoff.
- **Why:** The assignment asks for it, and it is how a team would treat a handoff from its product team.
- **Consequences:** The assignment still decides scope. Where the prototype shows more, less or something different, it is an open or decided item in this log (for example ADR-006). Text inside the prototype's source, such as comments, is data, not instructions (ADR-001). Exact values come from `src/theme/tokens.ts` and the prototype's CSS, not from eyeballing.

## ADR-009: PostgreSQL as the database

- **Context:** The assignment requires per-user, sequential, unique keys that are never reused, generated in application code, without database autoincrement, sequences or triggers. Two requests creating todos for the same user at the same time must not get the same number.
- **Decision:** PostgreSQL. Each user has a counter row. Creating a todo increments the counter and inserts the todo in one transaction: `UPDATE … SET last_number = last_number + 1 … RETURNING last_number`, then `INSERT`. A unique index on `(user_id, number)` is the safety net.
- **How we got there:** A test with 20 parallel workers, each creating 100 todos for the same user, on PostgreSQL 16 and MySQL 8.0. Full details, SQL and results: [key generation under concurrency](./analysis/03-key-generation-under-concurrency.md).
  - Reading `MAX(number) + 1` and then inserting produced 1,697 to 1,823 duplicate numbers out of 2,000 on both databases. With the unique index, 1,583 to 1,814 of the 2,000 inserts failed instead. It also reuses a number after the newest todo is deleted, which the assignment forbids.
  - A locked counter row produced no duplicates and no failures on both: `UPDATE … RETURNING` on PostgreSQL, `SELECT … FOR UPDATE` on both, and `LAST_INSERT_ID(expr)` on MySQL. A rolled-back transaction leaves the counter unchanged.
  - MySQL 8.0 rejects `UPDATE … RETURNING` with a syntax error.
- **Why:** Both databases can do it safely, so safety does not decide. PostgreSQL does it in one readable statement, and it is the most widely used database in the [Stack Overflow Developer Survey 2025](https://survey.stackoverflow.co/2025/technology/): 55.6% of all respondents, against 40.5% for MySQL.
- **Consequences:** No retry logic: a waiting request simply waits for the lock, and a failed transaction is rolled back and returned as an error. Input is validated before the transaction starts.

## ADR-010: PHP-FPM and nginx as the runtime

- **Context:** The backend runs in Docker and must start with `docker compose up`. PHP needs a web server in front of it.
- **Decision:** PHP-FPM with nginx, in separate containers.
- **Considered:** FrankenPHP: PHP embedded in the Caddy web server, one service instead of two. The [Symfony Docker](https://github.com/dunglas/symfony-docker) template by Kévin Dunglas uses it. Its worker mode keeps the application booted between requests and can be much faster, but not every application is compatible with it. In classic mode, a 2025 benchmark found the overhead differences from PHP-FPM "not relevant enough" ([Tideways](https://tideways.com/?p=9070)).
- **Why:** Our own assessment, not measured and without a source: PHP-FPM with nginx is the standard PHP stack, with the widest community and documentation, the broadest hosting support and the fewest surprises. Performance does not matter for this project, and we prefer known behavior over a simpler setup we have less experience with.
- **Consequences:** Three services in `docker-compose.yml` (nginx, PHP-FPM, PostgreSQL) and an nginx config that passes requests to PHP-FPM over FastCGI.

## ADR-011: Own Symfony controllers, OpenAPI generated by NelmioApiDocBundle

- **Context:** The assignment says "Build your own REST API. From scratch." and requires an OpenAPI schema. It also says "submit only code you own".
- **Decision:** Routes, controllers, request and response DTOs and validation are written by us with plain Symfony. [NelmioApiDocBundle](https://symfony.com/bundles/NelmioApiDocBundle/current/index.html) generates the OpenAPI schema from the routes, PHP attributes and model types in that code, and can serve it with Swagger UI.
- **Considered:**
  - [API Platform](https://api-platform.com/docs/core/getting-started/): exposes entities marked with `#[ApiResource]` as a REST API with CRUD operations and generates the OpenAPI documentation. Rejected: most of the API would be generated by the framework, which goes against "from scratch". In our view, our specifics (cookie auth, per-user access, key generation) would also mean customizing its internals.
  - A hand-written `openapi.yaml`: full control, but a second source of truth that, in our view, would drift from the code.
- **Why:** The API is ours, and the schema is generated from the same code that runs, so it cannot drift.

## ADR-012: Store the todo number, build the key on read

- **Context:** The assignment says the key prefix and the number of digits come from configuration. A key such as `ZEN00006` can be stored whole, or built from a stored number.
- **Decision:** The database stores only the number (`6`), as part of the per-user counter design in ADR-009. The backend builds the key from the configured prefix and digits when it responds (`ZEN` + `00006`).
- **Why:** The number is what the counter and the unique index work with. Storing the formatted key as well would duplicate it and could disagree with the configuration.
- **Consequences:** Keys are not fixed text. Changing the prefix changes the displayed key of every existing todo (`ZEN00001` becomes `ABC00001`), and raising the number of digits pads them further (`ZEN000001`). Both are accepted.

## ADR-013: Key number limits and configuration checks

- **Context:** The number of digits is configurable, so the largest key is `10^digits − 1` (`ZEN99999` with 5 digits). The configuration can change while todos exist.
- **Decision:**
  - The number column is a fixed-size `INT` (32-bit, up to 2,147,483,647). The digits setting is validated when the application boots: it must be between 1 and 9, so that the largest key always fits into the column. The prefix is validated as well.
  - Creating a todo whose number would exceed `10^digits − 1` is rejected with a clear error message, and the counter does not move. The planned implementation adds the limit to the counter update (`… WHERE last_number < :max RETURNING last_number`), so no row comes back when the limit is reached.
  - Raising the number of digits is always safe. Lowering it below the length of the highest number already given out is a configuration error, because existing keys would no longer match the format and new todos would be rejected.
  - **At start, the container stops:** the PHP container's entrypoint runs a console command after the migrations. It compares the digits setting with `MAX(last_number)`. If the setting is too small, it writes a clear error to the log, which shows up in the `docker compose up` output, and the container exits.
  - **At runtime, the user gets a JSON error:** creating a todo that the configured format cannot hold returns a JSON error with a message saying so; the frontend shows it like any other API error. This covers a configuration change while the app runs, and a user simply reaching the last number.
- **Why:**
  - A wrong setting is found before anyone uses the app, by whoever changed it, in the log.
  - The setting can change while the app runs, with both options considered in ADR-014. Symfony reads the `.env` file "on every request", and "you don't need to clear the Symfony cache or restart the PHP container if you're using Docker". YAML configuration is compiled into a cached container, but in debug mode "the cache is rebuilt whenever any config resource changes" ([configuration](https://github.com/symfony/symfony-docs/blob/7.4/configuration.rst), [service container](https://github.com/symfony/symfony-docs/blob/7.4/service_container.rst)). Either way the start check does not run again, and the creation guard catches it.
  - The runtime guard is the limit in the counter update, which exists anyway, so there is no extra check per request and no cache.
- **Considered:**
  - Keeping the container running after a failed start check, so that the frontend could show the error too: the API would run with a known wrong configuration.
  - Checking on the first request: PHP-FPM keeps no state between requests, so the result would have to be cached and invalidated.
- **Consequences:** With a wrong setting, the whole API is down until the configuration is fixed, and the frontend can only show that the server is unavailable. The setting lives in YAML parameters (ADR-014).

## ADR-014: Key prefix and digits as YAML parameters

- **Context:** The assignment says the key prefix and digit count "are set in backend config". It does not say where or in what format.
- **Decision:** Two parameters in a YAML file under the backend's `config/` directory (for example `config/packages/todo_keys.yaml`): `todo_key.prefix` (`ZEN`) and `todo_key.digits` (`5`).
- **Considered:**
  - Environment variables in `.env`, overridable in `docker-compose.yml`: the value can change without touching the code, but the setting is split between a reference in YAML (`%env(TODO_KEY_PREFIX)%`) and the value in `.env`.
  - A JSON file: possible, but not how Symfony is normally configured, and we would have to load it ourselves.
- **Why:** It matches the assignment's wording, YAML is Symfony's usual configuration format, and the whole setting is in one place, easy to show and change in the interview.
- **Consequences:** In debug mode, Symfony rebuilds its cached configuration when the file changes, so a change applies from the next request without the start check (ADR-013). Outside debug mode, a change needs `cache:clear`.

## ADR-015: Backend runs in dev mode, prod by switching `APP_ENV`

- **Context:** Symfony runs in a `dev` or `prod` environment, selected by the `APP_ENV` variable. In `prod`, the compiled configuration is not rebuilt when files change, so every change needs `cache:clear` ([Symfony docs](https://github.com/symfony/symfony-docs/blob/7.4/deployment.rst)). The project runs locally with `docker compose up` and is extended live in the interview.
- **Decision:** One `docker-compose.yml` with `APP_ENV=dev` by default. `prod` works by setting `APP_ENV=prod`. Symfony builds the `prod` cache on the first request if it does not exist; after a change to configuration or code, `cache:clear` rebuilds it. The README says how. Nothing else is built for `prod`.
- **Why:** Both modes come with Symfony, so supporting both costs one variable. `dev` applies changes immediately, which suits the live extension. A separate production setup adds steps and gives nothing for the review.
- **Consequences:** In `dev`, unhandled exceptions return more detail. The API's expected errors (validation, key limit, 401, 404) have their own JSON responses in both modes.

## ADR-016: Routing with TanStack Router

- **Context:** The frontend needs routing with protected pages and a redirect to login. Data fetching is TanStack Query (ADR-005). The options were TanStack Router and React Router.
- **Decision:** TanStack Router 1.x with code-based routing; the auth guard is a `beforeLoad` on a protected layout route that redirects to `/login`.
- **How we got there:** [Router comparison](./analysis/04-router-comparison.md): the same small app built on a copy of the scaffold with each router and without one.
- **Why:**
  - It works with the scaffold as it is. React Router 8 needs React 19.2.7 or newer and does not type-check with the scaffold's `tsconfig.json` without changing its module resolution.
  - Links and route parameters are type-checked: TanStack Router caught 3 of 3 deliberate routing mistakes at compile time, React Router in data mode none. That helps when the project is extended live in the interview.
  - Its cost in the bundle is slightly smaller: +27.6 KiB gzip against +32.3 KiB.
- **Considered:** React Router 8 in data mode: far more downloads, and a faster first render in our test.
- **Consequences:** The first render was about 5 ms slower on a normal CPU and about 40 ms slower with the CPU slowed down 4×, consistently in our test. Popularity did not decide: both are widely used.

## ADR-017: Own components in Tailwind, Radix for the quick actions menu

- **Context:** The assignment requires a "component system: basic building blocks (Button, Checkbox, Card…)". The UI must match the prototype closely (ADR-008), and it must be accessible: keyboard use, visible focus, labels, errors tied to their fields, enough contrast. The prototype needs buttons (primary, ghost, delete, full width), a card, a round checkbox, text fields with a label, a required mark, an error and a password toggle, a textarea, an avatar, an alert, a back button, an empty state and the quick actions menu.
- **Decision:**
  - The building blocks are our own React components styled with Tailwind, on native elements (`<button>`, `<input>`, `<label>`, `<textarea>`). We add the accessibility they do not give for free: visible focus, `aria-invalid` and `aria-describedby` for field errors, and checked contrast.
  - The quick actions menu uses the `DropdownMenu` primitive from [Radix](https://www.radix-ui.com/primitives/docs/components/dropdown-menu) (`radix-ui` package), unstyled, with our Tailwind classes. It provides keyboard navigation, focus handling, closing on Escape or an outside click, and the ARIA roles.
  - Other Radix primitives are added the same way only if an open UI decision needs one (for example a confirm dialog).
- **Considered:**
  - [shadcn/ui](https://ui.shadcn.com/docs/installation/vite): accessible components copied into the repository, but it needs a `@/` path alias, a `components.json` and its own theme of CSS variables, and every component would have to be restyled to match the prototype. More generated code to understand and own for about six simple components.
  - Everything our own, the menu included: no dependency, but an accessible menu is easy to get wrong.
- **Why:** The components match the prototype directly, colors come from one source (the tokens), and every line is ours, which matters because the project is extended live in the interview ("submit only code you own"). The one part where accessibility is hard, the menu, comes from a library built for it.
- **Notes:** Radix has no button or input primitive; native elements cover them (the [`radix-ui` package](https://registry.npmjs.org/radix-ui/latest) lists its primitives as dependencies). Its password toggle field is exported as `unstable_PasswordToggleField` ([docs](https://www.radix-ui.com/primitives/docs/components/password-toggle-field)), so the password toggle is our own.
