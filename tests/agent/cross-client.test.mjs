import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Store } from "../../packages/local-agent/dist/storage/sqlite.js";
import { AgentRuntime } from "../../packages/local-agent/dist/runtime.js";
import { PROTOCOL } from "../../packages/agent-protocol/dist/index.js";
const code = (expected) => (e) => e.code === expected;
test("two clients share one task, CAS takeover is explicit and old owner cannot cancel", async () => {
  const store = new Store(":memory:");
  const workspaceId = randomUUID(),
    web = randomUUID(),
    ide = randomUUID();
  const runtime = new AgentRuntime(store, {}, workspaceId);
  const command = (body) => ({
    protocol: PROTOCOL,
    commandId: randomUUID(),
    workspaceId,
    body,
  });
  try {
    const started = runtime.accept(
      web,
      command({ type: "task.start", mode: "inspect" }),
    );
    const taskId = started.taskId;
    assert.equal(runtime.task(taskId, ide).canControl, false);
    const acquire = command({
      type: "task.acquire-control",
      taskId,
      expectedControlRevision: 0,
    });
    const receipt = runtime.accept(ide, acquire);
    assert.deepEqual(runtime.accept(ide, acquire), receipt);
    assert.equal(runtime.task(taskId, ide).canControl, true);
    assert.equal(runtime.task(taskId, web).canControl, false);
    assert.equal(runtime.task(taskId).controlRevision, 1);
    assert.throws(
      () =>
        runtime.accept(
          web,
          command({
            type: "task.acquire-control",
            taskId,
            expectedControlRevision: 0,
          }),
        ),
      code("conflict"),
    );
    assert.throws(
      () => runtime.accept(web, command({ type: "task.cancel", taskId })),
      code("forbidden"),
    );
    runtime.abortOwner(web);
    assert.equal(runtime.task(taskId).status, "queued");
    runtime.accept(ide, command({ type: "task.cancel", taskId }));
    assert.equal(runtime.task(taskId).status, "cancelled");
    runtime.accept(
      web,
      command({
        type: "task.acquire-control",
        taskId,
        expectedControlRevision: 1,
      }),
    );
    assert.equal(runtime.task(taskId).status, "cancelled");
    assert.equal(runtime.task(taskId, web).canControl, true);
    assert.equal(runtime.task(taskId, ide).canControl, false);
    assert.equal(runtime.task(taskId).controlRevision, 2);
    const events = store.events(taskId, 0);
    assert.ok(events.some((event) => event.body.type === "task.control"));
    assert.deepEqual(
      events.map((event) => event.seq),
      events.map((_, i) => i + 1),
    );
    assert.ok(!JSON.stringify(runtime.task(taskId, ide)).includes(ide));
    assert.equal(store.db.prepare("PRAGMA user_version").get().user_version, 6);
  } finally {
    await runtime.stop();
    store.db.close();
  }
});
