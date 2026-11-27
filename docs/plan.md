# Plan: the Accountable MVP

Sources: `docs/intent.md`, `docs/spec.md` (requirement IDs such as D3 or P5 refer to it), `docs/TECH_STACK.md`, `docs/BRAND.md`. No code is written by this document. Each phase ends working, tested, and with `docs/STATUS.md` updated.

## 1. Files that change

Everything is new. The repo has docs only. Nothing in `course/` or `community_contributions/` is touched, and `README.md` is left alone.

### Root and tooling
- `package.json`: npm workspace (`frontend`), scripts `dev`, `test`, `seed`, `postinstall` (runs `uv sync`). Pinned versions.
- `pyproject.toml`, `uv.lock`: Python 3.12, FastAPI, Pydantic, SQLAlchemy, uvicorn, pytest, httpx.
- `.gitignore`: add `data/`, `node_modules/`, `.venv/`, Playwright output, test databases.
- `scripts/`: small cross-platform Node scripts to start backend and frontend together (`dev.mjs`), run all tests (`test.mjs`) and call the seed module (`seed.mjs`).
- `docs/STATUS.md`: updated after every phase, includes how to run and the manual pass result.

### Backend (`backend/`)
- `app/main.py`: app, routers, error handlers, startup (create tables, seed only if the DB file is new).
- `app/db.py`: engine, `PRAGMA foreign_keys=ON`, table definitions, indexes, check constraint on activities.
- `app/rules.py`: stage order and defaults, `is_late`, stage-change logic, delete checks.
- `app/schemas.py`: Pydantic models.
- `app/routers/organizations.py`, `contacts.py`, `deals.py`, `activities.py`, `dashboard.py`, plus `GET /meta`.
- `app/seed.py`: deterministic sample data with dates relative to today; runnable as a module.
- `tests/`: `conftest.py` (temporary DB, test client), `test_rules.py`, `test_organizations.py`, `test_contacts.py`, `test_deals.py`, `test_move.py`, `test_activities.py`, `test_dashboard.py`, `test_seed.py`.

### Frontend (`frontend/`)
- `package.json`, `vite.config.ts` (proxy `/api`), `tsconfig*.json`, `index.html`, `vitest` config.
- `src/styles/tokens.css`, `global.css`: brand tokens, bundled `@fontsource` fonts.
- `src/api/`: typed client, TanStack Query hooks.
- `src/lib/`: money, date and late helpers, board totals, optimistic move logic, table sort and search.
- `src/components/`: Layout and Sidebar, Table (TanStack Table), SidePanel form, ConfirmDialog, form fields, StageChip, LateBadge, Money, Timeline, ActivityForm.
- `src/pages/`: Dashboard, Pipeline, Deals, DealDetail, Contacts, ContactDetail, Organizations, OrganizationDetail.
- `src/**/*.test.ts(x)`: Vitest and Testing Library.

### End to end (`e2e/`)
- `package.json` or root dev dependency on `@playwright/test`, `playwright.config.ts` (installed Google Chrome, starts the app on its own ports with a temporary DB), `helpers/` (console error collector, reset seed), and spec files listed in Proof.

## 2. Order of work

Matches the spec's build order. Do not start a phase until the one before it passes its tests.

**Phase 1. Skeleton**
- Root scripts, uv project, FastAPI hello at `/api/meta`, Vite app, proxy, test runners wired (pytest, Vitest, Playwright smoke).
- `npm run dev` runs both without blocking tooling. `npm test` fails on any failure. Check on Windows PowerShell.

**Phase 2. Database, rules, seed**
- Tables, constraints, indexes. `rules.py` with stage defaults, late test and stage-change logic.
- Seed meeting S1 to S6. `npm run seed` resets data. Startup seeds only a new DB file.
- Backend tests for rules and seed.

**Phase 3. API for organizations, contacts, deals**
- CRUD with list aggregates (counts, open value, `is_late`, expected revenue).
- Delete blocks with 409 naming blockers, cascade of activities on contact and deal delete.
- Deal PATCH applying D3, D4, D8. Contact must belong to the deal's organization.
- `POST /deals/{id}/move` with re-numbering in one transaction.

**Phase 4. App shell and Organizations**
- Brand tokens, fonts, sidebar, title row, panels.
- Shared Table (search, sort, URL state), side-panel form, confirm dialog.
- Organizations table and detail page, including blocked-delete dialog.

**Phase 5. Contacts and Deals pages**
- Contacts table with status filter, detail page. Deals table (late badge, expected revenue, default sort by close date), detail page with stage control.
- Contact choices limited to the chosen organization.

**Phase 6. Activities and timelines**
- Create, edit, delete, Done checkbox. Timelines newest first. Stage-change entries from every route, read-only except delete.

**Phase 7. Pipeline board**
- `@hello-pangea/dnd` board, six columns, totals strip, optimistic move with rollback and ordered request queue, add deal into a column, click card to open detail.

**Phase 8. Dashboard**
- `GET /dashboard` and the page: summary tiles, line chart, bar charts, funnel, follow-ups with Done, recent activity, tooltips.
- Dashboard figures verified against a small known data set.

**Phase 9. End to end and manual pass**
- Playwright flows, then the manual browser walkthrough of every screen and action with the console checked (SC8). Fix what it finds. Record the result in `docs/STATUS.md`.

## 3. Risks

| Risk | Why it matters | Mitigation |
|---|---|---|
| Windows behaviour of `npm run dev`, `uv sync` and process cleanup | Must work on Mac, Linux and Windows with one command | Use Node scripts, not shell syntax. Try on Windows early, in Phase 1. Run servers as background processes. |
| `uv` or Node 24+ missing on a fresh machine | `postinstall` fails with a confusing error | Clear error message from the script. Prerequisites in `docs/STATUS.md`. |
| Seed data breaks a rule (late flags, contact in wrong organization, future close dates for Won) | Screens look wrong and tests are flaky | Seed validity tests (S6). Dates relative to today, deterministic otherwise. |
| Drag and drop: optimistic state and server order drift, or rapid drags race | Cards jump back or end up in the wrong place after refresh | Queue moves in order, replace cache from the response, rollback on failure. Test within-column and cross-column moves plus reload. |
| Drag in Playwright is unreliable with `@hello-pangea/dnd` | Flaky e2e tests | Use manual mouse steps (down, move in steps, up). Fall back to keyboard drag in tests only if needed. Always confirm by eye in the manual pass. |
| Late and "today" computed on two sides | Mismatch near midnight or time zones | One `is_late` field from the API. Use local date consistently. Tests with fixed dates. |
| Brand contrast: darkened text shades not yet chosen | WCAG AA text contrast may fail | Pick and check shades at 4.5:1 in Phase 4. Full accessibility validation still needs manual and assistive technology testing. |
| Offline fonts | Google Fonts would break offline use | Bundle with `@fontsource`. Check with the network blocked in the manual pass. |
| Tests touching real data | Data loss | Separate temporary DB path in pytest and Playwright config. A guard that refuses to run against `data/accountable.db`. |
| Reset while the app runs (SQLite locking) | Seed fails or the app shows stale data | Seed in one transaction, short busy timeout, test seeding while the backend is running. |
| Scope creep from the spec's size | Delays | Keep to the build order. Out-of-scope items stay out. |
| Heavy dependency pins | Version drift | Pin exact versions on install and commit lock files. |

## 4. Proof

Done means all of the below pass, `npm test` is green, and the manual browser pass is clean (SC8).

### Unit tests: backend (pytest, temporary database)
- `test_rules.py`: stage defaults (New 10, Qualified 25, Proposal 50, Negotiation 75, Won 100, Lost 0); `is_late` for open, Won, Lost, today and yesterday; stage-change description text.
- `test_deals.py`: create at a stage; probability reset on stage change (D3) and kept when the stage is unchanged; close date becomes today on Won or Lost and unchanged when leaving (D4); contact must belong to the organization; validation errors per field; `stage_change` entry on PATCH, none on other edits (D8, D9); no entry on new deals.
- `test_move.py`: move within a column, between columns, to the top and bottom; positions re-numbered from 0 in both columns; one transaction rollback on error; response returns affected deals; stage-change entry created.
- `test_organizations.py`: unique name ignoring case; list counts and open value; delete blocked with 409 naming contacts and deals; delete allowed when empty.
- `test_contacts.py`: required fields and status values; delete blocked when main contact on a deal; delete removes the contact's activities.
- `test_activities.py`: exactly one of contact or deal (check constraint); `stage_change` cannot be created or edited by users but can be deleted; Done toggle; follow-up date optional; deleting a deal removes its activities.
- `test_dashboard.py`: against a small known data set: open pipeline value, expected revenue, 6-month won revenue and count with empty months at 0, funnel counts (Lost excluded, later stages included), expected revenue by close month with the Late bucket, follow-up ordering and overdue days, recent activity limit of 10.
- `test_seed.py`: counts (about 14 organizations, 32 contacts, 50 deals, about 110 activities), stage spread, at least 12 Won deals in the last 6 months across each month, at least 4 late open deals, at least 4 overdue and 6 upcoming follow-ups, every contact in the deal's organization, no future close dates for Won or Lost, re-running the seed replaces data, startup seeds only a new DB.
- DB safety: tests refuse to run against `data/accountable.db`.

### Unit tests: frontend (Vitest and Testing Library)
- Money formatting (`$12,400 USD`) and date formatting.
- `is_late` display helper and days late.
- Board totals (per column and open total) from a deal list, including after a move.
- Optimistic move logic: stage and probability change, position, rollback on failure, ordered queue.
- Table sort (ascending, descending, default; numbers, dates, stage order) and search (case-insensitive, across the listed columns).
- URL state for search, sort and status filter.
- Form validation: required fields, value 0 or more, probability 0 to 100, contact limited to the organization.
- Confirm dialog text for each delete rule (blocked and allowed).
- Timeline order (newest first) and empty state.

### End-to-end tests (Playwright Test, installed Chrome, own app instance and fresh seeded temporary DB)
Each test collects console errors and fails on any.
- `smoke.spec`: app starts, lands on the Dashboard, sample data present on every screen (G1, SC1).
- `organizations.spec`, `contacts.spec`, `deals.spec`: add, search, sort by clicking headings, edit, delete with confirmation, and persistence after reload. Contacts: status filter combined with search. Organization with contacts or deals: delete is blocked and the dialog lists the blockers. Contact who is a deal's main contact: blocked.
- `detail-pages.spec`: linked records and timelines shown on organization, contact and deal pages; links navigate.
- `pipeline.spec`: drag between columns (stage, probability and totals change at once); drag within a column and after reload the card stays; add a deal from a column and it appears at the top at that stage; late card styling; click a card to open its detail page; Deals table shows the new stage and probability.
- `activities.spec`: log a note, call and email with a follow-up on a contact and a deal; newest first; stage-change entry appears after a move; edit and delete an activity.
- `dashboard.spec`: follow-ups overdue and upcoming; tick one done and it leaves the list; win a deal and see won figures change; new follow-up appears; charts render with tooltips.
- `persistence.spec`: change data, restart the backend, data still there; `npm run seed` restores the sample data.
- `offline.spec` (optional): app renders fonts and charts with external requests blocked.

### Manual browser pass (SC8, recorded in `docs/STATUS.md`)
- Walk through every section and action as a salesperson, in real Chrome, at 1280 px and wider.
- Check every screen by eye against the brand and the Option A mockups.
- Browser console clean on every screen.
- Time checks: pages and actions under 300 ms with the sample data (F1).
