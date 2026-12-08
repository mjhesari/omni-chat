import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { randomUUID, randomBytes, createHash, createHmac } from "node:crypto";
import http from "node:http";
import { createLocalRuntime } from "../../packages/local-agent/dist/server.js";
import {
  channelRequestText,
  decodeCommand,
} from "../../packages/agent-protocol/dist/index.js";

test("protocol rejects unknown methods, arbitrary paths and major versions", () => {
  const cmd = {
    protocol: "omnidesk.agent/1",
    commandId: randomUUID(),
    workspaceId: randomUUID(),
    body: { type: "task.start", mode: "inspect" },
  };
  assert.equal(decodeCommand(cmd).body.type, "task.start");
  for (const bad of [
    { ...cmd, protocol: "2" },
    { ...cmd, root: "/private" },
    { ...cmd, body: { type: "terminal.exec", command: "anything" } },
    { ...cmd, body: { ...cmd.body, path: "../outside" } },
  ])
    assert.throws(() => decodeCommand(bad));
});

test("local runtime pairing, read boundary, refresh, replay and restart", async () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "omnidesk-m1-"));
  const root = path.join(temp, "workspace");
  fs.mkdirSync(root);
  fs.writeFileSync(
    path.join(root, "hello.ts"),
    'export const greeting = "hello";',
  );
  fs.writeFileSync(path.join(root, ".env.local"), "PRIVATE_FIXTURE");
  fs.writeFileSync(path.join(temp, "outside"), "OUTSIDE_FIXTURE");
  fs.symlinkSync(path.join(temp, "outside"), path.join(root, "escape"));
  let allow = false;
  let time = Date.now();
  const options = {
    stateDir: path.join(temp, "state"),
    workspace: root,
    origin: "http://127.0.0.1:3015",
    confirmPairing: async () => allow,
    now: () => time,
  };
  let runtime = await createLocalRuntime(options);
  const request = async (route, body, token, extra = {}) => {
    const nonce =
      extra["X-OmniDesk-Nonce"] ??
      Date.now() + "." + randomBytes(16).toString("hex");
    const method = body ? "POST" : "GET";
    const authorization = token ? "Bearer " + token : "";
    const proof = createHmac("sha256", runtime.transportKey)
      .update(
        channelRequestText(
          nonce,
          method,
          route,
          authorization,
          createHash("sha256")
            .update(body ? JSON.stringify(body) : "")
            .digest("hex"),
        ),
      )
      .digest("hex");
    return fetch(runtime.url + route, {
      method,
      headers: {
        "X-OmniDesk-Runtime": runtime.runtimeId,
        "X-OmniDesk-Nonce": nonce,
        "X-OmniDesk-Proof": proof,
        ...(token ? { Authorization: authorization } : {}),
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...extra,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  };
  try {
    assert.equal(runtime.address, "127.0.0.1");
    assert.equal((await request("/v1/workspaces")).status, 401);
    assert.equal(
      (await request("/v1/workspaces", null, null, { "X-OmniDesk-Proof": "" }))
        .status,
      401,
    );
    assert.equal(
      (
        await request("/v1/workspaces", null, null, {
          Origin: "https://other.invalid",
        })
      ).status,
      403,
    );
    assert.equal(
      await new Promise((resolve) => {
        http.get(
          runtime.url + "/v1/workspaces",
          { headers: { Host: "other.invalid" } },
          (res) => {
            res.resume();
            resolve(res.statusCode);
          },
        );
      }),
      403,
    );
    const code = runtime.issuePairing();
    assert.equal(
      (await request("/v1/pairing/redeem", { code, origin: options.origin }))
        .status,
      403,
    );
    allow = true;
    const code2 = runtime.issuePairing();
    assert.equal(
      (
        await request("/v1/pairing/redeem", {
          code: code2,
          origin: "http://localhost:9999",
        })
      ).status,
      403,
    );
    const paired = await (
      await request("/v1/pairing/redeem", {
        code: code2,
        origin: options.origin,
      })
    ).json();
    assert.ok(paired.accessToken);
    assert.ok(paired.refreshToken);
    assert.equal(
      (
        await request("/v1/pairing/redeem", {
          code: code2,
          origin: options.origin,
        })
      ).status,
      403,
    );
    const token = paired.accessToken;
    const replayNonce = Date.now() + "." + randomBytes(16).toString("hex");
    assert.equal(
      (
        await request("/v1/workspaces", null, token, {
          "X-OmniDesk-Nonce": replayNonce,
        })
      ).status,
      200,
    );
    assert.equal(
      (
        await request("/v1/workspaces", null, token, {
          "X-OmniDesk-Nonce": replayNonce,
        })
      ).status,
      401,
    );
    const workspaces = await (
      await request("/v1/workspaces", null, token)
    ).json();
    const workspaceId = workspaces.workspaces[0].id;
    assert.ok(workspaceId);
    assert.ok(!JSON.stringify(workspaces).includes(temp));
    const read = async (file, ws = workspaceId) =>
      request(
        "/v1/file?" + new URLSearchParams({ workspaceId: ws, path: file }),
        null,
        token,
      );
    assert.equal(
      (await (await read("hello.ts")).json()).content,
      'export const greeting = "hello";',
    );
    for (const file of [
      "../outside",
      ".env.local",
      "escape",
      "/etc/passwd",
      "C:/secret",
      "a:stream",
    ])
      assert.equal((await read(file)).status, 403);
    assert.equal((await read("hello.ts", randomUUID())).status, 403);
    const search = await (
      await request(
        "/v1/search?" + new URLSearchParams({ workspaceId, query: "greeting" }),
        null,
        token,
      )
    ).json();
    assert.equal(search.matches[0].path, "hello.ts");
    const start = {
      protocol: "omnidesk.agent/1",
      commandId: randomUUID(),
      workspaceId,
      body: { type: "task.start", mode: "inspect" },
    };
    const receipt = await (await request("/v1/commands", start, token)).json();
    assert.ok(receipt.taskId);
    assert.deepEqual(
      await (await request("/v1/commands", start, token)).json(),
      receipt,
    );
    assert.equal(
      (
        await request(
          "/v1/commands",
          { ...start, body: { type: "task.cancel", taskId: receipt.taskId } },
          token,
        )
      ).status,
      409,
    );
    await new Promise((resolve) => setTimeout(resolve, 150));
    const snapshot = await (
      await request("/v1/tasks/" + receipt.taskId, null, token)
    ).json();
    assert.equal(snapshot.status, "completed");
    const stream = await request(
      "/v1/tasks/" + receipt.taskId + "/events?afterSeq=0",
      null,
      token,
    );
    const events = await stream.text();
    assert.match(events, /event: agent/);
    assert.match(events, /task.completed/);
    assert.ok(!events.includes("PRIVATE_FIXTURE"));
    assert.equal((await request("/v1/tasks/" + receipt.taskId)).status, 401);
    assert.equal(
      (
        await request(
          "/v1/commands",
          {
            ...start,
            commandId: randomUUID(),
            body: { type: "terminal.exec" },
          },
          token,
        )
      ).status,
      400,
    );
    time += 16 * 60 * 1000;
    assert.equal((await request("/v1/workspaces", null, token)).status, 401);
    const rotated = await (
      await request("/v1/refresh", { refreshToken: paired.refreshToken })
    ).json();
    assert.ok(rotated.accessToken);
    assert.equal(
      (await request("/v1/workspaces", null, rotated.accessToken)).status,
      200,
    );
    assert.equal(
      (await request("/v1/refresh", { refreshToken: paired.refreshToken }))
        .status,
      401,
    );
    assert.equal(
      (await request("/v1/workspaces", null, rotated.accessToken)).status,
      401,
    );
    const fresh = await (
      await request("/v1/pairing/redeem", {
        code: runtime.issuePairing(),
        origin: options.origin,
      })
    ).json();
    await assert.rejects(createLocalRuntime(options), /runtime_locked/);
    await runtime.close();
    runtime = await createLocalRuntime(options);
    assert.equal(
      (await request("/v1/tasks/" + receipt.taskId, null, fresh.accessToken))
        .status,
      200,
    );
    assert.equal(
      fs.readFileSync(path.join(root, "hello.ts"), "utf8"),
      'export const greeting = "hello";',
    );
  } finally {
    await runtime.close();
    fs.rmSync(temp, { recursive: true, force: true });
  }
});
