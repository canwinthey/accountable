// npm run dev: start the backend and the frontend together.
// Environment (all optional): BACKEND_PORT, FRONTEND_PORT, ACCOUNTABLE_DB, ACCOUNTABLE_NO_OPEN.
import { port, requireUv, start, stop } from "./lib.mjs";

requireUv();

const backendPort = port(process.env.BACKEND_PORT, "8000");
const frontendPort = port(process.env.FRONTEND_PORT, "5173");
const env = { ...process.env, BACKEND_PORT: backendPort, FRONTEND_PORT: frontendPort };

const backend = start(`uv run uvicorn backend.app.main:create_app --factory --host 127.0.0.1 --port ${backendPort}`, { env });
const frontend = start(`npm run dev -w frontend`, { env });

let stopping = false;
function shutdown(code = 0) {
  if (stopping) return;
  stopping = true;
  stop(backend);
  stop(frontend);
  process.exit(code);
}

for (const [name, child] of [["Backend", backend], ["Frontend", frontend]]) {
  child.on("exit", (code) => {
    if (!stopping) {
      console.error(`${name} stopped (code ${code}).`);
      shutdown(code ?? 1);
    }
  });
}
process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));
