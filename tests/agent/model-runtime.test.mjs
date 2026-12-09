import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { randomUUID, randomBytes, createHmac, createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { createLocalRuntime } from "../../packages/local-agent/dist/server.js";
import { Store } from "../../packages/local-agent/dist/storage/sqlite.js";
import { channelRequestText } from "../../packages/agent-protocol/dist/index.js";
import { createModelGateway } from "../fixtures/model-gateway.mjs";
test("v1 inspection state migrates transactionally and interruption is not replayed on reopening", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "omnidesk-m2-migrate-")),
    filename = path.join(dir, "state.sqlite"),
    task = randomUUID(),
    workspace = randomUUID(),
    actor = randomUUID();
  try {
    const db = new DatabaseSync(filename);
    db.exec(
      "CREATE TABLE tasks(id TEXT PRIMARY KEY,workspace TEXT,owner TEXT,status TEXT,revision INTEGER,count INTEGER DEFAULT 0);CREATE TABLE events(task TEXT,seq INTEGER,data TEXT,PRIMARY KEY(task,seq));PRAGMA user_version=1;",
    );
    db.prepare("INSERT INTO tasks VALUES (?,?,?,?,?,?)").run(
      task,
      workspace,
      actor,
      "running",
      1,
      0,
    );
    db.prepare("INSERT INTO events VALUES (?,?,?)").run(
      task,
      1,
      JSON.stringify({
        protocol: "omnidesk.agent/1",
        taskId: task,
        workspaceId: workspace,
        seq: 1,
        at: new Date().toISOString(),
        body: { type: "task.status", status: "running" },
      }),
    );
    db.close();
    let store = new Store(filename);
    assert.equal(store.snapshot(task).mode, "inspect");
    assert.equal(store.snapshot(task).status, "interrupted");
    assert.equal(store.snapshot(task).latestSeq, 2);
    assert.equal(store.db.prepare("PRAGMA user_version").get().user_version, 5);
    store.db.close();
    store = new Store(filename);
    assert.equal(store.snapshot(task).latestSeq, 2);
    store.db.close();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
test("native read-only task operates without Next, cancels upstream, pins profile and never replays on reload/restart", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "omnidesk-m2-native-")),
    root = path.join(dir, "workspace");
  fs.mkdirSync(root);
  fs.mkdirSync(path.join(root, "app"));
  fs.writeFileSync(
    path.join(root, "app/page.tsx"),
    'Workspace fixture; const privateValue="fixture-management";',
  );
  fs.writeFileSync(path.join(root, ".env.local"), "PRIVATE_FIXTURE");
  const gateway = await createModelGateway();
  let profileAllowed = false;
  let deferConfirmation = false,
    pendingConfirmation;
  const options = {
    stateDir: path.join(dir, "state"),
    workspace: root,
    origin: "http://127.0.0.1:3015",
    confirmPairing: async () => true,
    confirmProfile: async () =>
      deferConfirmation
        ? new Promise((resolve) => {
            pendingConfirmation = resolve;
          })
        : profileAllowed,
  };
  let runtime = await createLocalRuntime(options),
    token;
  async function request(route, body) {
    const nonce = Date.now() + "." + randomBytes(16).toString("hex"),
      method = body === undefined ? "GET" : "POST",
      authorization = token ? "Bearer " + token : "";
    return fetch(runtime.url + route, {
      method,
      headers: {
        "X-OmniDesk-Runtime": runtime.runtimeId,
        "X-OmniDesk-Nonce": nonce,
        "X-OmniDesk-Proof": createHmac("sha256", runtime.transportKey)
          .update(
            channelRequestText(
              nonce,
              method,
              route,
              authorization,
              createHash("sha256")
                .update(body === undefined ? "" : JSON.stringify(body))
                .digest("hex"),
            ),
          )
          .digest("hex"),
        ...(token ? { Authorization: authorization } : {}),
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  }
  async function terminal(taskId) {
    for (let n = 0; n < 300; n++) {
      const snapshot = await (await request("/v1/tasks/" + taskId)).json();
      if (!["queued", "running"].includes(snapshot.status)) return snapshot;
      await new Promise((r) => setTimeout(r, 10));
    }
    throw new Error("fixture_task_timeout");
  }
  try {
    const paired = await (
      await request("/v1/pairing/redeem", {
        code: runtime.issuePairing(),
        origin: options.origin,
      })
    ).json();
    token = paired.accessToken;
    const saved = {
      version: 1,
      revision: randomUUID(),
      name: "Fixture",
      baseUrl: gateway.baseUrl,
      apiKey: "fixture-inference",
      managementKey: "fixture-management",
      chatMode: "gateway",
      managementMode: "mock",
    };
    assert.equal(
      (await request("/v1/gateway/adopt", { connection: saved })).status,
      403,
    );
    profileAllowed = true;
    deferConfirmation = true;
    const revokedAdoption = request("/v1/gateway/adopt", { connection: saved });
    for (let n = 0; !pendingConfirmation && n < 100; n++)
      await new Promise((r) => setTimeout(r, 10));
    assert.ok(pendingConfirmation);
    await request("/v1/revoke", {});
    pendingConfirmation(true);
    assert.equal((await revokedAdoption).status, 401);
    assert.equal(
      fs.existsSync(path.join(options.stateDir, "gateway-profile.json")),
      false,
    );
    deferConfirmation = false;
    token = (
      await (
        await request("/v1/pairing/redeem", {
          code: runtime.issuePairing(),
          origin: options.origin,
        })
      ).json()
    ).accessToken;
    const adopted = await (
      await request("/v1/gateway/adopt", { connection: saved })
    ).json();
    await request("/v1/gateway/commit", {
      profileId: adopted.pointer.profileId,
      revision: adopted.revision,
    });
    const command = (prompt) => ({
      protocol: "omnidesk.agent/1",
      commandId: randomUUID(),
      workspaceId: runtime.workspaceId,
      body: {
        type: "task.start",
        mode: "read",
        modelId: "fixture/model",
        profileRevision: adopted.revision,
        prompt,
        allowWorkspaceContext: true,
      },
    });
    assert.equal(
      (await request("/v1/commands", command("Explain"))).status,
      409,
    );
    await request("/v1/gateway/probe", {
      modelId: "fixture/model",
      revision: adopted.revision,
      consent: true,
    });
    const input = command("Explain fixture-inference");
    const receipt = await (await request("/v1/commands", input)).json();
    assert.ok(receipt.taskId);
    assert.deepEqual(
      await (await request("/v1/commands", input)).json(),
      receipt,
    );
    const done = await terminal(receipt.taskId);
    assert.equal(done.status, "completed");
    assert.equal(done.mode, "read");
    assert.ok(done.answer.includes("Workspace fixture explained"));
    assert.ok(!done.prompt.includes("fixture-inference"));
    assert.ok(!JSON.stringify(gateway.requests).includes("fixture-management"));
    const toolMessage = gateway.requests
      .flatMap((r) => r.messages)
      .find((m) => m.role === "tool" && m.content.includes("workspace-file"));
    assert.ok(toolMessage);
    const toolData = JSON.parse(toolMessage.content);
    assert.equal(
      toolData.source.sha256,
      createHash("sha256")
        .update(fs.readFileSync(path.join(root, "app/page.tsx")))
        .digest("hex"),
    );
    const secretReceipt = await (
      await request("/v1/commands", command("echo-secret-fixture"))
    ).json();
    const redacted = await terminal(secretReceipt.taskId);
    assert.equal(redacted.status, "completed");
    assert.ok(!redacted.answer.includes("fixture-inference"));
    assert.ok(!redacted.answer.includes("fixture-management"));
    assert.ok(redacted.answer.includes("[redacted]"));
    const count = gateway.requests.length;
    const stream = await (
      await request("/v1/tasks/" + receipt.taskId + "/events?afterSeq=0")
    ).text();
    assert.ok(stream.includes("workspace_read"));
    assert.equal(gateway.requests.length, count);
    const bad = await (
      await request("/v1/commands", command("unknown-tool"))
    ).json();
    assert.equal((await terminal(bad.taskId)).status, "failed");
    assert.ok(
      !(
        await (await request("/v1/tasks/" + bad.taskId + "/events")).text()
      ).includes("tool.started"),
    );
    const requestsBeforeCancel = gateway.requests.length;
    const wait = await (
      await request("/v1/commands", command("wait then explain"))
    ).json();
    for (
      let n = 0;
      gateway.requests.length === requestsBeforeCancel && n < 300;
      n++
    )
      await new Promise((r) => setTimeout(r, 10));
    assert.equal(gateway.requests.length, requestsBeforeCancel + 1);
    await request("/v1/commands", {
      protocol: "omnidesk.agent/1",
      commandId: randomUUID(),
      workspaceId: runtime.workspaceId,
      body: { type: "task.cancel", taskId: wait.taskId },
    });
    const cancelled = await terminal(wait.taskId);
    assert.equal(cancelled.status, "cancelled");
    await new Promise((r) => setTimeout(r, 650));
    assert.equal((await terminal(wait.taskId)).latestSeq, cancelled.latestSeq);
    assert.ok(gateway.aborted > 0);
    const requestsBeforeDrift = gateway.requests.length;
    const drift = await (
      await request("/v1/commands", command("wait while profile changes"))
    ).json();
    for (
      let n = 0;
      gateway.requests.length === requestsBeforeDrift && n < 300;
      n++
    )
      await new Promise((r) => setTimeout(r, 10));
    assert.equal(gateway.requests.length, requestsBeforeDrift + 1);
    await request("/v1/gateway/profile", {
      revision: adopted.revision,
      connection: { ...saved, revision: randomUUID() },
    });
    const failed = await terminal(drift.taskId);
    assert.equal(failed.status, "failed");
    assert.ok(
      (
        await (await request("/v1/tasks/" + drift.taskId + "/events")).text()
      ).includes("conflict"),
    );
    await runtime.close();
    runtime = await createLocalRuntime(options);
    const stable = await (await request("/v1/tasks/" + receipt.taskId)).json();
    assert.equal(stable.answer, done.answer);
    assert.equal(stable.latestSeq, done.latestSeq);
    assert.equal(gateway.requests.length, count + 3);
  } finally {
    await runtime.close();
    await gateway.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
