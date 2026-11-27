# Spec: the Accountable MVP

Source: `docs/intent.md`. Stack: `docs/TECH_STACK.md`. Look and feel: the brand skill (see concern 1).

## Concerns

Read these first. Each one says what this spec assumes, so work can start. Say if you want any of them changed.

1. **`docs/BRAND.md` does not exist.** The workspace rules and `AGENTS.md` point to it, but the folder has no such file. This spec uses the brand skill (`.kiro/skills/brand/SKILL.md`) instead. Consider copying the skill into `docs/BRAND.md` so the project carries its own brand file.
Ans: Added

2. **`docs/intent.md` has a layout slip.** The "Deleting linked records is blocked" paragraph sits between the Deal and Activity bullets in "Four kinds of record". It reads as part of the list. It belongs after the list or in the "Five sections" part. The wording is fine and I did not touch the file.
Ans: Ok

3. **"One documented command" is not literally possible on a fresh checkout.** Node and uv have to be installed, and `npm run dev` cannot run before `npm install`. The spec uses two steps: `npm install` once (its `postinstall` runs `uv sync`), then `npm run dev` (which also creates and seeds the database if it is missing). Node 24+ and uv are prerequisites in `docs/STATUS.md`. If you want exactly one command, a small `npm run start` wrapper that does both is easy to add.
Ans: Ok

4. **Stage changes need an activity type that is not in the intent.** The intent lists note, call and email, and also says stage changes appear in timelines and recent activity. This spec adds a fourth, system-only type, `stage_change`. Users cannot create or edit it. They can delete it, like any activity.
Ans: Ok

5. **The funnel needs a definition.** "How much value reaches each stage" would need stage history, which the sample data cannot give for deals that start at Won or Lost. This spec counts, for each of New, Qualified, Proposal, Negotiation and Won, the open and won deals currently at that stage or later. Lost deals are left out. It is a simple and honest funnel, but it is not a true conversion funnel.
Ans: Ok

6. **A deal's contact must belong to the deal's organization.** The intent doesn't say this. Without the rule, the data can contradict itself, such as a deal for one company with a contact from another. The forms enforce it by only offering contacts from the chosen organization.
Ans: Ok

7. **An activity belongs to exactly one thing,** a contact or a deal, not both. The intent says "a contact or deal". Deal timelines show the deal's activities only. Contact timelines show the contact's own activities only. The spec does not merge them. Say so if you'd like the contact timeline to include its deals' entries.
Ans: Ok

8. **Moving a deal out of Won or Lost.** The intent sets the close date to today when a deal moves into Won or Lost. It says nothing about moving out. This spec keeps the close date as it was, resets the probability to the new stage's default, and the deal becomes open again. A kept close date in the past makes it late straight away.
Ans: Ok

9. **Money and the brand.** The brand says money always shows its currency. Showing "USD" on every card and axis label is noisy. The spec formats amounts as `$12,400 USD` in tables, cards, details and summary figures. Chart axes show plain numbers, with "USD" in the axis title.
Ans: Ok

10. **Brand colour order versus stage meaning.** The brand lists colours in a fixed order for side-by-side items. Six stages in that order would make Lost the same Raspberry as the late-deal alert. The spec gives each stage its own colour (see Design), reserves Raspberry for late, overdue and destructive things, and uses the brand order for chart series.
Ans: Ok

11. **Dates and "today".** "Today", "late" and "overdue" use the computer's local date. Sample data is generated relative to the date the seed runs, so a fresh reset always has recent won deals, upcoming closes and a few late deals. Sample data does not age: a database seeded months ago will show those months' data as old.
Ans: Ok

12. **Sample size.** I read "about 50 deals" as the scale target for both the data and performance. About 14 organizations, 32 contacts and 110 activities go with them.
Ans: Ok

13. **Node version.** `TECH_STACK.md` says Node 26 is the current LTS and 24 or later works. The workspace rules say 24+. The spec requires 24 or later.
Ans: node 26 is installed

14. **Done needs a real browser pass.** Intent criterion 8 means the build is not finished when the tests pass. The plan ends with a manual browser walkthrough and a check of the console on every screen. Automated Playwright tests will help but will not replace it.
Ans: Ok

15. **Drag and drop on laptop trackpads.** Mouse and trackpad are the target. Keyboard dragging comes with the chosen library but is not tested in the MVP.
Ans: Ok

## Scope

In: the five sections, four record kinds (plus system stage-change entries), sample data, local persistence, reset command.

Out (from the intent): sign-in and users, dark mode, phone layouts, AI, integrations, other currencies, extra reports, tags and custom fields, editable stages, import and export.

## Requirements

Each requirement has an ID so tests and the status file can refer to it. "SC" numbers are the success criteria in the intent.

### General

- **G1.** `npm install` then `npm run dev` starts the backend and the frontend. The browser opens at the frontend's address and lands on the Dashboard. (SC1)
- **G2.** First start creates the SQLite file and seeds it. Later starts keep all data. (SC1, SC2)
- **G3.** `npm run seed` replaces all data with the sample data. It works whether or not the app is running. (SC2)
- **G4.** The app works with no internet connection. Fonts are bundled with the app, not loaded from Google at run time. (Constraints)
- **G5.** Every change is saved by the backend before the screen treats it as done. After a refresh or restart it is still there. (SC2)
- **G6.** If a save fails, the screen shows a plain message and restores the previous state. Nothing is lost silently.
- **G7.** Tests use their own database. They never touch `data/accountable.db`.

### Navigation

- **N1.** A left sidebar lists Dashboard, Pipeline, Deals, Contacts, Organizations. The current one is marked.
- **N2.** Every record has a detail page at its own URL, so the browser's back button and refresh work.
- **N3.** Names of linked records are links to their detail pages, on every table, card and timeline.

### Tables (Organizations, Contacts, Deals)

- **T1.** One search box per table. It filters as you type, across the text columns shown (see per-table lists below), ignoring case.
- **T2.** Clicking a column heading sorts by it, ascending, then descending, then back to the default. An arrow shows direction. Sorting works on numbers, dates and stage order, not on text only.
- **T3.** An "Add" button opens a form in a side panel. Edit and Delete buttons sit on each row.
- **T4.** Required fields are marked, validated before saving, and errors show next to the field.
- **T5.** Delete always asks first. The confirmation names the record, and says what will happen to linked records (see Deleting).
- **T6.** An empty table, or a search with no match, shows a short message. A search with no match offers to clear the search.
- **T7.** The search text, sort and (for Contacts) status filter are kept in the page address, so a refresh keeps the view.

### Organizations

- **O1.** Fields: name (required, unique ignoring case), website, industry, notes.
- **O2.** Table columns: name, industry, website, contacts (count), open deals (count), open deal value. Search covers name, industry, website.
- **O3.** The detail page shows the fields, its contacts and its deals (with stage, value, close date, late flag), and an Edit and Delete button. It also shows add buttons that pre-fill this organization for a new contact or a new deal. (SC3)

### Contacts

- **C1.** Fields: name (required), email, phone, job title, organization (required), status (lead, qualified or customer, required, default lead).
- **C2.** Table columns: name, organization, job title, email, phone, status. Search covers name, organization, job title, email, phone.
- **C3.** A status filter (All, Lead, Qualified, Customer) sits above the table, and combines with the search. (SC3)
- **C4.** The detail page shows the fields, the organization (link), the contact's deals, and a timeline of the contact's activities, newest first. It has a "Log activity" button. (SC3, SC5)

### Deals

- **D1.** Fields: name (required), organization (required), main contact (required, must belong to the organization), stage (required, default New), value in USD (required, 0 or more, whole cents), probability (0 to 100, whole percent), close date (required).
- **D2.** Probability defaults to the stage default (New 10, Qualified 25, Proposal 50, Negotiation 75, Won 100, Lost 0). It can be edited by hand.
- **D3.** When the stage changes, by drag or by the edit form, the probability resets to the new stage's default, even if it was set by hand. If the stage does not change, a hand-set probability is kept.
- **D4.** When the stage changes to Won or Lost, the close date becomes today. When it changes out of Won or Lost, the close date is unchanged.
- **D5.** A deal is **late** if its stage is not Won or Lost and its close date is before today. Late deals show a Raspberry "Late" badge and a Raspberry close date in the table, on the pipeline card and on the detail page. (SC4)
- **D6.** Table columns: name, organization, contact, stage, value, probability, expected revenue (value times probability), close date. Search covers name, organization, contact, stage. Default sort: close date, soonest first.
- **D7.** The detail page shows the fields, the organization and contact (links), the late flag, a stage control to move it, and a timeline of the deal's activities, newest first. It has a "Log activity" button. (SC5)
- **D8.** A stage change creates a `stage_change` activity on the deal with the description `Moved from Proposal to Negotiation`, dated now. This happens for every route to a change: drag, edit form and detail-page control. A new deal, including one added straight into a column, gets no entry because it has no previous stage. (SC5)
- **D9.** Edits that change only other fields create no entries.

### Pipeline

- **P1.** The board has six columns in this order: New, Qualified, Proposal, Negotiation, Won, Lost. Each column header shows the stage, the number of deals, the column's total value and the column's expected revenue.
- **P2.** The top of the board shows the total value and total expected revenue of open deals (the first four columns). Won and Lost are not in these totals. (SC4)
- **P3.** A card shows the deal name, organization, value, probability, close date and the late badge if late. Clicking the card (without dragging) opens the deal's detail page.
- **P4.** A card can be dragged to another column or to another place in its own column, and dropped between any two cards or at either end. (SC4)
- **P5.** On drop, the board and all totals update immediately, before the server answers. The change is then saved. A failed save puts the card back and shows a message. (G6)
- **P6.** The order within a column is saved. After a refresh or restart the card is where it was dropped. (SC4)
- **P7.** Moving to another column follows D3, D4 and D8.
- **P8.** Each column has an "Add deal" button. It opens the deal form with the stage fixed to that column. The new deal appears at the top of that column. (SC4)
- **P9.** Search is not needed on the board.

### Activities

- **A1.** Fields: type (note, call or email), description (required), date and time it happened (default now), follow-up date (optional), done (only when there is a follow-up date).
- **A2.** An activity belongs to exactly one contact or one deal. It is logged from that record's detail page.
- **A3.** Activities can be edited and deleted from the timeline. Deleting asks first. Stage-change entries cannot be edited, but they can be deleted.
- **A4.** Timelines show activities newest first by the date they happened, with type icon, description, date, and, where there is one, the follow-up date and a Done checkbox that can be ticked and unticked. (SC5)
- **A5.** A timeline for a contact or deal says clearly when there is nothing yet.

### Dashboard

- **H1.** Summary figures at the top: open pipeline value, expected revenue of the open pipeline, revenue won in the last 6 months, deals won in the last 6 months, late deals (count). (SC6)
- **H2.** A **line chart**: revenue won per month for the last 6 months (including the current month), by close date of Won deals.
- **H3.** A **bar chart**: number of deals won per month for the same 6 months.
- **H4.** A **pipeline visual**: a funnel of the value at each stage (New, Qualified, Proposal, Negotiation, Won), using the definition in concern 5, with the stage name, deal count and value on each step.
- **H5.** A **bar chart** of expected revenue of open deals by expected close month, for the current month and the next 5. Open deals that are late (close date before this month) appear in a separate "Late" bar at the left.
- **H6.** **Follow-ups**: a list of activities with a follow-up date that are not done, overdue first (Raspberry, with how many days overdue), then upcoming in date order. Each row shows the description, the contact or deal it is on (link), the date, and a Done checkbox. Ticking it removes it from the list straight away. Shows up to 8 with a "Show all" link that expands the list in place.
- **H7.** **Recent activity**: the 10 newest activities, from contacts and deals, including stage changes, each with a link to its record.
- **H8.** Every figure and chart comes from the database and is recalculated when the page is shown. Marking a deal won or logging a follow-up changes the dashboard the next time it is shown. (SC6)
- **H9.** Hovering a chart point or bar shows its exact values.

### Deleting

Delete always asks first. The confirmation text names the record and the effects:

| Record | Rule |
|---|---|
| Organization | Blocked if it has any contacts or deals. The dialog lists them (up to 5 names, then "and N more"), says to delete or reassign them first, and has only a Close button. If it has none, it asks to confirm. |
| Contact | Blocked if it is the main contact on any deal. The dialog lists those deals, says to change their contact first, and has only a Close button. Otherwise it asks to confirm and says the contact's N activities will be deleted too. |
| Deal | Asks to confirm and says its N activities (including stage changes) will be deleted too. |
| Activity | Asks to confirm. |

The backend enforces the blocks too and answers with an error naming the blocking records, so the rule holds even if the screen is bypassed. (SC2)

### Sample data

- **S1.** About 14 organizations across industries that buy soap: boutique and gift shops, hotels and spas, grocers and delis, wholesalers, online retailers, wellness studios, cafés and restaurants (for hand soap), and a few other.
- **S2.** About 32 contacts, every organization has at least one, with a spread of lead, qualified and customer statuses. Names, emails and phone numbers are made up and use reserved or fictional values (such as `example.com`).
- **S3.** 50 deals, with products such as wholesale orders, private-label runs and seasonal gift sets. Roughly: New 7, Qualified 8, Proposal 8, Negotiation 7, Won 13, Lost 7. At least 12 Won deals closed within the last 6 months, spread over each month, so the charts have a shape. Open deals expected to close over the next 6 months. At least 4 open deals are late.
- **S4.** About 110 activities of all types across contacts and deals, including stage-change entries consistent with the deals' stages for the deals that have history. At least 4 overdue follow-ups, at least 6 upcoming within 14 days, and some done.
- **S5.** The seed is deterministic apart from dates, which are relative to the day it runs.
- **S6.** Seed values obey every rule above (probabilities, late flags, contacts belonging to the deal's organization, close dates for Won and Lost not in the future).

### Non-functional

- **F1.** With the sample data, every page loads and every action responds in under 300 ms on a normal laptop, and drag and drop feels instant.
- **F2.** Laptop and desktop only. Designed for 1280 px wide and up. Light mode only.
- **F3.** No errors or warnings in the browser console on any screen during normal use. (SC8)
- **F4.** Keyboard: forms can be completed and submitted with the keyboard; dialogs trap focus and close with Escape; visible focus on interactive elements. Text meets WCAG AA contrast. Full accessibility validation needs manual testing with assistive technology and is out of scope for this document.

## Design

### Architecture

```
Browser (React + Vite + TypeScript)
   |  JSON over HTTP, /api/*   (Vite dev server proxies /api to the backend)
FastAPI app (Python 3.12)
   |  SQLAlchemy Core (no raw SQL)
SQLite file: data/accountable.db   (tests: a temporary file)
```

The frontend and backend only meet at the JSON API. The frontend is not allowed to read the database. The backend does all business rules (probability, close date, stage changes, deletion blocks, ordering). The frontend can predict the result of a drag for instant feedback, then adopts the backend's answer.

### Repository layout

```
package.json            root scripts: dev, test, seed, postinstall (uv sync)
pyproject.toml, uv.lock repo root
backend/
  app/
    main.py             FastAPI app, router wiring, error handlers
    db.py               engine, table definitions (SQLAlchemy Core), create_all
    schemas.py          Pydantic request and response models
    rules.py            stage defaults, late test, stage-change logic, delete checks
    routers/            organizations.py, contacts.py, deals.py, activities.py, dashboard.py
    seed.py             sample data, runnable as a module (npm run seed)
  tests/                pytest
frontend/
  src/
    api/                typed client, TanStack Query hooks
    components/         Table, Dialog, Form fields, Timeline, StageBadge, Money, Layout
    pages/              Dashboard, Pipeline, Deals, DealDetail, Contacts, ContactDetail, Organizations, OrganizationDetail
    styles/             tokens.css (brand), global.css
  src/**/*.test.ts(x)   Vitest
e2e/                    Playwright Test, own config and test database
data/                   accountable.db (git-ignored)
```

### Libraries

Chosen to avoid hand-rolling. Versions get pinned when installed.

| Need | Choice | Why |
|---|---|---|
| Routing | React Router | Standard. |
| Server data and caching | TanStack Query | Optimistic updates for drag and drop, refetch after changes. |
| Tables | TanStack Table | Sorting and filtering logic, no styling imposed, so the brand can be applied fully. |
| Drag and drop | `@hello-pangea/dnd` | Built for kanban boards: moves between and within lists, with clean animations. |
| Charts | Recharts | Line, bar and funnel charts in one library. |
| Forms | React Hook Form with Zod | Validation with clear messages. |
| Dialogs | Radix UI Dialog and AlertDialog | Focus trapping and Escape handling for confirmations and the side panel. |
| Dates | date-fns | Month bucketing, "days overdue". |
| Fonts | `@fontsource` packages for Instrument Sans, Instrument Serif, JetBrains Mono | Bundled, so no internet is needed (G4). |
| Backend | FastAPI, Pydantic, SQLAlchemy Core, uvicorn | As the stack. |
| Backend tests | pytest, httpx (FastAPI test client) | |
| Frontend tests | Vitest, Testing Library | |
| End to end | `@playwright/test` with installed Google Chrome | |

Styling is plain CSS with CSS custom properties for the brand tokens and CSS Modules per component. No component kit, so panels, tables and cards follow the brand exactly.

### Data model

All ids are integers. Money is stored as integer cents. Dates are ISO dates, and timestamps are UTC ISO strings that the screen shows in local time.

**organizations**: `id`, `name` (unique, case-insensitive), `website`, `industry`, `notes`, `created_at`.

**contacts**: `id`, `organization_id` (required, foreign key), `name`, `email`, `phone`, `job_title`, `status` (lead, qualified, customer), `created_at`.

**deals**: `id`, `organization_id` (required), `contact_id` (required), `name`, `stage`, `value_cents`, `probability` (0 to 100), `close_date`, `position` (order within its stage, 0 at the top), `created_at`, `updated_at`.

**activities**: `id`, `contact_id` (nullable), `deal_id` (nullable), `type` (note, call, email, stage_change), `description`, `occurred_at`, `follow_up_date` (nullable), `done` (boolean, false by default), `created_at`. A check constraint requires exactly one of `contact_id` and `deal_id`. Foreign keys are enforced (SQLite `PRAGMA foreign_keys=ON`) with no cascade on organizations and contacts. The app deletes a contact's or deal's activities in the same transaction as the record.

Indexes: `deals(stage, position)`, `deals(close_date)`, `activities(deal_id, occurred_at)`, `activities(contact_id, occurred_at)`, `activities(follow_up_date)`.

Stage order and defaults live in one place on each side: `rules.py` on the backend, and the values come to the frontend from `GET /api/meta`, so they can't drift.

### API

All under `/api`. JSON in and out. Errors use `{"detail": "..."}`; validation errors say which field. Money is sent as integer cents (`value_cents`); the frontend formats it.

| Method and path | Purpose |
|---|---|
| `GET /meta` | Stages in order with default probabilities, contact statuses, activity types. |
| `GET /organizations`, `POST /organizations` | List (with contact count, open deal count, open value) and create. Search, sort and filter happen in the frontend; at this size the whole list is small. |
| `GET/PATCH/DELETE /organizations/{id}` | Detail includes its contacts and deals. Delete answers 409 with the blocking records. |
| `GET /contacts`, `POST /contacts` | List (with organization name) and create. |
| `GET/PATCH/DELETE /contacts/{id}` | Detail includes the organization, its deals and its activities. Delete answers 409 if it is the main contact on a deal. |
| `GET /deals`, `POST /deals` | List (with organization and contact names, late flag, expected revenue) and create. Create accepts a stage and puts the deal at position 0. |
| `GET/PATCH/DELETE /deals/{id}` | Detail includes its activities. PATCH applies D3, D4 and D8 if the stage changed. |
| `POST /deals/{id}/move` | Body: `{stage, position}`. Moves the deal within or between columns, re-numbers the affected columns, applies D3, D4 and D8 on a stage change, and returns the affected columns' deals. |
| `POST /activities` | Create for a contact or deal (not `stage_change`). |
| `PATCH/DELETE /activities/{id}` | Edit (not `stage_change`) and delete. PATCH also handles the Done checkbox. |
| `GET /dashboard` | Everything on the dashboard (figures, monthly series, funnel, expected revenue by month, follow-ups, recent activity). |

Why the whole lists are served and filtered in the browser: about 50 deals is tiny, so searching and sorting are instant with no round trips (F1), and the URL keeps the state (T7). The backend still checks every rule.

### Key behaviours

**Moving a deal** (`POST /deals/{id}/move`), in one transaction:
1. Remove the deal from its old column and close the gap in positions.
2. If the stage changed: set the probability to the new stage's default, set the close date to today if the new stage is Won or Lost, and add the `stage_change` activity.
3. Insert it at the requested position in the target column and re-number that column from 0.

A second drag before the first one answers is queued by the frontend, so requests are sent in order.

**Frontend drag handling**: on drop, the Query cache for the board is updated at once (card moved, stage and probability set to defaults, totals recomputed from the cached deals). The request is sent. On success the response replaces the affected deals. On failure the old cache is restored and a message appears (P5, G6).

**Late**: computed in one function on each side from stage and close date against local today. The API includes an `is_late` field, so the screens do not each reinvent it.

**Dashboard figures**:
- Months: the current month and the 5 before it, oldest first. Months with nothing show 0.
- Revenue won and deals won per month: Won deals grouped by close date month.
- Open pipeline value: sum of value for stages New to Negotiation. Expected revenue: sum of value times probability over those deals.
- Funnel: for each of New, Qualified, Proposal, Negotiation and Won, sum of value and count of deals not in Lost with that stage or a later one in the order.
- Expected revenue by close month: open deals grouped by close month, current month and next 5, plus a "Late" bucket for open deals with close dates before the current month. Open deals closing later than month 6 are not shown, and the chart says so.
- Follow-ups: not done, with follow-up date. Overdue means the date is before today.

**Reset** (`npm run seed`): a Python module that deletes the database tables' rows, recreates the schema if needed, and inserts the sample data in one transaction. If the app is running it keeps working, and a page refresh shows the new data.

**Startup**: the backend creates tables if they don't exist and runs the seed only when the database file did not exist before. Existing data is never overwritten on start.

### Screens

Laptop layout, 1280 px and up. A fixed sidebar 220 px wide, with the Accountable name and five links. The content area has a page title row (title, primary action) and panels below. Panels are white, rounded, with no outline and no one-sided borders, on the `#F0F4F5` page.

- **Dashboard**: row of five summary tiles. Below, a two-column grid: line chart and bar chart on the first row; funnel and expected revenue by month on the second; follow-ups and recent activity on the third. Charts have clear titles and a one-line caption saying what they show.
- **Pipeline**: totals strip on top (open value, expected revenue, open deal count). Six columns side by side, each a rounded panel with a header (stage chip, count, value, expected revenue) and cards below. The board scrolls inside its area if it is too wide; the column content scrolls if it is too tall. An empty column shows a quiet "No deals" with the Add button still available.
- **Deals, Contacts, Organizations**: title, search box, (Contacts: status filter), "Add" button; a table in a white panel with sticky headings, hover rows, and Edit and Delete icon buttons with text labels for assistive tech.
- **Detail pages**: header with the record name and its actions, a facts panel, linked-records panels, and (contacts, deals) a timeline panel with the "Log activity" button above it.
- **Forms**: open in a right-hand panel, 440 px wide, with a Save button (Sea Green) and Cancel.
- **Confirmations**: centred dialog with the explanation, a Raspberry Delete button (when allowed) and Cancel.

### Mockups

The chosen design is **Option A**: a dark sidebar, summary tiles and a balanced panel grid. It covers the Dashboard and the Pipeline, drawn at 1440 px wide with the brand tokens and rendered in Chrome. The other screens (Deals, Contacts, Organizations and the detail pages) use the same sidebar, title row, panels, tables and buttons.

Files in `docs/mockups/`: `option-a-dashboard.html` and `option-a-pipeline.html` (with `.png` screenshots beside them), styled by `base.css` and `option-a.css`, and built by `option-a.js` from the sample figures in `data.js`. Options B (top navigation) and C (light sidebar) are kept in the same folder for reference only and are not the design. The figures are sample values and agree across screens.

**Shell (all screens)**
- A fixed Midnight sidebar, 220 px wide, with Sea Mist text. At the top: "Accountable" in white (Instrument Sans, bold, 20 px) and the tagline "Know where every deal stands" in Instrument Serif. Below: Dashboard, Pipeline, Deals, Contacts, Organizations. The current item is a Sea Green pill with Midnight text (N1).
- The content area has 28 px top and 32 px side padding on the `#F0F4F5` page. A title row holds the page title (26 px, bold) with a one-line subtitle under it, and the page's primary action on the right (Sea Green button, Midnight text, 8 px radius).
- Panels are white, 12 px radius, soft shadow, 20 px padding, no outline. Panel titles are 16 px semibold with a one-line caption under them in muted text (`#4B6B77`).
- Chips, buttons and links: links are Cerulean. Money, percentages, dates and counts are in JetBrains Mono.

**Dashboard** (H1 to H9): the title row shows "Dashboard" and today's date. Under it, in order:
1. Five summary tiles in one row (H1): Open pipeline, Expected revenue, Won last 6 months, Deals won, and Late deals. Each has a small label, a 22 px mono figure and a one-line note. The Late deals tile is a Raspberry tile with white text, and is the only coloured one. Money reads `$329,000 USD`.
2. A two-column row (H2, H3): **Revenue won by month** as a Sea Green line chart with a soft fill and the latest value labelled, and **Deals won by month** as Cerulean bars with the count above each bar. Both cover Jun to Nov. Axis titles say USD where money is shown.
3. A two-column row (H4, H5): **Pipeline funnel** with one bar per stage in its stage colour (stage name and deal count inside the bar, the value in mono under it, bar width in proportion to value), and **Expected revenue by close month** as Sea Green bars with a Raspberry "Late" bar at the left. The caption says deals closing after the last month shown are not included.
4. A two-column row (H6, H7): **Follow-ups** with a Done checkbox on each row, overdue rows first with the description in semibold and "6 days overdue" in Raspberry, then upcoming rows with the date; and **Recent activity** with a type tag (Stage in Midnight, Call in Cerulean, Email in Marigold, Note in Sea Mist), the description, the linked record and the date. Rows are shaded alternately instead of lined.
5. Every chart point and bar has a tooltip with its exact value (H9).

![Dashboard mockup](mockups/option-a-dashboard.png)

**Pipeline** (P1 to P9): the title row shows "Pipeline" with the hint "Drag a card to change its stage" and a Sea Green "+ Add deal" button.
1. A summary strip in one white panel (P2): Open value, Expected revenue, Open deals, Average deal, Late deals (Raspberry figure), and on the right a stacked bar of open value by stage, captioned "Open value by stage".
2. The board has six columns in stage order (P1). New, Qualified, Proposal and Negotiation are equal width. Won and Lost are slightly narrower. Each column is a rounded light-grey lane (`#E6EDEF`) with a header showing the stage chip in its stage colour, the deal count, then Value and Expected as two mono lines.
3. Cards are white, 10 px radius, with a light shadow (P3). From top to bottom: deal name (semibold, one line, ellipsis), organization, value in mono as `$28,500 USD`, then one row with contact initials in a circle, the close date and the probability. A late card shows its close date in Raspberry and a Raspberry "LATE" pill. The number of days late goes in a tooltip.
4. Each lane ends with a muted "+ N more" line where the column has more deals than it shows, and a text button "+ Add deal" (P8).
5. The mockup shows one card mid-drag (lifted, slightly tilted, with a deeper shadow), its original position faded, and a dashed Sea Green drop gap in the target column (P4).

![Pipeline mockup](mockups/option-a-pipeline.png)

Notes on the mockups:
- The sidebar is Midnight with Sea Mist text. The brand defines only light and dark page surfaces, so a dark sidebar on a light page is a design choice to confirm. The owner chose it with Option A.
- The mockups load the fonts from Google Fonts and fall back to system fonts when offline. The build bundles the real fonts (G4).
- The Expected figure on the Won and Lost columns equals value and zero, because their probabilities are 100% and 0%.
- The mockups are built with a small script from shared sample data, so they are for viewing in a browser. They are not code to reuse in the app.
- Earlier mockups (`dashboard`, `pipeline`, `deals`) are in `docs/mockups-old/`. The Deals table design there is still the reference for the Deals page until a new one is drawn.
### Brand application

From the brand skill; light mode only.

- **Fonts**: Instrument Sans for headings and body. Instrument Serif only for short accents, such as the empty-state line or the sidebar tagline. JetBrains Mono for money amounts, percentages, dates in tables and identifiers, so numbers line up.
- **Tokens** (in `tokens.css`):

| Token | Value | Use |
|---|---|---|
| `--sea-green` | `#06D6A0` | Primary buttons (with Midnight text), chart fills |
| `--marigold` | `#FFC145` | Secondary buttons, highlights, chart series 2 |
| `--coral` | `#F78C6B` | Tertiary, chart series 3 |
| `--cerulean` | `#118AB2` | Information, links, chart series 4 (white text on it) |
| `--raspberry` | `#EF476F` | Late, overdue, delete (white text on it) |
| `--midnight` | `#073B4C` | Text on light backgrounds |
| `--sea-mist` | `#CDD8DB` | Dividers, neutral chips, disabled |
| `--page` | `#F0F4F5` | Page background |
| `--panel` | `#FFFFFF` | Panels and cards |
| `--sea-green-text`, `--marigold-text` | darkened versions | Any small text in those hues on light backgrounds |

The darkened text shades have to be picked and checked against 4.5:1 contrast on white and on the page colour during the build. They are not yet chosen.

- **Charts**: series use Sea Green, Marigold, Coral, Cerulean, Raspberry in that order. Line and bar charts use Sea Green as the main series and Cerulean for comparisons. Raspberry appears only for late values.
- **Stage chips**: New in Sea Mist with Midnight text, Qualified in Cerulean with white text, Proposal in Marigold, Negotiation in Coral, Won in Sea Green, Lost in Midnight with white text. All with Midnight or white text as the brand pairs them. The funnel and board use the same stage colours.
- **Panels** are rounded (about 12 px) with a soft shadow, no outline and no single-edge borders. Table rows are separated by spacing and subtle row tints, not by lines on one edge. No page-top rule. Gradients are not used, apart from, at most, one subtle one in a chart fill.
- **Tone**: plain business English. Short labels such as "Add deal", "Log activity", "Mark done". No exclamation marks and no marketing phrasing. Empty states say what is missing and what to do, in one line. Example confirmation: "Delete Harbour Spa? Its 3 activities will be deleted too. This can't be undone."
- **Money** always shows the currency, as `$12,400 USD` (concern 9).

### Testing

- **Backend (pytest)**: every rule in this spec as a test against a temporary database: probability defaults and hand-set probability, close date on Won and Lost, late logic, stage-change entries from each route, move and re-numbering within and between columns, delete blocks and cascades of activities, activity constraints, dashboard figures against a small known data set, seed validity (S3 to S6).
- **Frontend (Vitest)**: money and date formatting, board totals calculation, optimistic move logic, table sorting and search, forms validation.
- **End to end (Playwright with Chrome)**: against a temporary database that is seeded freshly for each run. Flows: add, search, sort, edit, delete (and blocked delete) for each table; contact status filter; drag between columns and within a column, then reload; add a deal into a column; log an activity with a follow-up and see it on the dashboard, tick it done; win a deal and see the dashboard change; restart the backend and see the data kept; the seed command restores sample data. Each test checks the browser console for errors.
- **Manual browser pass** (SC8): before calling the work done, walk through every section and action as a salesperson would, look at every screen against the brand, and confirm the console is clean. Record the result in `docs/STATUS.md`.

### Build order

Each step ends working and tested, and updates `docs/STATUS.md`.

1. Repo skeleton: root `package.json` scripts, uv project, FastAPI hello, Vite app, proxy, `npm run dev`, test runners wired up.
2. Database, rules and seed, with backend tests. `npm run seed` works.
3. Organizations, contacts and deals API with the delete rules.
4. App shell, brand tokens, shared table, form panel and confirmation dialog; Organizations page and detail.
5. Contacts and Deals pages and details.
6. Activities and timelines, with stage-change entries.
7. Pipeline board with drag and drop.
8. Dashboard.
9. End-to-end tests, then the manual browser pass and fixes.

## Open points that don't block the build

- Sign-in, shared data and who-did-what are for a later intent, as the intent says.
- Making the app available beyond the local computer is for later.
- Moving the data to Supabase later will affect the database layer only. Keeping all queries in the backend and all rules in `rules.py` keeps that change small.
