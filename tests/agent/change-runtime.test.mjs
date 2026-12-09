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
  decodeProposal,
  decodeSnapshot,
} from "../../packages/agent-protocol/dist/index.js";
import { createModelGateway } from "../fixtures/model-gateway.mjs";
test("synthetic model proposal is reviewed by the other controller and applied once without extra inference", async () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "omnidesk-m4-runtime-")),
    root = path.join(temp, "project");
  fs.mkdirSync(root);
  fs.mkdirSync(path.join(root, "app"));
  const gateway = await createModelGateway();
  let runtime,
    approved = [];
  try {
    runtime = await createLocalRuntime({
      workspace: root,
      stateDir: path.join(temp, "state"),
      origin: "http://127.0.0.1:3015",
      confirmPairing: async () => true,
      confirmProfile: async () => true,
      allowFileChanges: true,
      confirmApply: async (p) => {
        approved.push(p);
        return true;
      },
    });
    const target = {
      url: runtime.url,
      runtimeId: runtime.runtimeId,
      transportKey: runtime.transportKey,
    };
    const pair = async () =>
      decodeTokens(
        await nativeJson(
          await nativeRequest(target, "/v1/pairing/redeem", {
            code: runtime.issuePairing(),
            origin: "http://127.0.0.1:3015",
          }),
        ),
      );
    const web = await pair(),
      ide = await pair();
    const request = async (route, body, token = web.accessToken) =>
      nativeJson(await nativeRequest(target, route, body, token));
    const adopted = await request("/v1/gateway/adopt", {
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
      profileId: adopted.pointer.profileId,
      revision: adopted.revision,
    });
    await request("/v1/gateway/probe", {
      modelId: "fixture/model",
      revision: adopted.revision,
      consent: true,
    });
    const command = async (body, token = web.accessToken) =>
      request(
        "/v1/commands",
        {
          protocol: PROTOCOL,
          commandId: randomUUID(),
          workspaceId: runtime.workspaceId,
          body,
        },
        token,
      );
    const receipt = await command({
      type: "task.start",
      mode: "read",
      modelId: "fixture/model",
      profileRevision: adopted.revision,
      prompt: "propose-fixture",
      allowWorkspaceContext: true,
      allowChangeProposals: true,
    });
    let task;
    for (let n = 0; n < 200; n++) {
      task = decodeSnapshot(await request("/v1/tasks/" + receipt.taskId));
      if (!["queued", "running"].includes(task.status)) break;
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    assert.equal(task.status, "completed");
    assert.equal(task.allowChangeProposals, true);
    const view = await request("/v1/changes?taskId=" + receipt.taskId);
    assert.equal(view.applyEnabled, true);
    assert.equal(view.proposals.length, 1);
    const p = decodeProposal(view.proposals[0]),
      file = path.join(root, "app/new.ts");
    assert.equal(fs.existsSync(file), false);
    const decision = {
      proposalId: p.id,
      digest: p.digest,
      expectedControlRevision: 0,
      decision: "approve",
      confirmDelete: false,
    };
    await assert.rejects(
      request("/v1/changes/decide", decision, ide.accessToken),
      (e) => e.code === "forbidden",
    );
    await command(
      {
        type: "task.acquire-control",
        taskId: task.taskId,
        expectedControlRevision: 0,
      },
      ide.accessToken,
    );
    await request("/v1/editor-state", { dirty: [] }, ide.accessToken);
    const requestsBefore = gateway.requests.length;
    const result = await request(
      "/v1/changes/decide",
      { ...decision, expectedControlRevision: 1 },
      ide.accessToken,
    );
    assert.equal(result.status, "applied");
    assert.equal(
      fs.readFileSync(file, "utf8"),
      "export const fixture = true;\n",
    );
    assert.equal(approved.length, 1);
    assert.equal(gateway.requests.length, requestsBefore);
    await assert.rejects(
      request(
        "/v1/changes/decide",
        { ...decision, expectedControlRevision: 1 },
        ide.accessToken,
      ),
      (e) => e.code === "conflict",
    );
    const events = await nativeRequest(
      target,
      `/v1/tasks/${task.taskId}/events?afterSeq=${task.latestSeq}`,
      undefined,
      ide.accessToken,
    );
    assert.match(await events.text(), /change.resolved/);
  } finally {
    await runtime?.close();
    await gateway.close();
    fs.rmSync(temp, { recursive: true, force: true });
  }
});
