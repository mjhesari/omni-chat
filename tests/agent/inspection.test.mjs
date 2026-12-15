import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { inspectWorkspace } from "../../packages/local-agent/dist/workspace/inspection.js";
import { WorkspaceFiles, registerRoot } from "../../packages/local-agent/dist/workspace/files.js";
import { AgentRuntime } from "../../packages/local-agent/dist/runtime.js";
import { Store } from "../../packages/local-agent/dist/storage/sqlite.js";
import { AgentError, decodeInspectionSummary, decodeSnapshot, decodeEvent, PROTOCOL } from "../../packages/agent-protocol/dist/index.js";
const signal = () => new AbortController().signal;
const file = (name) => ({ path: name, name: path.basename(name), kind: "file" });
const directory = (name) => ({ path: name, name: path.basename(name), kind: "directory" });

test("a real project with more than 500 entries completes rather than failing at the old walker cap", async () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "omnidesk-inspection-"));
  const root = path.join(temp, "project"), state = path.join(temp, "state");
  fs.mkdirSync(root); fs.mkdirSync(state);
  try {
    for (let folder = 0; folder < 3; folder++) {
      fs.mkdirSync(path.join(root, "folder-" + folder));
      for (let i = 0; i < 200; i++) fs.writeFileSync(path.join(root, "folder-" + folder, i + ".ts"), "fixture");
    }
    fs.writeFileSync(path.join(root, ".env.local"), "PRIVATE_FIXTURE");
    const files = new WorkspaceFiles(registerRoot(root, state));
    const progress = [];
    const summary = await inspectWorkspace(files, signal(), (count) => progress.push(count));
    assert.equal(summary.entryCount, 603);
    assert.equal(summary.files, 600);
    assert.equal(summary.directories, 3);
    assert.equal(summary.truncated, false);
    assert.equal(summary.skippedDirectories, 0);
    assert.ok(progress.some((count) => count > 500));
    assert.deepEqual(decodeInspectionSummary(summary), summary);
  } finally { fs.rmSync(temp, { recursive: true, force: true }); }
});

test("entry, directory, depth and time bounds return explicit partial results", async () => {
  const files = { tree: async () => [file("a.ts"), file("b.ts")] };
  const entries = await inspectWorkspace(files, signal(), undefined, { maxEntries: 1 });
  assert.equal(entries.entryCount, 1);
  assert.equal(entries.truncated, true);
  assert.deepEqual(entries.limits, ["entries"]);
  assert.equal(entries.skipped[0].path, ".");
  const tree = { tree: async (relative) => relative ? [file("src/index.ts")] : [directory("src")] };
  const dirs = await inspectWorkspace(tree, signal(), undefined, { maxDirectories: 1 });
  assert.deepEqual(dirs.limits, ["directories"]);
  assert.equal(dirs.skippedDirectories, 1);
  const depth = await inspectWorkspace(tree, signal(), undefined, { maxDepth: 1 });
  assert.deepEqual(depth.limits, ["depth"]);
  assert.equal(depth.files, 0);
  let clock = 0;
  const timed = await inspectWorkspace(files, signal(), undefined, { maxDurationMs: 3, now: () => clock++ });
  assert.deepEqual(timed.limits, ["time"]);
  assert.equal(timed.truncated, true);
  for (const summary of [entries, dirs, depth, timed]) assert.deepEqual(decodeInspectionSummary(summary), summary);
});

test("a wide directory uses the inspection budget while ordinary listings stay bounded", async () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "omnidesk-inspection-wide-"));
  const root = path.join(temp, "project"), state = path.join(temp, "state");
  fs.mkdirSync(root); fs.mkdirSync(state);
  try {
    for (let i = 0; i < 600; i++) fs.writeFileSync(path.join(root, i + ".ts"), "fixture");
    const files = new WorkspaceFiles(registerRoot(root, state));
    await assert.rejects(files.tree("", signal()), /limit_exceeded/);
    const summary = await inspectWorkspace(files, signal());
    assert.equal(summary.files, 600);
    assert.equal(summary.truncated, false);
    for (let i = 600; i < 2001; i++) fs.writeFileSync(path.join(root, i + ".ts"), "fixture");
    const partial = await inspectWorkspace(files, signal());
    assert.equal(partial.entryCount, 0);
    assert.equal(partial.truncated, true);
    assert.deepEqual(partial.limits, ["entries"]);
    assert.deepEqual(partial.skipped, [{ path: ".", code: "limit_exceeded" }]);
    assert.deepEqual(decodeInspectionSummary(partial), partial);
  } finally { fs.rmSync(temp, { recursive: true, force: true }); }
});

test("an inaccessible child does not discard accessible siblings; root failures and cancellation still stop", async () => {
  const files = { tree: async (relative) => {
    if (!relative) return [directory("blocked"), directory("src")];
    if (relative === "blocked") throw new AgentError("forbidden");
    return [file("src/index.ts")];
  } };
  const summary = await inspectWorkspace(files, signal());
  assert.equal(summary.files, 1);
  assert.equal(summary.entryCount, 3);
  assert.equal(summary.truncated, true);
  assert.deepEqual(summary.skipped, [{ path: "blocked", code: "forbidden" }]);
  await assert.rejects(inspectWorkspace({ tree: async () => { throw new AgentError("forbidden"); } }, signal()), /forbidden/);
  const controller = new AbortController();
  await assert.rejects(inspectWorkspace({ tree: async () => { controller.abort(); return []; } }, controller.signal), /abort/i);
});

test("inspection summary survives persistence and replay while malformed summaries are rejected", async () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "omnidesk-inspection-store-"));
  let store = new Store(path.join(temp, "runtime.sqlite"));
  try {
    const taskId = store.create(randomUUID(), randomUUID());
    const summary = await inspectWorkspace({ tree: async () => [file("a.ts"), file("b.ts")] }, signal(), undefined, { maxEntries: 1 });
    store.completeInspection(taskId, summary);
    assert.equal(decodeSnapshot(store.snapshot(taskId)).status, "completed");
    assert.deepEqual(decodeSnapshot(store.snapshot(taskId)).inspection, summary);
    const event = store.events(taskId, 0).find((event) => event.body.type === "task.completed");
    assert.deepEqual(decodeEvent(event).body.inspection, summary);
    store.db.close(); store = new Store(path.join(temp, "runtime.sqlite"));
    assert.deepEqual(store.snapshot(taskId).inspection, summary);
    assert.throws(() => decodeInspectionSummary({ ...summary, files: -1 }), /invalid_request/);
    assert.throws(() => decodeInspectionSummary({ ...summary, entryCount: 5 }), /invalid_request/);
    assert.throws(() => decodeInspectionSummary({ ...summary, truncated: false }), /invalid_request/);
  } finally { store.db.close(); fs.rmSync(temp, { recursive: true, force: true }); }
});

test("inspection root errors are persisted as task.error instead of an unexplained failed status", async () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "omnidesk-inspection-errors-"));
  const store = new Store(path.join(temp, "runtime.sqlite"));
  const workspaceId = randomUUID(), actor = randomUUID();
  const runtime = new AgentRuntime(store, { tree: async () => { throw new AgentError("forbidden"); } }, workspaceId);
  try {
    const receipt = await runtime.command(actor, { protocol: PROTOCOL, commandId: randomUUID(), workspaceId, body: { type: "task.start", mode: "inspect" } });
    for (let i = 0; i < 100 && store.snapshot(receipt.taskId).status !== "failed"; i++) await new Promise((resolve) => setTimeout(resolve, 5));
    assert.equal(store.snapshot(receipt.taskId).status, "failed");
    assert.ok(store.events(receipt.taskId, 0).some((event) => event.body.type === "task.error" && event.body.code === "forbidden"));
  } finally { await runtime.stop(); store.db.close(); fs.rmSync(temp, { recursive: true, force: true }); }
});
