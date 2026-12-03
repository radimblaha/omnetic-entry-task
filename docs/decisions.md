# Decisions

Architecture decision record (ADR) for Zentask. The tracker at the top lists what is still open; decided items get a numbered entry below with the reasons.

The assignment in [README.task.md](../README.task.md) always takes precedence. Where a decision goes beyond it or interprets a gap in it, the entry says so.

**How to update:** when an open item is decided, remove it from the open table, add a row to the decided index and write an ADR entry with the context, the decision and why.

---

## Open decisions

| Area       | Topic                              | Options                                                                                                   | Notes / next step                                                                               |
| ---------- | ---------------------------------- | --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Backend    | Database                           | PostgreSQL, MySQL                                                                                         | Key generation under concurrency is the deciding factor. Analysis planned.                      |
| Backend    | API and OpenAPI approach           | Own Symfony controllers + NelmioApiDocBundle; own controllers + hand-written `openapi.yaml`; API Platform | The assignment says "Build your own REST API. From scratch."                                    |
| Backend    | CSRF protection (bonus)            | Symfony built-in CSRF; own double-submit cookie                                                           |                                                                                                 |
| Backend    | Docker runtime                     | PHP-FPM + nginx; FrankenPHP                                                                               | Must start with `docker compose up` in under 5 minutes.                                         |
| Backend    | Key storage                        | Store the full key (`ZEN00001`); store only the number and build the key on read                          | Affects what a config change of the prefix does to existing keys.                               |
| Backend    | Key overflow                       | Reject (e.g. `ZEN99999` with 5 digits); allow a longer number                                             |                                                                                                 |
| Frontend   | Component system                   | Own components in Tailwind; shadcn/ui (Radix + Tailwind, source copied into the repo); a mix of both      | To be validated first. The tokens must drive the shadcn theme cleanly, not as a second palette. |
| Frontend   | Router                             | TanStack Router, React Router                                                                             | Data fetching is TanStack Query (ADR-005). Analysis planned.                                    |
| UI         | Logout placement                   | Menu on the avatar (proposal)                                                                             | The prototype has no logout UI.                                                                 |
| UI         | User name display                  | Username in the greeting and avatar, initials from the username (proposal)                                | The prototype shows "Anette Black" and "Hello Anette!"; registration collects only a username.  |
| UI         | Delete confirmation                | Delete immediately (as the prototype); confirm dialog; undo                                               |                                                                                                 |
| UI         | Description in the list            | Full text (as the prototype); truncated                                                                   | The detail shows the todo "in full length", which suggests the list does not.                   |
| UI         | Order of todos                     | Oldest first (as the prototype); newest first                                                             | Within the To-do and Completed sections.                                                        |
| UI         | After registration                 | Log in automatically (as the prototype); go to login                                                      |                                                                                                 |
| UI         | API error states                   | Inline message; toast                                                                                     | The prototype only designs "The field is mandatory".                                            |
| Validation | Username, password and title rules | Allowed characters, minimum and maximum lengths, case sensitivity of usernames                            | The assignment defines none.                                                                    |
| Auth       | Session expiry                     | Redirect to login with a message; silent redirect                                                         |                                                                                                 |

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
