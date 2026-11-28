# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far

## Testing

Run `npm test` from the repo root. It runs every suite in order and exits non-zero if any fail:

1. Backend unit tests (pytest)
2. Frontend typecheck (tsc)
3. Frontend unit tests (Vitest)
4. End-to-end tests (Playwright, in `e2e/`, starts the app itself)

Tests use their own databases and never touch real data. Run `npm test` and make it pass before finishing any piece of work.

Update `docs/STATUS.md` when you finish a piece of work
