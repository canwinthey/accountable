import os from "node:os";
import path from "node:path";
import { defineConfig } from "@playwright/test";

// The tests run their own app instance on their own ports with their own database file,
// so they never touch data/accountable.db.
export const BACKEND_PORT = 8101;
export const FRONTEND_PORT = 5199;
export const TEST_DB = path.join(os.tmpdir(), "accountable-e2e", "e2e.db");

export default defineConfig({
  testDir: ".",
  testMatch: "**/*.spec.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 30_000,
  reporter: [["list"]],
  outputDir: "../test-results",
  use: {
    baseURL: `http://127.0.0.1:${FRONTEND_PORT}`,
    channel: "chrome",
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
  },
  webServer: {
    command: "node e2e/start-app.mjs",
    cwd: "..",
    url: `http://127.0.0.1:${FRONTEND_PORT}`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      BACKEND_PORT: String(BACKEND_PORT),
      FRONTEND_PORT: String(FRONTEND_PORT),
      ACCOUNTABLE_DB: TEST_DB,
      ACCOUNTABLE_NO_OPEN: "1",
    },
  },
});
