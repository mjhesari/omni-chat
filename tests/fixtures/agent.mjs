// Synthetic browser fixture only. Never used by the real CLI/runtime launch.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { createLocalRuntime } from "../../packages/local-agent/dist/server.js";
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "omnidesk-agent-ui-"));
const workspace = path.join(temp, "sample-project");
fs.mkdirSync(workspace);
fs.mkdirSync(path.join(workspace, "app"));
fs.writeFileSync(
  path.join(workspace, "app", "page.tsx"),
  'export default function Page() { return "Workspace fixture"; }',
);
fs.writeFileSync(path.join(workspace, ".env.local"), "PRIVATE_FIXTURE");
const state = process.env.OMNIDESK_AGENT_HOME;
if (!state) throw new Error("fixture_state_missing");
let pending;
const runtime = await createLocalRuntime({
  workspace,
  stateDir: state,
  origin: "http://127.0.0.1:3015",
  confirmPairing: () =>
    new Promise((resolve) => {
      pending = resolve;
    }),
});
const control = http.createServer(async (req, res) => {
  res.setHeader("Content-Type", "application/json");
  if (req.url === "/health") {
    res.end("{}");
    return;
  }
  if (req.url === "/__test/code") {
    runtime.revokeAll();
    res.end(JSON.stringify({ code: runtime.issuePairing() }));
    return;
  }
  if (req.url === "/__test/approve") {
    if (!pending) {
      res.writeHead(409);
      res.end("{}");
      return;
    }
    pending(true);
    pending = undefined;
    res.end("{}");
    return;
  }
  res.writeHead(404);
  res.end("{}");
});
control.listen(20241, "127.0.0.1");
let closing = false;
async function stop() {
  if (closing) return;
  closing = true;
  pending?.(false);
  await runtime.close();
  await new Promise((resolve) => control.close(resolve));
  fs.rmSync(temp, { recursive: true, force: true });
  fs.rmSync(state, { recursive: true, force: true });
}
process.on("SIGTERM", () => void stop());
process.on("SIGINT", () => void stop());
