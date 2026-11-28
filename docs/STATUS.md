# Status

## Where we are

Building the MVP from `docs/plan.md`. Phases 1 to 9 are built and `npm test` is green. Still open: the hand-run walkthrough of every screen by the owner (SC8 sign-off).

## Done

### Planning
- `docs/intent.md`, `docs/spec.md` (15 concerns answered), `docs/BRAND.md`, `docs/plan.md`.
- Mockups in `docs/mockups/`. Option A (dark sidebar, summary tiles, balanced panel grid) is the chosen design. The Deals table reference is in `docs/mockups-old/`.

### Phase 1. Skeleton
- Root `package.json` (npm workspace `frontend`) with `dev`, `test`, `seed`, `postinstall` (runs `uv sync`). Cross-platform Node scripts in `scripts/`.
- FastAPI app (factory, so importing it never opens a database), Vite + React + TypeScript app with `/api` proxy.
- Test runners: pytest, Vitest, Playwright Test with installed Chrome (`e2e/`, own ports and own temporary database).

### Phase 2. Database, rules, seed
- SQLite via SQLAlchemy Core, foreign keys on, check constraints, indexes. `backend/app/rules.py` holds stage order and defaults, the late rule, stage-change logic and delete-block messages.
- Seed: 14 organizations, 32 contacts, 50 deals, about 110 activities, dates relative to today. Startup seeds only a new database file.

### Phase 3. API
- CRUD for organizations, contacts, deals, activities; list aggregates; 409 blocked deletes naming the blockers; activity cascade on contact and deal delete; deal PATCH applies D3, D4, D8; contact must belong to the deal's organization; `POST /deals/{id}/move` re-numbers in one transaction.

### Phase 4. App shell and Organizations
- Brand tokens (`frontend/src/styles/tokens.css`) with darkened text shades for small text (Sea Green `#04785A`, Marigold `#8A5A00`, Cerulean `#0E7494`, Raspberry `#C42350`, muted `#4B6B77`), bundled `@fontsource` fonts.
- Sidebar, title row, panels. Shared `Table` (search, click-to-sort, URL state), side-panel form, confirm dialog, toasts.
- Organizations table and detail page, including the blocked-delete dialog.
- Fixed: opening any side panel froze the page. The table gave TanStack Table a new sorting array on every render, which started an endless render loop. Regression test in `Table.test.tsx`.

### Phase 5. Contacts and Deals
- Contacts table with status filter (combines with search, kept in the URL), contact detail page with organization link, deals and timeline, Add deal pre-filled with the contact.
- Deals table (late badge and Raspberry date, expected revenue, default sort by close date, stage sorts in pipeline order), deal detail with stage control, late flag and days late, timeline with stage-change entries.
- Deal form only offers contacts from the chosen organization and clears the contact when the organization changes. Organization detail has Add contact and Add deal, pre-filled.
- End-to-end browser pass (headless Chrome, 1440 px, fresh seeded scratch database), 21 checks, all passing:
  - Contacts: list, status filter with search and reload, no-match "Clear search", sort ascending, descending and default, add with validation, Escape cancels, edit and reload, blocked delete with Close only, allowed delete with Cancel and confirm.
  - Contact detail: fields, links, deals, Back.
  - Deals: list, default sort, late badges against the API, expected revenue, sort by value and stage, search by stage, add with validation and contacts limited to the organization, hand-set probability kept on other edits and reset on stage change (D3).
  - Deal detail: stage control (probability resets, Won sets close date to today, stage-change entries newest first), late deal, delete with activity count.
  - Organization and contact pages pre-fill new contacts and deals. A missing record shows "Deal not found."
  - Every API call under 300 ms (F1). Console clean apart from the deliberate request for a missing record.
- Fixed during the pass:
  - Forms opened from a detail page showed "Choose an organization" instead of the pre-filled one: the form mounted before its option lists loaded. Forms now wait for their lists (`forms/PanelLoader.tsx`).
  - After a delete, the deleted record was fetched again and logged a 404 in the console. Deletes now skip the deleted record's own query.
  - Required fields are now announced to assistive tech (`aria-required`).
  - A fixed stage (for adding into a pipeline column in Phase 7) was dropped on save because the select was disabled. It is now a read-only field.
  - Record URLs that aren't whole numbers show "Page not found" without calling the API.
  - Money no longer wraps in tables, form rows keep their height when one field shows an error, and at most 3 toasts show at once.

### Phase 6. Activities and timelines
- Log, edit, delete and the Done checkbox work on contact and deal timelines, newest first. Stage-change entries are read-only (delete only). The Done checkbox now shows its new state at once while the save runs.
- Tests: `Timeline.test.tsx` (empty state, order, stage entries, Done toggle request), `activities.spec.ts`, plus the existing `test_activities.py`.

### Phase 7. Pipeline board
- `/pipeline`: totals strip (open value, expected revenue, open deals, average deal, late deals, open value by stage) and six columns built with `@hello-pangea/dnd`. Column headers show count, value and expected revenue.
- Dropping a card updates the cache first (`lib/board.ts` `applyMove`, same rules as the backend), so cards and totals change at once. Saves go out one at a time in drop order (`useMoveDeal`). A failed save restores the board and shows a toast.
- "+ Add deal" in a column opens the deal form with the stage fixed. Clicking a card opens the deal. Late cards show a LATE pill.
- Difference from the mockup: columns scroll inside themselves instead of showing "+ N more", so a card can be dropped anywhere in a column.
- Tests: `board.test.ts` (totals, summary, move rules, input left unchanged for restore) and `pipeline.spec.ts` (drag across columns, within a column and reload, late deal to Won, add into a column, click a card).

### Phase 8. Dashboard
- `GET /api/dashboard` (`routers/dashboard.py`) and the page: five tiles, revenue line chart, deals-won bars, funnel, expected revenue by close month (Late bar), follow-ups (8 shown, "Show all"), recent activity (10). Charts use Recharts with tooltips and a hidden table of figures each.
- Funnel counts a deal in its stage and every earlier funnel step, Lost left out, as in the spec.
- Tests: `test_dashboard.py` (10 tests on a known data set) and `dashboard.spec.ts`.

### Phase 9. End to end
- Playwright specs: `smoke`, `organizations`, `contacts`, `deals`, `detail-pages`, `pipeline`, `activities`, `dashboard`, `persistence`, `offline` (42 tests). Each resets the test database with the seed module and fails on any console warning or error.
- Dashboard and Pipeline compared with the Option A screenshots at 1440 px in Chrome. Fixed: board columns too narrow (names cut, dates wrapping), summary labels wrapping, last chart label overlapping the line.
- Found by the tests: a `@hello-pangea/dnd` nested-scroll console warning (the board itself scrolled). Fixed by letting only the column lists scroll.

### Tests
- Backend: 94 pytest tests. Frontend: 66 Vitest tests (adds `useMoveDeal.test.tsx`: board changes before the answer, answer replaces deals, failed save restores the board, second drag waits for the first; and `Dashboard.test.tsx`: tiles, funnel, captions, follow-ups, Done, Show all, recent activity, empty and error states). End to end: 42 Playwright tests. `npm test` runs all four steps and passes.

## Next

1. The owner walks through every screen and action in Chrome and signs off (SC8). I checked the Dashboard and Pipeline in Chrome and ran the e2e flows, but not every screen by hand.
2. Restarting the backend with data in place has not been tested by a script (the persistence spec covers reload and `npm run seed`).

## How to run

Prerequisites: Node 24 or later (26 installed), uv.

- `npm install` once (also runs `uv sync`).
- `npm run dev` starts the backend (port 8000) and frontend (port 5173) and opens the browser. The first start creates and seeds `data/accountable.db`.
- `npm test` runs pytest, the frontend typecheck, Vitest and Playwright. Fails on any failure.
- `npm run seed` resets the database to the sample data.
