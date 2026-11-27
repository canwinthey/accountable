// Shared helpers for the root npm scripts. Works on Mac, Linux and Windows.
// Commands are fixed strings written in these scripts (no user input), run through the shell
// so that npm, npx and uv resolve the same way on every platform.
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const isWindows = process.platform === "win32";

/** Run a command line to completion, inheriting the terminal. Returns the exit code. */
export function run(commandLine, options = {}) {
  const result = spawnSync(commandLine, { cwd: root, stdio: "inherit", shell: true, ...options });
  if (result.error) {
    console.error(`Could not run "${commandLine}": ${result.error.message}`);
    return 1;
  }
  return result.status ?? 1;
}

/** Start a long-running command line. Returns the child process. */
export function start(commandLine, options = {}) {
  return spawn(commandLine, { cwd: root, stdio: "inherit", shell: true, ...options });
}

/** Stop a child and everything it started. */
export function stop(child) {
  if (!child || child.exitCode !== null) return;
  if (isWindows) {
    spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
  } else {
    child.kill("SIGTERM");
  }
}

/** Fail with a clear message when uv is not installed. */
export function requireUv() {
  const check = spawnSync("uv --version", { shell: true, stdio: "ignore" });
  if (check.status !== 0) {
    console.error(
      "uv is not installed. Install it from https://docs.astral.sh/uv/getting-started/installation/ and run this again.",
    );
    process.exit(1);
  }
}

/** Accept only plain port numbers, so they are safe to put in a command line. */
export function port(value, fallback) {
  const text = value ?? fallback;
  if (!/^\d{2,5}$/.test(text)) {
    console.error(`Not a valid port: ${text}`);
    process.exit(1);
  }
  return text;
}
