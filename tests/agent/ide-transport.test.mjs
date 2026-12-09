import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { createLocalRuntime } from "../../packages/local-agent/dist/server.js";
import {
  discoverRuntime,
  nativeRequest,
  nativeJson,
  decodeTokens,
} from "../../packages/agent-client/dist/index.js";
import { PROTOCOL } from "../../packages/agent-protocol/dist/index.js";
test("native SDK binds only the registered root and lists shared safe tasks without Next", async () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "omnidesk-m3-"));
  const root = path.join(temp, "workspace"),
    other = path.join(temp, "other"),
    state = path.join(temp, "state");
  fs.mkdirSync(root);
  fs.mkdirSync(other);
  fs.writeFileSync(path.join(root, "file.ts"), "fixture");
  let runtime;
  try {
    runtime = await createLocalRuntime({
      workspace: root,
      stateDir: state,
      origin: "http://127.0.0.1:3015",
      confirmPairing: async () => true,
    });
    const target = discoverRuntime(state);
    assert.equal(target.appOrigin, "http://127.0.0.1:3015");
    const pair = async () =>
      decodeTokens(
        await nativeJson(
          await nativeRequest(target, "/v1/pairing/redeem", {
            code: runtime.issuePairing(),
            origin: target.appOrigin,
          }),
        ),
      );
    const web = await pair(),
      ide = await pair();
    await assert.rejects(
      nativeRequest(
        target,
        "/v1/workspace/bind",
        { root: other },
        ide.accessToken,
      ),
      (e) => e.code === "forbidden",
    );
    const bound = await nativeJson(
      await nativeRequest(
        target,
        "/v1/workspace/bind",
        { root },
        ide.accessToken,
      ),
    );
    assert.equal(bound.workspace.id, runtime.workspaceId);
    assert.equal(bound.workspace.name, "workspace");
    const receipt = await nativeJson(
      await nativeRequest(
        target,
        "/v1/commands",
        {
          protocol: PROTOCOL,
          commandId: randomUUID(),
          workspaceId: runtime.workspaceId,
          body: { type: "task.start", mode: "inspect" },
        },
        web.accessToken,
      ),
    );
    const tasks = await nativeJson(
      await nativeRequest(
        target,
        "/v1/tasks?workspaceId=" + runtime.workspaceId,
        undefined,
        ide.accessToken,
      ),
    );
    assert.equal(tasks.tasks[0].taskId, receipt.taskId);
    const view = await nativeJson(
      await nativeRequest(
        target,
        "/v1/tasks/" + receipt.taskId,
        undefined,
        ide.accessToken,
      ),
    );
    assert.equal(view.canControl, false);
    const projection = JSON.stringify({ bound, tasks, view });
    for (const privateValue of [
      root,
      state,
      web.clientId,
      ide.clientId,
      web.accessToken,
      ide.refreshToken,
      target.transportKey,
    ])
      assert.ok(!projection.includes(privateValue));
    await assert.rejects(
      nativeRequest(
        target,
        "/v1/tasks?workspaceId=" + randomUUID(),
        undefined,
        ide.accessToken,
      ),
      (e) => e.code === "forbidden",
    );
  } finally {
    await runtime?.close();
    fs.rmSync(temp, { recursive: true, force: true });
  }
});
