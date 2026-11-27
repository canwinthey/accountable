// npm test: run every test suite, fail if any fails. Tests use their own databases.
import { requireUv, run } from "./lib.mjs";

requireUv();

const suites = [
  ["backend (pytest)", "uv run pytest -q"],
  ["frontend (typecheck)", "npm run typecheck -w frontend"],
  ["frontend (vitest)", "npm run test -w frontend"],
  ["end to end (playwright)", "npx playwright test -c e2e/playwright.config.ts"],
];

const failed = [];
for (const [name, commandLine] of suites) {
  console.log(`\n=== ${name} ===`);
  if (run(commandLine) !== 0) failed.push(name);
}

if (failed.length > 0) {
  console.error(`\nFailed: ${failed.join(", ")}`);
  process.exit(1);
}
console.log("\nAll test suites passed.");
