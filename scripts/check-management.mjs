process.env.OMNIDESK_IGNORE_SAVED_CONNECTION = "1";
import assert from "node:assert/strict";
import { loadApp } from "./load-app-typescript.mjs";
const { GET } = loadApp("./app/api/management/[...segments]/route.ts");
process.env.OMNIDESK_CHAT_MODE = "gateway";
process.env.OMNIDESK_MANAGEMENT_MODE = "gateway";
process.env.OMNIROUTE_API_KEY = "test-inference";
process.env.OMNIROUTE_MANAGEMENT_KEY = "test-management";
process.env.OMNIROUTE_BASE_URL = "http://127.0.0.1:20129";
process.env.OMNIDESK_APP_ORIGIN = "http://127.0.0.1:3013";
const calls = [];
globalThis.fetch = async (url, options) => {
  calls.push(String(url));
  assert.equal(
    options.headers.Authorization,
    String(url).endsWith("/v1/models")
      ? "Bearer test-inference"
      : "Bearer test-management",
  );
  const parsed = new URL(url);
  if (parsed.pathname === "/v1/models")
    return Response.json({ data: [{ id: "combo-real", owned_by: "combo" }] });
  if (parsed.pathname === "/api/providers") {
    const offset = Number(parsed.searchParams.get("offset"));
    return Response.json({
      connections: Array.from(
        { length: offset === 0 ? 100 : 4 },
        (_, index) => ({
          id: `connection-${offset + index}`,
          provider: "vendor",
          apiKey: "PRIVATE",
          accessToken: "PRIVATE",
          providerSpecificData: { secret: "PRIVATE" },
          isActive: true,
          priority: 0,
        }),
      ),
      total: 104,
    });
  }
  if (parsed.pathname === "/api/models")
    return Response.json({
      models: [
        {
          fullModel: "vendor/model",
          provider: "vendor",
          alias: "alias",
          contextWindow: 0,
          available: true,
        },
      ],
    });
  return Response.json({
    combos: [
      {
        id: "db-id",
        name: "combo-real",
        models: [
          { kind: "model", model: "vendor/model", connectionId: "PRIVATE" },
        ],
        strategy: "priority",
        config: { privateSetting: "PRIVATE" },
      },
    ],
    total: 1,
  });
};
const request = new Request("http://127.0.0.1:3013/api/management/catalog");
const context = { params: Promise.resolve({ segments: ["catalog"] }) };
const result = await GET(request, context);
assert.equal(result.status, 200);
const data = await result.json();
assert.equal(data.connections.length, 104);
assert.equal(data.connections[0].priority, 0);
assert.equal(data.models[0].contextWindow, 0);
assert.equal(data.models[0].invocationId, undefined);
assert.equal(data.combos[0].invocationId, "combo-real");
assert.equal(data.combos[0].id, "db-id");
assert.ok(!JSON.stringify(data).includes("PRIVATE"));
assert.ok(calls.some((url) => url.includes("offset=100")));
globalThis.fetch = async () => new Response("PRIVATE", { status: 403 });
const denied = await GET(request, context);
assert.equal(denied.status, 403);
assert.deepEqual(await denied.json(), { error: { code: "forbidden" } });
const unsupported = await GET(request, {
  params: Promise.resolve({ segments: ["proxy", "anything"] }),
});
assert.equal(unsupported.status, 502);
console.log(
  "PASS stage 1: paginated inventory, exact invocation IDs, unknown/zero preservation, distinct credentials, secret allowlists, forbidden state, fixed BFF routes",
);

const service = loadApp("./lib/server/management.ts");
const { mapLog } = loadApp("./lib/integration/management-mapping.ts");
const { mapCombo, safeText } = loadApp(
  "./lib/integration/management-mapping.ts",
);
const ordinaryName = "omnidesk-qa-fixture-roundtrip";
const named = mapCombo({ id: "db-id", name: ordinaryName, models: [] }, [
  { id: ordinaryName, kind: "combo" },
]);
assert.equal(named.name, ordinaryName);
assert.equal(named.invocationId, ordinaryName);
assert.equal(safeText("omnidesk-qa-fixture-roundtrip"), ordinaryName);
assert.equal(safeText("key: sk-fixture-private-secret"), "key: [حذف‌شده]");
const log = {
  id: "log-1",
  timestamp: "2026-12-08T12:00:00Z",
  status: 200,
  model: "vendor/model",
  tokens: { in: 0, out: 2 },
  duration: 0,
  account: "PRIVATE",
  apiKeyName: "PRIVATE",
  requestBody: { secret: "PRIVATE" },
};
assert.equal(mapLog(log).tokens.total, undefined);
assert.equal(mapLog(log).tokens.input, 0);
assert.equal(mapLog(log).requestId, undefined);
assert.ok(!JSON.stringify(mapLog(log)).includes("PRIVATE"));
let payloadReads = 0;
globalThis.fetch = async (url) => {
  const parsed = new URL(url);
  if (parsed.pathname === "/api/usage/analytics") {
    assert.equal(parsed.searchParams.get("range"), "7d");
    assert.ok(
      parsed.searchParams.has("startDate") &&
        parsed.searchParams.has("endDate"),
    );
    return Response.json({
      summary: { totalRequests: 120, totalTokens: 0 },
      dailyTrend: [],
      byModel: [],
      byProvider: [],
    });
  }
  if (parsed.pathname === "/api/usage/call-logs")
    return Response.json([log, { ...log, id: "active", active: true }]);
  if (parsed.pathname.includes("combo-trace"))
    return Response.json({
      invocationId: "combo-test",
      decisions: [
        { target: "vendor/model", decision: "dispatched", detail: "PRIVATE" },
      ],
    });
  payloadReads++;
  return Response.json({
    ...log,
    requestBody: {
      messages: [{ role: "user", content: "hello Bearer private-token" }],
      apiKey: "PRIVATE",
    },
    responseBody: {
      choices: [{ message: { content: "answer" } }],
      secret: "PRIVATE",
    },
  });
};
const analytics = await service.managementAnalytics(
  new URLSearchParams({ range: "7d" }),
  new AbortController().signal,
);
assert.equal(analytics.summary.requests, 120);
assert.equal(analytics.summary.tokens, 0);
assert.equal(analytics.summary.averageLatencyMs, undefined);
assert.equal(analytics.coverage, "unknown");
await assert.rejects(
  service.managementAnalytics(
    new URLSearchParams({ model: "ignored" }),
    new AbortController().signal,
  ),
  { code: "unsupported" },
);
await assert.rejects(
  service.managementLogs(
    new URLSearchParams({ from: "2026-12-01" }),
    new AbortController().signal,
  ),
  { code: "unsupported" },
);
const logs = await service.managementLogs(
  new URLSearchParams(),
  new AbortController().signal,
);
assert.equal(logs.records.length, 1);
assert.equal(logs.hasMore, undefined);
assert.equal(payloadReads, 0);
const payload = await service.managementPayload(
  "log-1",
  new AbortController().signal,
);
assert.ok(payload.prompt.includes("[حذف‌شده]"));
assert.ok(!JSON.stringify(payload).includes("PRIVATE"));
assert.equal(payload.response, "answer");
const trace = await service.managementTrace(
  "combo-test",
  new AbortController().signal,
);
assert.equal(trace.steps[0].decision, "dispatched");
assert.ok(!JSON.stringify(trace).includes("PRIVATE"));
await assert.rejects(
  service.managementTrace("guessed-from-members", new AbortController().signal),
  { code: "invalid_request" },
);
console.log(
  "PASS stage 2: separate aggregates/pages, supported query mapping, unknown totals/coverage, explicit bounded payload reveal/redaction and recorded trace allowlists",
);

const { managementAction } = loadApp("./lib/server/management-actions.ts");
let writes = [];
globalThis.fetch = async (url, options) => {
  const path = new URL(url).pathname;
  if (options.method !== "GET") {
    writes.push({
      path,
      method: options.method,
      body: options.body ? JSON.parse(options.body) : undefined,
    });
    return Response.json(
      path === "/api/combos"
        ? { id: "created-id", apiKey: "PRIVATE" }
        : { success: true },
    );
  }
  if (path === "/api/models")
    return Response.json({
      models: [
        {
          fullModel: "vendor/model",
          provider: "vendor",
          available: true,
          alias: "old",
        },
      ],
    });
  if (path.includes("providers"))
    return Response.json({
      connection: {
        id: "connection-1",
        updatedAt: "revision-1",
        providerSpecificData: { secret: "PRIVATE" },
      },
    });
  return Response.json({
    id: "combo-1",
    name: "original",
    updatedAt: "revision-1",
    models: [{ kind: "combo-ref", comboName: "advanced" }],
    config: { unknown: "PRESERVE" },
  });
};
const signal = new AbortController().signal;
const created = await managementAction(
  {
    kind: "combo-create",
    confirmation: "new-combo",
    value: {
      name: "new-combo",
      strategy: "priority",
      models: ["vendor/model"],
    },
  },
  signal,
);
assert.deepEqual(created, { ok: true, id: "created-id" });
assert.deepEqual(writes[0].body.models, [
  { kind: "model", model: "vendor/model", weight: 1 },
]);
await managementAction(
  {
    kind: "combo-update",
    id: "combo-1",
    revision: "revision-1",
    confirmation: "original",
    value: { description: "changed" },
  },
  signal,
);
assert.deepEqual(writes[1].body, { description: "changed" });
assert.ok(
  !JSON.stringify(writes[1]).includes("config") &&
    !JSON.stringify(writes[1]).includes("models"),
);
const before = writes.length;
await assert.rejects(
  managementAction(
    {
      kind: "combo-delete",
      id: "combo-1",
      revision: "stale",
      confirmation: "original",
    },
    signal,
  ),
  { code: "conflict" },
);
await assert.rejects(
  managementAction(
    {
      kind: "combo-delete",
      id: "combo-1",
      revision: "revision-1",
      confirmation: "wrong",
    },
    signal,
  ),
  { code: "invalid_request" },
);
await assert.rejects(
  managementAction(
    {
      kind: "provider-update",
      id: "connection-1",
      revision: "revision-1",
      confirmation: "connection-1",
      value: { apiKey: "PRIVATE" },
    },
    signal,
  ),
  { code: "invalid_request" },
);
assert.equal(writes.length, before);
await managementAction(
  {
    kind: "provider-update",
    id: "connection-1",
    revision: "revision-1",
    confirmation: "connection-1",
    value: { name: "renamed", isActive: false },
  },
  signal,
);
assert.deepEqual(writes.at(-1).body, { name: "renamed", isActive: false });
await managementAction(
  {
    kind: "model-alias",
    expectedAlias: "old",
    confirmation: "vendor/model",
    value: { model: "vendor/model", alias: "new" },
  },
  signal,
);
assert.deepEqual(writes.at(-1).body, { model: "vendor/model", alias: "new" });
await managementAction(
  {
    kind: "combo-delete",
    id: "combo-1",
    revision: "revision-1",
    confirmation: "original",
  },
  signal,
);
assert.equal(writes.at(-1).method, "DELETE");
console.log(
  "PASS stage 3: exact create/update/delete/alias/provider bodies, explicit confirmation, stale-write rejection, advanced-config preservation and no credential edits",
);
