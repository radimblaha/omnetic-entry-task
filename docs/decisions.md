# Decisions

Architecture decision record (ADR) for Zentask. The tracker at the top lists what is still open; decided items get a numbered entry below with the reasons.

The assignment in [README.task.md](../README.task.md) always takes precedence. Where a decision goes beyond it or interprets a gap in it, the entry says so.

**How to update:** when an open item is decided, remove it from the open table, add a row to the decided index and write an ADR entry with the context, the decision and why.

---

## Open decisions

| Area     | Topic                   | Options                                                                                          | Notes / next step                                                                                                                                                                                                                                                                      |
| -------- | ----------------------- | ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Backend  | CSRF protection (bonus) | Symfony built-in CSRF; own double-submit cookie                                                  |                                                                                                                                                                                                                                                                                        |
| Auth     | Login mechanism         | Symfony's `json_login` authenticator on the firewall; own controller calling `Security::login()` | Needs a deeper look. `json_login` checks the password and starts the session, and works with `login_throttling`, but the firewall handles the endpoint, so the OpenAPI schema probably has to describe it by hand. An own controller is all our code.                                  |
| Backend  | Password hashing        | `auto` (bcrypt today); `sodium` (Argon2id)                                                       | bcrypt reads only 72 bytes, NIST wants a maximum of at least 64 characters. To check: sodium in the PHP image, what `auto` picks, the built-in maximum length, Argon2id parameters against OWASP. Sets the maximum password length.                                                    |
| Frontend | Form validation         | Own code; Zod schemas; Zod with React Hook Form                                                  | **Preferred:** Zod for the schemas. Whether to add React Hook Form needs a closer look. A direct `zod` dependency must be a version without [GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5) (see [initial analysis, 4.2](./analysis/01-initial-analysis.md)). |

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
| [ADR-018](#adr-018-a-login-lasts-30-days-no-inactivity-timeout)                        | A login lasts 30 days, no inactivity timeout                            | 2026-12-04 |
| [ADR-019](#adr-019-registration-logs-in-generic-login-error-attempt-limits)            | Registration logs in, generic login error, attempt limits               | 2026-12-04 |
| [ADR-020](#adr-020-sessions-stored-in-postgresql)                                      | Sessions stored in PostgreSQL                                           | 2026-12-04 |
| [ADR-021](#adr-021-username-and-password-rules)                                        | Username and password rules                                             | 2026-12-04 |
| [ADR-022](#adr-022-username-in-the-top-bar-and-greeting-logout-in-the-avatar-menu)     | Username in the top bar and greeting, logout in the avatar menu         | 2026-12-04 |
| [ADR-023](#adr-023-todo-title-and-description-rules)                                   | Todo title and description rules                                        | 2026-12-04 |
| [ADR-024](#adr-024-delete-with-confirmation-and-soft-delete-no-undo)                   | Delete with confirmation and soft delete, no undo                       | 2026-12-04 |
| [ADR-025](#adr-025-todo-list-two-line-descriptions-order-two-empty-states)             | Todo list: two-line descriptions, order, two empty states               | 2026-12-04 |
| [ADR-026](#adr-026-form-errors-error-toasts-and-unsaved-changes)                       | Form errors, error toasts and unsaved changes                           | 2026-12-04 |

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

## ADR-018: A login lasts 30 days, no inactivity timeout

- **Context:** The assignment asks for cookie-based auth and says nothing about how long a login lasts. [NIST SP 800-63B rev. 4](https://pages.nist.gov/800-63-4/sp800-63b.html) sets reauthentication limits per assurance level: at AAL1 the overall timeout "SHOULD be no more than 30 days" and "An inactivity timeout MAY be applied but is not required" (section 2.1.3); at AAL2 it is 24 hours overall and 1 hour of inactivity (section 2.2.3). Session activity resets the inactivity timeout (section 5.2). The [OWASP Session Management Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) gives 15–30 minutes of inactivity and 4–8 hours overall as common values for low-risk applications.
- **Decision:**
  - A login lasts 30 days from the moment the user logs in (AAL1). There is no inactivity timeout and no "remember me" option.
  - The server enforces the limit: the login time is stored in the session and checked on every request; an older session is invalidated and the request gets a 401. Cookie expiry is not the enforcement: NIST says it "SHALL NOT be relied upon to enforce session timeouts" (section 5.1.1).
  - The session cookie is `HttpOnly` (Symfony's default, `cookie_httponly: true`, [framework reference](https://github.com/symfony/symfony-docs/blob/7.4/reference/configuration/framework.rst)), `Secure` when served over HTTPS (`cookie_secure: auto`, the default per [session.rst](https://github.com/symfony/symfony-docs/blob/7.4/session.rst)) and `SameSite=Strict`.
  - When a request from the running app gets a 401, the frontend goes to the login page and shows "You've been logged out. Please log in again." When the app starts without a session, it shows the login page without a message.
- **Why:** A todo app is low risk, and being logged out after a lunch break would be more annoying than useful. AAL1 is the level NIST defines for this (our assessment). One neutral message covers every way a running app can lose its session (the 30-day limit, logout in another tab), so the backend does not have to tell the reasons apart. The cookie flags make the cookie hard to steal, which is the cheap protection for a long session: JavaScript cannot read it, and it is not sent from other sites. `Strict` costs nothing here (our reasoning): it drops the cookie on top-level navigations from other sites, which OWASP says "can disrupt legitimate navigation into an application" ([CSRF Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)), but the SPA's HTML needs no cookie, and its API requests come from our own page, so they carry the cookie.
- **Implementation notes, easy to miss:**
  - **`gc_maxlifetime` must be set to 30 days (2592000 s).** PHP's default is 1440 s, "24 minutes" ([PHP manual](https://www.php.net/manual/en/session.configuration.php)), and Symfony uses the `php.ini` value when `framework.session.gc_maxlifetime` is not set ([framework reference](https://github.com/symfony/symfony-docs/blob/7.4/reference/configuration/framework.rst)). Garbage collection deletes sessions that were not saved for longer than that, which would turn the default into a 24-minute inactivity timeout.
  - **`cookie_lifetime` must be set to 30 days too.** PHP's default `0` means "until the browser is closed" (PHP manual), so closing the browser would log the user out.
  - **Garbage collection is not the 30-day check.** It runs with a probability (`gc_probability` / `gc_divisor`, 1/100 by default per the PHP manual), and some systems set `gc_probability` to `0` ([session.rst](https://github.com/symfony/symfony-docs/blob/7.4/session.rst)). It only cleans up storage; the explicit check on each request enforces the limit.
- **Considered:**
  - An inactivity timeout (OWASP's 15–30 minutes, or several days): not required at AAL1, and a "due to inactivity" message would be wrong for the other ways a session ends.
  - A "remember me" checkbox: the prototype has none, and a 30-day session makes it unnecessary.
- **Consequences:**
  - A stolen session cookie works until the 30 days are over or the user logs out; logout invalidates the session on the server.
  - The frontend and the API must be on the same site. The port does not count, the scheme does ([MDN, Site](https://developer.mozilla.org/en-US/docs/Glossary/Site)), so `http://localhost:5173` and `http://localhost:8000` should be the same site; MDN does not mention `localhost`, so this is checked during implementation.
  - `SameSite` does not replace CSRF protection: OWASP calls it "a defense-in-depth control" that "does not replace a proper CSRF defense in most deployments". CSRF stays an open decision.
  - Sessions are stored in PostgreSQL (ADR-020).

## ADR-019: Registration logs in, generic login error, attempt limits

- **Context:** The prototype logs the user in right after registration. Registration collects only a username and a password, so there is no email to verify. The [OWASP Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html) says "an application must respond with a generic error message regardless of whether" the user ID or password was incorrect or the account does not exist. Neither NIST SP 800-63B nor the OWASP cheat sheets we read say whether a user should be logged in after registration.
- **Decision:**
  - After a successful registration the user is logged in, as in the prototype, with Symfony's `Security::login()` ([security.rst](https://github.com/symfony/symfony-docs/blob/7.4/security.rst)).
  - The session ID is renewed on login and on registration. OWASP requires renewing it "after any privilege level change" (Session Management Cheat Sheet). The Symfony docs we read do not say whether this happens by default, so a test checks it.
  - A failed login shows one generic message above the form, whether the username or the password was wrong.
  - Registration says when a username is taken; without email verification this cannot be avoided. Attempt limits are therefore the protection against probing which usernames exist:
    - login: Symfony's `login_throttling` on the firewall (5 attempts per minute by default; a custom limiter can count per IP and per username and IP, per security.rst),
    - registration: the RateLimiter component used directly.
  - The exact limits are set during implementation.
- **Why:** The user has just chosen the password, so asking for it again right away adds a step without adding security (our reasoning). The generic message and the attempt limits follow OWASP.

## ADR-020: Sessions stored in PostgreSQL

- **Context:** A login lasts 30 days (ADR-018). By default PHP stores sessions as files, here inside the PHP container. PostgreSQL is already part of the stack (ADR-009).
- **Decision:** Sessions are stored in PostgreSQL with Symfony's `PdoSessionHandler` ([session.rst](https://github.com/symfony/symfony-docs/blob/7.4/session.rst)). The `sessions` table is created by a Doctrine migration.
- **Considered:** Files in the PHP container, PHP's default. When the container is recreated (for example `docker compose down` and `up`, or a new build), the files are gone and everyone is logged out. With 30-day logins this matters more.
- **Why:** Sessions survive restarting and recreating the PHP container, and they live in the database we already run, with no extra service.
- **Consequences:**
  - The session lifetime settings from ADR-018 apply here too: the handler stores each session's lifetime and its garbage collection deletes expired rows.
  - Sessions can be deleted in the database. The table has only `sess_id`, `sess_data`, `sess_lifetime` and `sess_time` (session.rst), no user ID, so a future "log out of all devices" needs more than deleting rows, for example a column with the user or a session version stored on the user.
  - Removing the database volume (`docker compose down -v`) logs everyone out, which is expected.

## ADR-021: Username and password rules

- **Context:** The assignment defines no rules, and the prototype only checks that both fields are filled in. ADR-021 to ADR-026 are product decisions: the prototype and the assignment leave them open, and the owner decided them without asking the product team.
- **Decision:**
  - **Username:** 3 to 32 characters: lower-case letters `a`–`z`, digits and `. _ -`, not starting or ending with `.`, `_` or `-`. Spaces around it are trimmed. Anything else, upper-case letters included, is rejected with an error under the field. The registration form shows the allowed characters as a hint under the field, for example "3–32 characters: lowercase letters a–z, digits and . \_ -". At login the username is not converted: a username typed in upper case does not match, and the login fails with the generic message (ADR-019).
  - **Password:** at least 15 characters, no composition rules (no required capitals, digits or symbols), all characters allowed including Unicode and spaces, each Unicode code point counted as one character, normalized to NFC, never trimmed or truncated. The registration form shows the hint "At least 15 characters." under the field. The show-password toggle from the prototype stays.
  - The maximum password length is set by the password hashing decision, which is still open.
- **Why:** The password rules follow [NIST SP 800-63B rev. 4](https://pages.nist.gov/800-63-4/sp800-63b.html), section 3.1.1.2: passwords used as the only factor "SHALL … be a minimum of 15 characters", verifiers "SHALL NOT impose other composition rules", and "SHALL offer guidance" when the user chooses a password. The [OWASP Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html) says the same about length and composition. The username rules are our choice. Plain ASCII avoids the problems of comparing, normalizing and changing the case of other scripts (for example the Turkish dotted and dotless i, or a German ß becoming "SS" in upper case), and with lower case only, no two accounts can differ only in case. Rejecting upper case instead of converting it means the stored username is exactly what the user typed. No separator at the start or end keeps the avatar initials (ADR-022) from coming out empty. 32 characters still fit the top bar on a wide screen.
- **Consequences:** NIST also requires checking new passwords against a blocklist. That check is knowingly deferred: [README, Considered extensions](../README.md#considered-extensions).

## ADR-022: Username in the top bar and greeting, logout in the avatar menu

- **Context:** The prototype shows the user's name in three places: the initials "AB" in the avatar and the full name "Anette Black" next to it, in the top bar of every page after login, and "Hello Anette!" above the list. Registration collects only a username and a password. The prototype has no logout.
- **Decision:**
  - The app shows only the username. The top bar shows it next to the avatar, cut with an ellipsis when it does not fit, and the list greets "Hello anette.black!".
  - The avatar shows initials from the username: split it at `.`, `_` and `-`; one part gives its first character ("anette" → "A"), more parts give the first character of the first and the last part ("anette.black" → "AB"). The initials are upper case, as in the prototype.
  - Clicking the avatar opens a menu with "Log out". It uses the same Radix `DropdownMenu` as the quick actions menu (ADR-017).
- **Why:** The registration form stays as in the prototype, and there is no name to store and validate. The avatar is where users usually look for their account and logout, and the menu reuses a component we already have.
- **Considered:** An optional "Name" field at registration (or first and last name). The top bar and greeting would match the prototype more closely, but every combination of a missing first or last name needs its own rule for the greeting and the initials, for a field the assignment does not ask for.
- **Consequences:**
  - The greeting and the top bar show a lower-case username ("Hello anette.black!") where the prototype shows a name.
  - The initials are a small pure function with edge cases (one part, several parts, digits), a good fit for the tested utility the assignment requires.

## ADR-023: Todo title and description rules

- **Decision:**
  - **Title:** required, trimmed, a whitespace-only title is rejected, a single line, at most 255 characters.
  - **Description:** optional, trimmed, at most 5,000 characters, line breaks allowed.
- **Why:** The prototype marks the title as mandatory and the description as optional. 255 characters is the usual limit for a one-line summary; 5,000 is generous for a todo and keeps requests small. Both numbers are our choice.
- **Consequences:** The backend validates the rules, and the frontend checks the same limits before submitting.

## ADR-024: Delete with confirmation and soft delete, no undo

- **Context:** The prototype deletes a todo immediately. A deleted todo cannot come back, and its key is never given out again (ADR-009).
- **Decision:**
  - Delete, from the quick actions menu and from the detail, asks for confirmation in a dialog first.
  - The delete is soft: the todo stays in the database, marked as deleted. A deleted todo is not listed and returns 404, the same as another user's todo.
  - There is no undo.
  - Purging soft-deleted todos is not addressed now.
- **Why:** The dialog protects against a misclick on an action that cannot be reversed in the app. Soft delete keeps the data, so restoring a todo later is possible without changing the model. Undo was considered (a toast with "Undo" after deleting) and dropped to keep the scope small: [README, Considered extensions](../README.md#considered-extensions).
- **Consequences:**
  - Every todo query filters out deleted todos.
  - The confirm dialog is a Radix primitive added as ADR-017 foresees.

## ADR-025: Todo list: two-line descriptions, order, two empty states

- **Decision:**
  - **Description in the list:** at most two lines, cut with an ellipsis. The detail shows the full text.
  - **Order:** To-do oldest first, as in the prototype. Completed most recently completed first.
  - **Empty states:**
    - A user with no todos at all sees an invitation to create the first one.
    - A user whose todos are all completed sees "You are amazing!" as in the prototype.
- **Why:**
  - The assignment says the detail shows the todo "in full length", which suggests the list does not.
  - Oldest first keeps the longest-waiting todos on top. Most recently completed first keeps a todo that was just completed visible and easy to mark as incomplete again.
  - The prototype shows "You are amazing! There is no more task to do." even to a new user who has never created a todo, which does not fit.
- **Consequences:**
  - A todo stores when it was completed, to order the Completed section.
  - The copy for the new-user empty state is ours, in the prototype's tone.

## ADR-026: Form errors, error toasts and unsaved changes

- **Context:** The prototype designs only one error, "The field is mandatory", under the field.
- **Decision:**
  - **Field errors** (missing value, too long, invalid characters, username taken) are shown under the field in the same style, and checked when the form is submitted, as in the prototype.
  - **A failed login** shows one generic message above the form (ADR-019).
  - **Other errors** (server or network failure) are shown in a toast with the message, without a retry button.
  - **The copy** for all messages is ours, in the prototype's tone.
  - **Unsaved changes:** "Discard changes" and the back button ask for confirmation only when the form was changed.
- **Why:** Field errors stay where the user is looking, as the prototype designs them. A toast covers every other failure in one place. A retry button would add a state to every request without much benefit: the user can repeat the action. Asking only after a change avoids a dialog on every exit.
- **Consequences:** The app needs a toast component, added like the other building blocks (ADR-017). The unsaved-changes dialog reuses the confirm dialog from ADR-024.
