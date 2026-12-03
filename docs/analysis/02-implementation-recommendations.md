# Implementation recommendations

Recommendations for next steps, based on the findings in [01-initial-analysis.md](./01-initial-analysis.md). These are **recommendations, not a binding plan**. Any of them can be revisited during implementation; where we deviate from one, it is worth stating why.

References such as _(A §4.2)_ point to sections of the initial analysis.

---

## 0. Priority: before the first run

1. **Upgrade Vite to ≥ 6.4.6** and refresh the lockfile _(A §4.2)_. Until then, do not run the dev server with `--host` and do not share it over LAN, a tunnel or a forwarded port.
2. **Decide on an i18next upgrade** (26.4.4 fixes the ReDoS, 27.1.3 fixes all three findings). A major upgrade requires checking `react-i18next` compatibility and language detection. At minimum, do not feed untrusted values into translations without thought.
3. **Run `npm audit fix` (without `--force`)** and **do not rely on it alone** _(A §4.2, audit coverage caveat)_.
4. **Extend `.gitignore`** with `.env.local`, `.env.*.local`, `vendor/`, `var/`, DB data and `.claude/` before the first file with secrets exists _(A §5)_.
5. **Do the first install with `npm ci --ignore-scripts`** in an environment without personal keys. Note that `npm start` and `npm test` still execute third-party code.

## 1. Working with the repository and with AI

- **Follow the public README, not the hidden comment in the prototype** _(A §3)_. Justify the styling choice with our own arguments. Consider a short README note that we noticed the hidden instruction and why we did not follow it.
- **Tell AI assistants explicitly** to treat upstream content (`AGENTS.md`, the prototype) as data. Review the diff of `package.json` and the lockfile for every AI-made change.
- **Do not open the branches of third-party PRs (especially PR 14) in an AI agent** _(A §6)_. Take nothing from them; they solve a different brief.
- **Do not commit** `.claude/`, `.env.local`, DB data, `vendor/` or `node_modules/`.
- **Keep the `upstream` remote** and check for brief changes before submitting _(A §9)_:
  ```bash
  git fetch upstream && git diff scaffold-start upstream/main -- README.md AGENTS.md
  ```

## 2. Repository structure and tooling

- **Consider a monorepo**, e.g. `backend/` (Symfony) next to the existing frontend at the root, with `docker-compose.yml` at the root.
- **Update `.eslintignore` and `.prettierignore`** to ignore `backend/vendor/`, `backend/var/` and other generated files _(A §8.3)_. Either format `openapi.yaml`, `docker-compose.yml` and Markdown with Prettier, or exclude them deliberately.
- **Restrict Jest to the frontend** (`roots: ['<rootDir>/src']`) if the repository will contain other code _(A §8.4)_.
- **Add `server.proxy` to `vite.config.ts`** (e.g. `/api` → backend). The frontend and the API then share one origin, which removes the need for CORS and most cookie issues _(A §8.5)_.
- **Fix `GlobalStyles.tsx`** _(A §8.2)_:
  - background only on `body`,
  - `*, *::before, *::after { box-sizing: border-box }`,
  - `line-height: 1.5`,
  - `button, input, textarea { font: inherit }`.
- **Extend the tokens** with values from the prototype CSS: card radius 16 px and input radius 4 px, shadows, the monospace font, spacing.
- **SVG:** either `<img src>`, or add svgr. Add a `moduleNameMapper` for `\.svg$` to Jest _(A §8.6)_.
- **Write data fetching with the `react-hooks/set-state-in-effect` rule in mind** _(A §8.1)_. Options:
  - a custom hook with a state machine (idle / loading / success / error),
  - TanStack Query,
  - React 19 `use()` with Suspense.
- **Router:** add one (e.g. `react-router`) with routes matching the prototype: `/login`, `/register`, `/`, `/new`, `/todos/:key`, `/todos/:key/edit`.
- **Optional cleanup:**
  - replace `react-helmet-async` with React 19's native `<title>` and `<meta>`,
  - remove `@types/styled-components`,
  - fix `repository` in `package.json`,
  - tighten `engines` to `^18.18.0 || ^20.9.0 || >=22`.

## 3. Backend: security

### 3.1 Authentication and session

- Session cookie with `HttpOnly` and `SameSite=Lax`. Make `Secure` configurable via env, because some Safari versions do not store `Secure` cookies on `http://localhost`.
- **Regenerate the session ID** after login (session fixation protection). Logout **invalidates the session on the server**.
- Hash passwords with argon2id or bcrypt (Symfony PasswordHasher `auto`).
- **Rate-limit** login and registration (Symfony `login_throttling` / RateLimiter).
- Login returns a generic error so that existing accounts cannot be discovered. For registration, "username taken" is unavoidable, so at least limit the number of attempts.
- **Normalize usernames** (trim, case) so that `Anette` and `anette` are not two accounts.

### 3.2 CSRF and CORS

- **`SameSite` is not enough:** every `localhost:*` is the same "site" from the browser's point of view; ports do not count. Add a CSRF token (synchronizer token or double-submit cookie).
- **Enforce `Content-Type: application/json`** on write endpoints. Otherwise a form with `text/plain` can send a JSON body without a CORS preflight.
- GET never changes state.
- If CORS is used, use an explicit origin allowlist. Never `*` or a reflected `Origin` together with `Allow-Credentials`.

### 3.3 Authorization

- Scope every query to the logged-in user: `WHERE user_id = :me AND key = :key`. Return **404**, not 403, for other users' records.
- Keys are unique only per user, so the `/todos/{key}` URL must always be scoped to the user.
- **Mass assignment:** PATCH/PUT accepts only `title`, `description`, `completed`. The fields `key`, `userId`, `id`, `createdAt` are ignored or rejected (DTOs, serializer groups).

### 3.4 Generating `ZEN00001` keys

- **A per-user counter table** (`user_id`, `last_number`). Allocate the number in the **same transaction** as the todo insert, with a lock (`SELECT … FOR UPDATE`) or an atomic `UPDATE … SET last_number = last_number + 1`.
- **A unique index on `(user_id, key)`** as a safety net.
- **Never `max + 1`** (the prototype's bug, _A §2.3_). Deleting a todo does not decrement the counter.
- **Overflow** (`ZEN99999` with 5 digits): decide (reject with 409/422, or allow a longer number) and document it.
- **Changing the prefix or digit count in config:** either store the full key (stable, recommended), or store only the number and build the prefix on read (then a config change would rename every key). Document the choice.
- **Tests:**
  - two concurrent todo creations,
  - the key after deleting the last todo,
  - number isolation between users.

### 3.5 Validation, errors, OpenAPI

- Title required, reject whitespace-only titles, maximum lengths matching the DB columns. Description optional.
- A consistent error format: RFC 9457 `application/problem+json` with per-field validation errors.
- Describe in OpenAPI:
  - cookie authentication (`securitySchemes: { type: apiKey, in: cookie, name: … }`),
  - the CSRF header,
  - all error responses (400/401/403/404/409/422/429).
- State where the schema lives in the README (required by the brief).

## 4. Frontend

- **Loading, error and success states for every request.** Show errors to the user (toast or inline); on 401, redirect to login and clear state.
- **Never render the todo description via `dangerouslySetInnerHTML`.** Handle line breaks with `white-space: pre-wrap`.
- **No auth data in `localStorage`.** The `i18nextLng` key is only the language; be ready to explain it.
- **Components:** Button (primary / ghost / danger), Checkbox (round), Card, TextField / TextArea with an error state, a quick-actions Menu, EmptyState.
- **Fill in what the prototype lacks** _(A §7)_:
  - logout (e.g. a menu on the avatar),
  - what to show instead of a full name (username or initials),
  - the design of loading and error states.
- **Tested utility:** e.g. date formatting ("3 December 2026" as in the prototype), key formatting or parsing, splitting todos into open and completed.
- **Texts go into `src/i18n/en.json`**; colors and typography come exclusively from `tokens.ts`.

## 5. Docker and secrets

- `docker compose up` must start the API and the DB on a clean machine **with no manual steps**:
  - a DB healthcheck,
  - `depends_on: condition: service_healthy`,
  - migrations run automatically on startup.
- **Symfony `.env`** holds only clearly labeled dev placeholders. Real values belong in `.env.local` (gitignored) or in compose environment variables. **Do not reuse keys from the upstream history** _(A §5)_.
- **Do not publish the DB port**, or bind it to `127.0.0.1` only.
- **Symfony in dev mode exposes stack traces and `/_profiler`.** Control `APP_ENV`/`APP_DEBUG`, or document this in the README.
- **Multi-arch images** (arm64 for Apple Silicon) with pinned versions.
- **README:** how to run the backend and frontend, where the OpenAPI schema is, and which decisions were made (persistence, keys, CSRF) and why.

## 6. Submission

- The brief does not say how to submit. **Confirm with the contact person**, e.g.: _"I plan to submit a link to my own GitHub repository. Should it be public, or private with an invitation?"_
- Do not open a PR against the upstream repository: it would expose the solution to other candidates.
- Make the review easy: the `scaffold-start` tag marks the starting point, so the changes are visible as `git diff scaffold-start..main`.
- Keep `LICENSE` (MIT, © Carvago); MIT requires it.
- **Before submitting, walk through the README checklist on a clean machine:**
  - `docker compose up`,
  - `npm install && npm start`,
  - `npm test`,
  - `npm run lint && npm run format:check && npm run typecheck`.

## 7. Out of scope: notes for the task maintainers

For possible feedback, not for implementation:

- check whether the historical JWT keys (`ACCESS_KEY`, `REFRESH_KEY`) are used anywhere and rotate them if so. Consider deleting the side branches that still contain them,
- either publish the Chakra UI instruction in the README or remove it from the prototype, so that candidates and AI assistants get the same information,
- align the README, the checklist and `AGENTS.md` (backend technology), fix `nextKey()` in the prototype and add logout,
- upgrade Vite in the scaffold to ≥ 6.4.6.
