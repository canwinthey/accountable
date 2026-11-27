// Runs after `npm install`: installs the Python dependencies with uv.
import { requireUv, run } from "./lib.mjs";

const major = Number(process.versions.node.split(".")[0]);
if (major < 24) {
  console.error(`Node 24 or later is required. This is Node ${process.versions.node}.`);
  process.exit(1);
}
requireUv();
process.exit(run("uv sync"));
