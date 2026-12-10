import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { randomUUID } from "node:crypto";
import { Store } from "../../packages/local-agent/dist/storage/sqlite.js";
import { AgentRuntime } from "../../packages/local-agent/dist/runtime.js";
import {
  WorkspaceFiles,
  registerRoot,
} from "../../packages/local-agent/dist/workspace/files.js";
import { RecoveryService } from "../../packages/local-agent/dist/recovery/service.js";
import {
  PROTOCOL,
  CONTROL_LEASE_MS,
  AgentError,
} from "../../packages/agent-protocol/dist/index.js";
import { runTask } from "../../packages/agent-engine/dist/index.js";
const code = (wanted) => (e) => e.code === wanted;
function fixture() {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "omnidesk-m6-")),
    root = path.join(temp, "project"),
    state = path.join(temp, "state");
  fs.mkdirSync(root);
  fs.mkdirSync(state, { mode: 0o700 });
  fs.writeFileSync(path.join(root, "a.ts"), "source\n");
  const filename = path.join(state, "runtime.sqlite"),
    store = new Store(filename),
    files = new WorkspaceFiles(registerRoot(root, state)),
    workspace = randomUUID(),
    actor = randomUUID(),
    profile = randomUUID();
  const service = new RecoveryService(store, files, workspace, (s) =>
    s.replaceAll("fixture-secret", "[redacted]"),
  );
  const id = store.create(workspace, actor, {
    modelId: "fixture/model",
    profileRevision: profile,
    prompt: "Explain",
    allowWorkspaceContext: true,
  });
  service.initialize(id);
  store.status(id, "running");
  const checkpoint = async () => {
    const file = await files.read("a.ts");
    service.checkpoint(id, [
      {
        name: "workspace_read",
        result: {
          source: {
            path: "a.ts",
            sha256: file.sha256,
            startLine: 1,
            endLine: 1,
          },
          content: "source",
        },
      },
    ]);
  };
  return {
    temp,
    root,
    state,
    filename,
    store,
    files,
    workspace,
    actor,
    profile,
    service,
    id,
    checkpoint,
    close() {
      store.db.close();
      fs.rmSync(temp, { recursive: true, force: true });
    },
  };
}
test("only complete read-tool rounds publish checkpoints; partial streams/tools cannot", async () => {
  let saved = 0,
    charges = [];
  const c = new AbortController(),
    ports = {
      model: {
        async *streamTurn() {
          yield {
            type: "turn.complete",
            finish: "tool_calls",
            message: {
              role: "assistant",
              content: null,
              tool_calls: [
                {
                  id: "r",
                  type: "function",
                  function: {
                    name: "workspace_read",
                    arguments: '{"path":"a.ts"}',
                  },
                },
              ],
            },
          };
        },
      },
      tools: {
        async invoke() {
          c.abort();
          return { content: "partial" };
        },
      },
      beforeRound() {},
      emit() {},
      redact: (s) => s,
      checkpoint() {
        saved++;
      },
      charge(k) {
        charges.push(k);
      },
    };
  await assert.rejects(
    runTask(
      {
        model: "fixture",
        prompt: "Explain",
        contextCharacters: 24000,
        maxOutputTokens: 128,
      },
      ports,
      c.signal,
    ),
  );
  assert.equal(saved, 0);
  assert.deepEqual(charges, ["request", "tool"]);
});
test("checkpoint reduction is bounded/redacted and source drift/profile changes must fail closed", async () => {
  const f = fixture();
  try {
    const file = await f.files.read("a.ts");
    f.service.checkpoint(f.id, [
      { name: "workspace_search", result: { matches: ["omitted"] } },
      ...Array.from({ length: 6 }, () => ({
        name: "workspace_read",
        result: {
          source: {
            path: "a.ts",
            sha256: file.sha256,
            startLine: 1,
            endLine: 1,
          },
          content: "fixture-secret" + "x".repeat(7000),
          truncated: true,
        },
      })),
    ]);
    f.store.status(f.id, "interrupted");
    const v = f.service.view(f.id);
    assert.equal(v.supported, true);
    assert.equal(v.truncated, true);
    assert.ok(v.omittedObservations > 0);
    const row = f.store.db
      .prepare("SELECT checkpoint FROM task_recovery WHERE task=?")
      .get(f.id);
    assert.ok(!row.checkpoint.includes("fixture-secret"));
    assert.ok(row.checkpoint.length < 11000);
    await f.service.prepare(
      f.id,
      v.checkpointRevision,
      new AbortController().signal,
    );
    fs.writeFileSync(path.join(f.root, "a.ts"), "changed");
    await assert.rejects(
      f.service.prepare(
        f.id,
        v.checkpointRevision,
        new AbortController().signal,
      ),
      code("conflict"),
    );
  } finally {
    f.close();
  }
});
test("fresh child attempt consumes checkpoint once, shares lifetime budgets and preserves history", async () => {
  const f = fixture();
  try {
    await f.checkpoint();
    f.service.charge(f.id, "request");
    f.service.charge(f.id, "tool");
    f.store.status(f.id, "cancelled");
    const rev = f.service.view(f.id).checkpointRevision;
    const child = f.store.transaction(() => {
      const child = f.store.create(f.workspace, f.actor, {
        modelId: "fixture/model",
        profileRevision: f.profile,
        prompt: "Explain",
      });
      f.service.consume(f.id, child, rev);
      return child;
    });
    assert.equal(f.service.view(f.id).reason, "checkpoint_consumed");
    assert.equal(f.service.view(f.id).nextTaskId, child);
    assert.equal(f.service.view(child).attempt, 2);
    assert.match(f.service.context(child), /prior-read-observations/);
    f.service.charge(child, "request", 5);
    assert.equal(f.service.view(f.id).requestsUsed, 6);
    assert.throws(
      () => f.service.charge(child, "request"),
      code("limit_exceeded"),
    );
    assert.equal(f.store.snapshot(f.id).status, "cancelled");
    assert.ok(
      f.store.events(f.id, 0).some((e) => e.body.type === "task.resumed"),
    );
    assert.throws(
      () => f.service.consume(f.id, randomUUID(), rev),
      code("conflict"),
    );
  } finally {
    f.close();
  }
});
test("restart expires old authority, interrupts running task and preserves complete checkpoint without replay", async () => {
  const f = fixture();
  let reopened;
  try {
    await f.checkpoint();
    const seq = f.store.snapshot(f.id).latestSeq;
    f.store.db.close();
    reopened = new Store(f.filename);
    const service = new RecoveryService(
      reopened,
      f.files,
      f.workspace,
      (s) => s,
    );
    assert.equal(reopened.snapshot(f.id).status, "interrupted");
    assert.equal(reopened.snapshot(f.id).leaseExpiresAt, 0);
    assert.equal(service.view(f.id).supported, true);
    assert.equal(reopened.snapshot(f.id).latestSeq, seq + 1);
  } finally {
    reopened?.db.close();
    fs.rmSync(f.temp, { recursive: true, force: true });
  }
});
test("explicit resume is deduplicated, checks profile, and never launches until source/controller is valid", async () => {
  const f = fixture();
  let engine;
  try {
    await f.checkpoint();
    f.store.status(f.id, "interrupted");
    let currentProfile = f.profile,
      calls = 0;
    const gateway = {
      redactOutput: (s) => s,
      validate(start) {
        if (start.profileRevision !== currentProfile)
          throw new AgentError("conflict");
        return start;
      },
      outputPolicy() {
        return { redact: (s) => s, hold: 128 };
      },
      async run() {
        calls++;
      },
    };
    engine = new AgentRuntime(f.store, f.files, f.workspace, gateway);
    const command = {
      protocol: PROTOCOL,
      commandId: randomUUID(),
      workspaceId: f.workspace,
      body: {
        type: "task.resume",
        taskId: f.id,
        checkpointRevision: 1,
        expectedControlRevision: 0,
        allowWorkspaceContext: true,
      },
    };
    currentProfile = randomUUID();
    await assert.rejects(engine.command(f.actor, command), code("conflict"));
    assert.equal(calls, 0);
    assert.equal(f.service.view(f.id).supported, true);
    currentProfile = f.profile;
    const a = await engine.command(f.actor, command),
      b = await engine.command(f.actor, command);
    assert.deepEqual(a, b);
    assert.notEqual(a.taskId, f.id);
    await new Promise((r) => setTimeout(r, 30));
    assert.equal(calls, 1);
    assert.equal(f.store.snapshot(a.taskId).attempt, 2);
    await assert.rejects(
      engine.command(f.actor, { ...command, commandId: randomUUID() }),
      code("conflict"),
    );
  } finally {
    await engine?.stop();
    f.close();
  }
});
test("lease expiry interrupts work, rejects renewal and requires explicit CAS takeover", async () => {
  const f = fixture();
  let engine;
  try {
    let now = Date.now();
    engine = new AgentRuntime(
      f.store,
      f.files,
      f.workspace,
      undefined,
      undefined,
      undefined,
      () => now,
    );
    const task = f.store.create(f.workspace, f.actor);
    const command = (body) => ({
      protocol: PROTOCOL,
      commandId: randomUUID(),
      workspaceId: f.workspace,
      body,
    });
    engine.accept(
      f.actor,
      command({
        type: "task.renew-control",
        taskId: task,
        expectedControlRevision: 0,
      }),
    );
    now += CONTROL_LEASE_MS + 1;
    engine.expireLeases();
    assert.equal(f.store.snapshot(task).status, "interrupted");
    assert.equal(engine.task(task, f.actor).canControl, false);
    assert.throws(
      () =>
        engine.accept(
          f.actor,
          command({
            type: "task.renew-control",
            taskId: task,
            expectedControlRevision: 0,
          }),
        ),
      code("conflict"),
    );
    const other = randomUUID();
    engine.accept(
      other,
      command({
        type: "task.acquire-control",
        taskId: task,
        expectedControlRevision: 1,
      }),
    );
    assert.equal(engine.task(task, other).canControl, true);
    assert.throws(
      () =>
        engine.accept(
          f.actor,
          command({
            type: "task.renew-control",
            taskId: task,
            expectedControlRevision: 2,
          }),
        ),
      code("forbidden"),
    );
  } finally {
    await engine?.stop();
    f.close();
  }
});
test("effectful tasks and unknown journals expose unsupported/reconciliation rather than replay", async () => {
  const f = fixture();
  try {
    const details = {
      modelId: "fixture/model",
      profileRevision: f.profile,
      prompt: "Effect",
      allowChangeProposals: true,
    };
    const task = f.store.create(f.workspace, f.actor, details);
    f.service.initialize(task);
    f.store.status(task, "interrupted");
    assert.equal(f.service.view(task).reason, "effectful_task");
    const id = randomUUID();
    f.store.db
      .prepare("INSERT INTO executions VALUES (?,?,?,?,?,?,?)")
      .run(
        id,
        task,
        "fixture",
        JSON.stringify({}),
        "{}",
        "interrupted",
        "omnidesk-" + id,
      );
    assert.equal(f.service.view(task).reason, "needs_reconciliation");
    assert.throws(() => f.service.reconcile(task), code("busy"));
    f.store.db
      .prepare("UPDATE executions SET container=NULL WHERE id=?")
      .run(id);
    f.service.reconcile(task);
    assert.equal(f.service.view(task).reason, "effectful_task");
  } finally {
    f.close();
  }
});
test("attempt, tool and output budgets remain exhausted across cancelled attempts", async () => {
  const f = fixture();
  try {
    await f.checkpoint();
    f.store.status(f.id, "cancelled");
    f.service.charge(f.id, "tool", 12);
    assert.throws(() => f.service.charge(f.id, "tool"), code("limit_exceeded"));
    assert.equal(f.service.view(f.id).reason, "budget_exhausted");
    f.service.charge(f.id, "output", 64000);
    assert.throws(
      () => f.service.charge(f.id, "output"),
      code("limit_exceeded"),
    );
    f.store.db
      .prepare(
        "UPDATE task_budgets SET attempts=3,tools=0,output=0 WHERE root=?",
      )
      .run(f.id);
    assert.equal(f.service.view(f.id).remainingAttempts, 0);
    assert.equal(f.service.view(f.id).supported, false);
  } finally {
    f.close();
  }
});
test("empty read checkpoint still validates anchored root before a continuation", async () => {
  const f = fixture();
  try {
    f.service.checkpoint(f.id, [
      { name: "workspace_list", result: { entries: [] } },
    ]);
    f.store.status(f.id, "cancelled");
    const revision = f.service.view(f.id).checkpointRevision;
    fs.renameSync(f.root, path.join(f.temp, "old-root"));
    fs.mkdirSync(f.root);
    await assert.rejects(
      f.service.prepare(f.id, revision, new AbortController().signal),
    );
    assert.equal(f.service.view(f.id).reason, "ready");
  } finally {
    f.close();
  }
});
