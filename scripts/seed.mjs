// npm run seed: reset the database to the sample data.
import { requireUv, run } from "./lib.mjs";

requireUv();
process.exit(run("uv run python -m backend.app.seed"));
