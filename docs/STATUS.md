# Status

## Where we are

Planning is done. No application code has been written yet.

## Done

- `docs/intent.md`: interviewed and updated with the answers (freelancer user, soap manufacturer sample data with about 50 deals, stage probabilities, late rule, Won/Lost close date, blocked deletes, contacts need an organization, 6-month charts, performance and start-up constraints).
- `docs/spec.md`: requirements and design for the MVP, with 15 concerns listed at the top.
- `docs/BRAND.md` added (concern 1 answered). Concerns 2 to 15 in `docs/spec.md` have answers from the owner.
- Three design options for the Dashboard and Pipeline in `docs/mockups/` (`option-a`, `option-b`, `option-c`, each with `-dashboard` and `-pipeline` HTML and PNG). Rendered in Chrome with the Playwright MCP server at 1440 px wide.
- Option A (dark sidebar, summary tiles, balanced panel grid) is chosen. Its layout, colours and behaviour are recorded in `docs/spec.md` under "Mockups". Options B and C are kept for reference only.
- The earlier mockups (Dashboard, Pipeline, Deals table) moved to `docs/mockups-old/`. The Deals table there is still the reference for the Deals page.

## Next

1. Draw the Deals, Contacts, Organizations and detail pages in the Option A style, or follow the Option A shell when building them.
2. Build step 1 of the spec: repo skeleton, root `package.json` scripts, uv project, FastAPI, Vite app, test runners.

## How to run

Not available yet. The commands will be `npm install` once, then `npm run dev`, `npm test` and `npm run seed` (see `docs/spec.md`).
