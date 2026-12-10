import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { createLocalRuntime } from "../../packages/local-agent/dist/server.js";
import {
  nativeRequest,
  nativeJson,
  decodeTokens,
} from "../../packages/agent-client/dist/index.js";
import {
  PROTOCOL,
  CONTROL_LEASE_MS,
} from "../../packages/agent-protocol/dist/index.js";
import { createModelGateway } from "../fixtures/model-gateway.mjs";
test("native replay never infers; stopped checkpoint resumes once as a fresh bounded child and lease expiry needs takeover", async () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "omnidesk-m6-native-")),
    root = path.join(temp, "project");
  fs.mkdirSync(root);
  fs.mkdirSync(path.join(root, "app"));
  fs.writeFileSync(path.join(root, "app/page.tsx"), "Workspace fixture");
  const gateway = await createModelGateway();
  let runtime,
    time = Date.now();
  try {
    runtime = await createLocalRuntime({
      workspace: root,
      stateDir: path.join(temp, "state"),
      origin: "http://127.0.0.1:3015",
      now: () => time,
      confirmPairing: async () => true,
      confirmProfile: async () => true,
    });
    const target = {
      url: runtime.url,
      runtimeId: runtime.runtimeId,
      transportKey: runtime.transportKey,
    };
    const tokens = decodeTokens(
      await nativeJson(
        await nativeRequest(target, "/v1/pairing/redeem", {
          code: runtime.issuePairing(),
          origin: "http://127.0.0.1:3015",
        }),
      ),
    );
    const request = async (route, body) =>
      nativeJson(await nativeRequest(target, route, body, tokens.accessToken));
    const profile = await request("/v1/gateway/adopt", {
      connection: {
        version: 1,
        revision: randomUUID(),
        name: "Fixture",
        baseUrl: gateway.baseUrl,
        apiKey: "fixture-inference",
        managementKey: "fixture-management",
        chatMode: "gateway",
        managementMode: "mock",
      },
    });
    await request("/v1/gateway/commit", {
      profileId: profile.pointer.profileId,
      revision: profile.revision,
    });
    await request("/v1/gateway/probe", {
      modelId: "fixture/model",
      revision: profile.revision,
      consent: true,
    });
    const command = (body) => ({
      protocol: PROTOCOL,
      commandId: randomUUID(),
      workspaceId: runtime.workspaceId,
      body,
    });
    const started = await request(
      "/v1/commands",
      command({
        type: "task.start",
        mode: "read",
        modelId: "fixture/model",
        profileRevision: profile.revision,
        prompt: "wait checkpoint",
        allowWorkspaceContext: true,
      }),
    );
    let view;
    for (let n = 0; n < 150; n++) {
      view = await request("/v1/recovery?taskId=" + started.taskId);
      if (view.checkpointRevision > 0) break;
      await new Promise((r) => setTimeout(r, 10));
    }
    assert.ok(view.checkpointRevision > 0);
    await request(
      "/v1/commands",
      command({ type: "task.cancel", taskId: started.taskId }),
    );
    const stopped = await request("/v1/tasks/" + started.taskId),
      before = gateway.requests.length;
    const replay = await nativeRequest(
      target,
      `/v1/tasks/${started.taskId}/events?afterSeq=0`,
      undefined,
      tokens.accessToken,
    );
    assert.match(await replay.text(), /task.checkpoint/);
    await assert.rejects(
      request(`/v1/tasks/${started.taskId}/events?afterSeq=999999`),
      (e) => e.code === "invalid_request",
    );
    assert.equal(gateway.requests.length, before);
    const input = command({
      type: "task.resume",
      taskId: started.taskId,
      checkpointRevision: view.checkpointRevision,
      expectedControlRevision: stopped.controlRevision,
      allowWorkspaceContext: true,
    });
    const [a, b] = await Promise.all([
      request("/v1/commands", input),
      request("/v1/commands", input),
    ]);
    assert.deepEqual(a, b);
    assert.notEqual(a.taskId, started.taskId);
    let child;
    for (let n = 0; n < 220; n++) {
      child = await request("/v1/tasks/" + a.taskId);
      if (!["queued", "running"].includes(child.status)) break;
      await new Promise((r) => setTimeout(r, 10));
    }
    assert.equal(child.status, "completed");
    assert.equal(child.resumedFrom, started.taskId);
    assert.equal(child.attempt, 2);
    const after = await request("/v1/recovery?taskId=" + a.taskId);
    assert.ok(after.requestsUsed <= 6);
    assert.equal(
      (await request("/v1/recovery?taskId=" + started.taskId)).reason,
      "checkpoint_consumed",
    );
    const count = gateway.requests.length;
    time += CONTROL_LEASE_MS + 1;
    const expired = await request("/v1/tasks/" + child.taskId);
    assert.equal(expired.canControl, false);
    await assert.rejects(
      request(
        "/v1/commands",
        command({
          type: "task.renew-control",
          taskId: child.taskId,
          expectedControlRevision: child.controlRevision,
        }),
      ),
      (e) => e.code === "conflict",
    );
    await request(
      "/v1/commands",
      command({
        type: "task.acquire-control",
        taskId: child.taskId,
        expectedControlRevision: expired.controlRevision,
      }),
    );
    assert.equal((await request("/v1/tasks/" + child.taskId)).canControl, true);
    assert.equal(gateway.requests.length, count);
  } finally {
    await runtime?.close();
    await gateway.close();
    fs.rmSync(temp, { recursive: true, force: true });
  }
});
