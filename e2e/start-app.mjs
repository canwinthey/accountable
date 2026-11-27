// Starts the app for the end-to-end tests with a brand new database file.
// The file is removed first, so the app creates and seeds it on start.
import fs from "node:fs";
import path from "node:path";

const db = process.env.ACCOUNTABLE_DB;
if (!db || path.basename(db) === "accountable.db") {
  console.error("Refusing to start: ACCOUNTABLE_DB must point at a test database.");
  process.exit(1);
}
fs.mkdirSync(path.dirname(db), { recursive: true });
for (const suffix of ["", "-wal", "-shm", "-journal"]) {
  fs.rmSync(db + suffix, { force: true });
}

await import("../scripts/dev.mjs");
