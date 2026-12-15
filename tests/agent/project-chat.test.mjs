import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { loadApp } from "../../scripts/load-app-typescript.mjs";
import { Store } from "../../packages/local-agent/dist/storage/sqlite.js";
import { InspectionRuntime } from "../../packages/local-agent/dist/runtime.js";
import { PROTOCOL, decodeCommand } from "../../packages/agent-protocol/dist/index.js";
const { openProject } = loadApp("./lib/server/agent/projects.ts");
const { handleAgent } = loadApp("./lib/server/agent/handler.ts");
const { sessionFor, resetAgentSessionsForTests } = loadApp("./lib/server/agent/session.ts");
const { nativeJson, sessionRequest } = loadApp("./lib/server/agent/runtime-client.ts");
const origin = "http://127.0.0.1:3015";

async function temporaryProjects(fn) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "omnidesk-project-chat-"));
  const previous = process.env.OMNIDESK_PROJECTS_HOME;
  process.env.OMNIDESK_PROJECTS_HOME = path.join(directory, "private");
  try { await fn(directory); }
  finally {
    for (const project of globalThis.__omniProjects?.values() ?? []) await (await project).runtime.close();
    globalThis.__omniProjects?.clear();
    if (previous === undefined) delete process.env.OMNIDESK_PROJECTS_HOME;
    else process.env.OMNIDESK_PROJECTS_HOME = previous;
    fs.rmSync(directory, { recursive: true, force: true });
    resetAgentSessionsForTests();
  }
}
function session() {
  return sessionFor(new Request(origin + "/api/agent/v1/session"), true).session;
}
function folder(directory, name) {
  const root = path.join(directory, name);
  fs.mkdirSync(root);
  fs.writeFileSync(path.join(root, "app.ts"), "export const value = 1;");
  fs.writeFileSync(path.join(root, ".env.local"), "PRIVATE_FIXTURE");
  return root;
}

test("opening projects requires local origin, a browser session and its CSRF secret", async () => {
  process.env.OMNIDESK_APP_ORIGIN = origin;
  for (const headers of [{ Origin: "https://other.invalid" }, { Origin: origin }]) {
    const response = await handleAgent(new Request(origin + "/api/agent/v1/projects/open", {
      method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify({ path: "/tmp" }),
    }), ["projects", "open"]);
    assert.ok([401, 403].includes(response.status));
  }
});

test("UI project registration isolates roots, deduplicates concurrent opens and restores history", async () => {
  await temporaryProjects(async (directory) => {
    const rootA = folder(directory, "project-a"), rootB = folder(directory, "project-b");
    const first = session(), second = session();
    await Promise.all([openProject(first, rootA), openProject(second, rootA)]);
    assert.equal(first.runtimeId, second.runtimeId);
    assert.notEqual(first.tokens.clientId, second.tokens.clientId);
    const workspaceA = (await nativeJson(await sessionRequest(first, "/v1/workspaces"))).workspaces[0];
    const tree = await nativeJson(await sessionRequest(first, "/v1/tree?" + new URLSearchParams({ workspaceId: workspaceA.id })));
    assert.deepEqual(tree.entries.map((entry) => entry.name), ["app.ts"]);
    const receipt = await nativeJson(await sessionRequest(first, "/v1/commands", {
      protocol: PROTOCOL, commandId: randomUUID(), workspaceId: workspaceA.id, body: { type: "task.start", mode: "inspect" },
    }));
    // Await the saved task's event stream; this never starts another task.
    const stream = await sessionRequest(first, `/v1/tasks/${receipt.taskId}/events?afterSeq=0`);
    await stream.text();
    await openProject(first, rootB);
    const workspaceB = (await nativeJson(await sessionRequest(first, "/v1/workspaces"))).workspaces[0];
    assert.notEqual(workspaceA.id, workspaceB.id);
    await assert.rejects(sessionRequest(first, "/v1/tasks/" + receipt.taskId), /forbidden/);
    const before = first.runtimeId;
    await assert.rejects(openProject(first, path.join(directory, "missing")), /invalid_request/);
    assert.equal(first.runtimeId, before);
    await openProject(first, rootA);
    const restored = await nativeJson(await sessionRequest(first, "/v1/tasks/" + receipt.taskId));
    assert.equal(restored.workspaceId, workspaceA.id);
    assert.equal(restored.status, "completed");
    assert.equal(first.project.rootPath, fs.realpathSync(rootA));
  });
});

test("follow-up links survive streamed answer persistence and malformed links are rejected", () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "omnidesk-project-turn-"));
  const store = new Store(path.join(directory, "state.sqlite"));
  try {
    const workspace = randomUUID(), actor = randomUUID();
    const details = { modelId: "fixture/model", profileRevision: randomUUID(), prompt: "First request" };
    const first = store.create(workspace, actor, details);
    const next = store.create(workspace, actor, { ...details, prompt: "Continue", previousTaskId: first });
    store.answer(next, "partial "); store.answer(next, "answer");
    assert.equal(store.snapshot(next).previousTaskId, first);
    assert.equal(store.snapshot(next).answer, "partial answer");
    assert.throws(() => decodeCommand({ protocol: PROTOCOL, commandId: randomUUID(), workspaceId: workspace,
      body: { type: "task.start", mode: "read", ...details, previousTaskId: "../another", allowWorkspaceContext: true },
    }), /invalid_request/);
  } finally { store.db.close(); fs.rmSync(directory, { recursive: true, force: true }); }
});

test("follow-ups cannot inherit another workspace or a still-running turn", async () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "omnidesk-project-scope-"));
  const store = new Store(path.join(directory, "state.sqlite"));
  const workspace = randomUUID(), actor = randomUUID();
  const runtime = new InspectionRuntime(store, {}, workspace, { validate: (input) => input });
  try {
    const details = { modelId: "fixture/model", profileRevision: randomUUID(), prompt: "Previous" };
    const other = store.create(randomUUID(), actor, details);
    store.status(other, "completed");
    const command = (previousTaskId) => ({ protocol: PROTOCOL, commandId: randomUUID(), workspaceId: workspace,
      body: { type: "task.start", mode: "read", ...details, previousTaskId, allowWorkspaceContext: true },
    });
    await assert.rejects(runtime.command(actor, command(other), () => {}), /forbidden/);
    const current = store.create(workspace, actor, details);
    await assert.rejects(runtime.command(actor, command(current), () => {}), /busy/);
    assert.equal(store.db.prepare("SELECT COUNT(*) AS n FROM tasks").get().n, 2);
  } finally { await runtime.stop(); store.db.close(); fs.rmSync(directory, { recursive: true, force: true }); }
});
