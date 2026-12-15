// Synthetic browser fixture only. Never used by the real CLI/runtime launch.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { createLocalRuntime } from "../../packages/local-agent/dist/server.js";
import { createModelGateway } from "./model-gateway.mjs";
import { randomUUID } from "node:crypto";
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
const modelGateway = await createModelGateway();
const runtimeOptions = {
  workspace,
  stateDir: state,
  origin: "http://127.0.0.1:3015",
  confirmPairing: () =>
    new Promise((resolve) => {
      pending = resolve;
    }),
  allowFileChanges: true,
  confirmApply: () =>
    new Promise((resolve) => {
      pending = resolve;
    }),
  confirmProfile: () =>
    new Promise((resolve) => {
      pending = resolve;
    }),
};
let runtime = await createLocalRuntime(runtimeOptions);
const webConfig = process.env.OMNIDESK_CONFIG_FILE;
if (!webConfig) throw new Error("fixture_web_config_missing");
fs.mkdirSync(path.dirname(webConfig), { recursive: true, mode: 0o700 });
function resetProfile() {
  fs.rmSync(path.join(state, "gateway-profile.json"), { force: true });
  fs.writeFileSync(
    webConfig,
    JSON.stringify({
      version: 1,
      revision: randomUUID(),
      name: "Fixture",
      baseUrl: modelGateway.baseUrl,
      apiKey: "fixture-inference",
      managementKey: "fixture-management",
      chatMode: "gateway",
      managementMode: "mock",
    }),
    { mode: 0o600 },
  );
}
resetProfile();
const control = http.createServer(async (req, res) => {
  res.setHeader("Content-Type", "application/json");
  if (req.url === "/health") {
    res.end("{}");
    return;
  }
  if (req.url === "/__test/code") {
    pending?.(false);
    pending = undefined;
    runtime.revokeAll();
    await runtime.close();
    runtime = await createLocalRuntime(runtimeOptions);
    fs.rmSync(path.join(workspace, "app/new.ts"), { force: true });
    resetProfile();
    res.end(JSON.stringify({ code: runtime.issuePairing(), workspace }));
    return;
  }
  if (req.url === "/__test/new-code") {
    res.end(JSON.stringify({ code: runtime.issuePairing() }));
    return;
  }
  if (req.url === "/__test/file-state") {
    const file = path.join(workspace, "app/new.ts");
    res.end(
      JSON.stringify({
        exists: fs.existsSync(file),
        content: fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null,
      }),
    );
    return;
  }
  if (req.url === "/__test/model-count") {
    res.end(JSON.stringify({ count: modelGateway.requests.length }));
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
  if (req.url === "/__test/pending") {
    res.end(JSON.stringify({ pending: !!pending }));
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
  await modelGateway.close();
  await new Promise((resolve) => control.close(resolve));
  fs.rmSync(temp, { recursive: true, force: true });
  fs.rmSync(state, { recursive: true, force: true });
}
process.on("SIGTERM", () => void stop());
process.on("SIGINT", () => void stop());
