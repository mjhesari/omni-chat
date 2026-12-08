import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadApp } from "./load-app-typescript.mjs";
const directory = fs.mkdtempSync(path.join(os.tmpdir(), "omnidesk-settings-"));
process.env.OMNIDESK_CONFIG_FILE = path.join(directory, "connection.json");
delete process.env.OMNIDESK_IGNORE_SAVED_CONNECTION;
for (const key of [
  "OMNIROUTE_API_KEY",
  "OMNIROUTE_MANAGEMENT_KEY",
  "OMNIROUTE_BASE_URL",
  "OMNIDESK_CHAT_MODE",
  "OMNIDESK_MANAGEMENT_MODE",
  "OMNIDESK_APP_ORIGIN",
])
  delete process.env[key];
const {
  readConnection,
  publicConnection,
  connectionCandidate,
  saveConnection,
} = loadApp("./lib/server/connection-settings.ts");
const { gatewayConfiguration } = loadApp("./lib/server/omniroute.ts");
const { GET, POST } = loadApp("./app/api/connection/route.ts");
const origin = "http://127.0.0.1:3014";
const payload = () => ({
  revision: publicConnection().revision,
  name: "My gateway",
  baseUrl: "http://127.0.0.1:20130/v1/",
  apiKey: "fixture-chat-secret",
  managementKey: "fixture-manage-secret",
  mode: "gateway",
  managementEnabled: true,
});
const request = (body, headers = {}) =>
  new Request(origin + "/api/connection", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: origin, ...headers },
    body: JSON.stringify(body),
  });
try {
  assert.equal(publicConnection().source, "empty");
  assert.equal(publicConnection().mode, "gateway");
  assert.equal(
    (await POST(request(payload(), { Origin: "https://evil.invalid" }))).status,
    403,
  );
  const saved = await POST(request(payload()));
  assert.equal(saved.status, 200);
  const safe = await saved.json();
  assert.equal(safe.source, "app");
  assert.equal(safe.baseUrl, "http://127.0.0.1:20130");
  assert.equal(safe.hasApiKey, true);
  assert.ok(!JSON.stringify(safe).includes("secret"));
  assert.equal(
    fs.statSync(process.env.OMNIDESK_CONFIG_FILE).mode & 0o777,
    0o600,
  );
  assert.equal(gatewayConfiguration().key, "fixture-chat-secret");
  assert.equal(gatewayConfiguration("management").key, "fixture-manage-secret");
  process.env.OMNIROUTE_API_KEY = "wrong-environment-key";
  assert.equal(gatewayConfiguration().key, "fixture-chat-secret");
  for (const baseUrl of [
    "file:///etc/passwd",
    "http://user:pass@localhost",
    "http://localhost?key=x",
    "http://localhost/other",
    "bad",
  ]) {
    assert.throws(() => connectionCandidate({ ...payload(), baseUrl }));
  }
  assert.throws(() => connectionCandidate({ ...payload(), revision: "stale" }));
  assert.throws(() =>
    connectionCandidate({
      ...payload(),
      baseUrl: "http://localhost:20131",
      apiKey: "",
    }),
  );
  const keep = {
    ...payload(),
    baseUrl: safe.baseUrl,
    apiKey: "",
    managementKey: "",
    clearManagementKey: true,
  };
  saveConnection(keep);
  assert.equal(readConnection().apiKey, "fixture-chat-secret");
  assert.equal(readConnection().managementKey, "");
  assert.equal(gatewayConfiguration("management").key, "fixture-chat-secret");
  const read = await GET(new Request(origin + "/api/connection"));
  assert.ok(!(await read.text()).includes("fixture-chat-secret"));
  globalThis.fetch = async (url, options) => {
    assert.ok(options.headers.Authorization.startsWith("Bearer fixture-"));
    return Response.json(
      String(url).includes("/v1/") ? { data: [] } : { connections: [] },
    );
  };
  const revision = readConnection().revision;
  const probe = await POST(
    new Request(origin + "/api/connection?test=1", {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify({ ...keep, revision }),
    }),
  );
  assert.equal(probe.status, 200);
  assert.deepEqual(await probe.json(), {
    chat: { ok: true, status: 200 },
    management: { ok: true, status: 200 },
  });
  assert.equal(readConnection().revision, revision, "test must not save");
  console.log(
    "Connection checks passed: env-free persistence, safe projection, origin guard, destination binding, revision conflicts, separate keys and read-only probes.",
  );
} finally {
  fs.rmSync(directory, { recursive: true, force: true });
}
