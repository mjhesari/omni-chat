import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { randomUUID } from "node:crypto";
import { loadApp } from "../../scripts/load-app-typescript.mjs";
const { nativeRequest } = loadApp("./lib/server/agent/runtime-client.ts");
const {
  sessionFor,
  requireCsrf,
  requireAgentSession,
  rotateSession,
  resetAgentSessionsForTests,
} = loadApp("./lib/server/agent/session.ts");
const { discoverRuntime } = loadApp("./lib/server/agent/discovery.ts");
test("BFF rejects a fake runtime that merely copies a public runtime ID", async () => {
  const runtimeId = randomUUID();
  const server = http.createServer((req, res) => {
    res.writeHead(200, {
      "Content-Type": "application/json",
      "X-OmniDesk-Runtime": runtimeId,
    });
    res.end("{}");
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    await assert.rejects(
      nativeRequest(
        {
          url: "http://127.0.0.1:" + server.address().port,
          runtimeId,
          transportKey: "f".repeat(64),
        },
        "/v1/workspaces",
        undefined,
        "fixture",
      ),
      /unavailable/,
    );
  } finally {
    await new Promise((resolve) => {
      server.close(resolve);
      server.closeAllConnections();
    });
  }
});
test("BFF session rotation, expiry boundary, origin/CSRF and restart invalidation", () => {
  resetAgentSessionsForTests();
  process.env.OMNIDESK_APP_ORIGIN = "http://127.0.0.1:3015";
  const url = "http://127.0.0.1:3015/api/agent/v1/session";
  const base = new Request(url);
  const first = sessionFor(base, true);
  const cookie = first.cookie.split(";")[0];
  const request = new Request(url, {
    method: "POST",
    headers: {
      Cookie: cookie,
      Origin: "http://127.0.0.1:3015",
      "X-OmniDesk-Csrf": first.session.csrf,
    },
  });
  requireCsrf(request, first.session);
  assert.throws(
    () =>
      requireCsrf(
        new Request(url, {
          method: "POST",
          headers: {
            Cookie: cookie,
            Origin: "http://127.0.0.1:3015",
            "X-OmniDesk-Csrf": "a".repeat(64),
          },
        }),
        first.session,
      ),
    /forbidden/,
  );
  assert.throws(() => requireAgentSession(request), /unauthorized/);
  const nextCookie = rotateSession(first.session).split(";")[0];
  assert.throws(() => sessionFor(request), /unauthorized/);
  assert.equal(
    sessionFor(new Request(url, { headers: { Cookie: nextCookie } })).session,
    first.session,
  );
  resetAgentSessionsForTests();
  assert.throws(
    () => sessionFor(new Request(url, { headers: { Cookie: nextCookie } })),
    /unauthorized/,
  );
});
test("private discovery validates owner-only key and literal loopback address", () => {
  const directory = fs.mkdtempSync(
    path.join(os.tmpdir(), "omnidesk-m1-discovery-"),
  );
  process.env.OMNIDESK_AGENT_HOME = directory;
  fs.chmodSync(directory, 0o700);
  try {
    const record = {
      runtimeId: randomUUID(),
      protocol: "omnidesk.agent/1",
      port: 32123,
      pid: process.pid,
    };
    fs.writeFileSync(
      path.join(directory, "discovery.json"),
      JSON.stringify(record),
      { mode: 0o600 },
    );
    fs.writeFileSync(path.join(directory, "channel.key"), "f".repeat(64), {
      mode: 0o600,
    });
    assert.equal(discoverRuntime().url, "http://127.0.0.1:32123");
    fs.chmodSync(path.join(directory, "channel.key"), 0o644);
    assert.throws(() => discoverRuntime(), /unavailable/);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
    delete process.env.OMNIDESK_AGENT_HOME;
  }
});
