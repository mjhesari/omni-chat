import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { Store } from "../../packages/local-agent/dist/storage/sqlite.js";
import {
  WorkspaceFiles,
  registerRoot,
} from "../../packages/local-agent/dist/workspace/files.js";
import { ChangeService } from "../../packages/local-agent/dist/changes/service.js";
import { ExecutionService } from "../../packages/local-agent/dist/execution/service.js";
import { snapshot } from "../../packages/local-agent/dist/execution/snapshot.js";
import { containerArguments } from "../../packages/local-agent/dist/execution/container.js";
import {
  decodeExecutionDecision,
  COMMANDS,
} from "../../packages/agent-protocol/dist/index.js";
const image = "sha256:" + "a".repeat(64);
const code = (expected) => (e) => e.code === expected;
function fixture({ executor, confirm = async () => true } = {}) {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "omnidesk-m5-")),
    root = path.join(temp, "project"),
    state = path.join(temp, "state");
  fs.mkdirSync(root);
  fs.mkdirSync(state, { mode: 0o700 });
  fs.mkdirSync(path.join(root, "app"));
  fs.writeFileSync(path.join(root, "app/a.ts"), "before");
  const store = new Store(path.join(state, "runtime.sqlite")),
    files = new WorkspaceFiles(registerRoot(root, state)),
    workspace = randomUUID(),
    actor = randomUUID(),
    profile = randomUUID();
  let authorized = true;
  const check = (revision) => assert.equal(revision, profile),
    redact = (s) => s.replaceAll("fixture-secret", "[redacted]");
  const changes = new ChangeService(store, files, workspace, check, redact);
  const service = new ExecutionService(
    store,
    files,
    workspace,
    changes,
    check,
    redact,
    executor,
    confirm,
  );
  const taskId = store.create(workspace, actor, {
    modelId: "fixture/model",
    profileRevision: profile,
    prompt: "Propose tests",
    allowCommandProposals: true,
  });
  store.status(taskId, "running");
  const decision = (p, extra = {}) => ({
    executionId: p.id,
    digest: p.digest,
    expectedControlRevision: 0,
    decision: "approve",
    ...extra,
  });
  const auth = () => {
    if (!authorized) throw Object.assign(new Error(), { code: "unauthorized" });
  };
  return {
    temp,
    root,
    state,
    store,
    files,
    changes,
    service,
    taskId,
    actor,
    decision,
    auth,
    revoke() {
      authorized = false;
    },
    async proposal() {
      await service.propose(taskId, "node-test", new AbortController().signal);
      store.status(taskId, "completed");
      return service.list(taskId)[0];
    },
    async close() {
      await service.stop();
      store.db.close();
      fs.rmSync(temp, { recursive: true, force: true });
    },
  };
}
async function terminal(f, id) {
  for (let n = 0; n < 100; n++) {
    const p = f.service.list(f.taskId).find((p) => p.id === id);
    if (p.status !== "running") return p;
    await new Promise((r) => setTimeout(r, 10));
  }
  throw new Error("fixture timeout");
}
test("container flags never contain mounts, network, root privilege, mutable image or shell command", () => {
  const args = containerArguments("omnidesk-" + randomUUID(), image);
  for (const value of [
    "--pull=never",
    "--network=none",
    "--user=1000:1000",
    "--read-only",
    "--cap-drop=ALL",
    "--security-opt=no-new-privileges:true",
    "--pids-limit=64",
    "--memory=256m",
    "--memory-swap=256m",
    "--cpus=1",
  ])
    assert.ok(args.includes(value));
  assert.ok(
    !args.some((a) =>
      /^(?:--mount|--volume|--privileged|--device|--publish)/.test(a),
    ),
  );
  assert.throws(() => containerArguments("other", image));
  assert.throws(() =>
    containerArguments("omnidesk-" + randomUUID(), "node:latest"),
  );
  assert.deepEqual(COMMANDS["npm-build"], [
    "/usr/local/bin/npm",
    "run",
    "build",
  ]);
});
test("filtered source omits sensitive/secret/binary/ignored content and records a stable digest", async () => {
  const f = fixture();
  try {
    fs.writeFileSync(path.join(f.root, ".env.local"), "fixture-secret");
    fs.writeFileSync(path.join(f.root, ".gitignore"), "ignored.ts\n");
    fs.writeFileSync(path.join(f.root, "app/secret.ts"), "fixture-secret");
    fs.writeFileSync(path.join(f.root, "app/binary.ts"), Buffer.from([0]));
    fs.writeFileSync(path.join(f.root, "ignored.ts"), "not copied");
    const copy = await snapshot(
      f.files,
      (s) => s.replaceAll("fixture-secret", "[redacted]"),
      new AbortController().signal,
    );
    assert.deepEqual(
      copy.files.map((f) => f.path),
      ["app/a.ts"],
    );
    assert.ok(copy.omittedCount >= 2);
    assert.ok(!JSON.stringify(copy).includes("fixture-secret"));
    assert.equal(
      (
        await snapshot(
          f.files,
          (s) => s.replaceAll("fixture-secret", "[redacted]"),
          new AbortController().signal,
        )
      ).digest,
      copy.digest,
    );
  } finally {
    await f.close();
  }
});
test("missing sandbox fails closed and unknown payload authority is rejected", async () => {
  const f = fixture();
  try {
    assert.equal((await f.service.capability()).available, false);
    await assert.rejects(f.proposal(), code("unavailable"));
    assert.throws(() =>
      decodeExecutionDecision({
        executionId: randomUUID(),
        digest: "a".repeat(64),
        expectedControlRevision: 0,
        decision: "approve",
        env: { secret: "fixture" },
      }),
    );
  } finally {
    await f.close();
  }
});
test("fake isolated output becomes a separate unapplied M4 proposal; exact command cannot replay", async () => {
  let calls = 0;
  const driver = {
    image,
    async ready() {},
    async remove() {},
    async execute(name, profile, files, emit) {
      calls++;
      assert.equal(profile, "node-test");
      assert.equal(files[0].content, "before");
      emit("ok fixture-");
      emit("secret\n");
      return {
        exitCode: 0,
        files: [{ path: "app/a.ts", content: "after" }],
        omitted: 0,
      };
    },
  };
  const f = fixture({ executor: driver });
  try {
    const p = await f.proposal();
    await f.service.decide(f.actor, f.decision(p), f.auth);
    const done = await terminal(f, p.id);
    assert.equal(done.status, "completed");
    assert.equal(done.exitCode, 0);
    assert.ok(!done.output.includes("fixture-secret"));
    assert.ok(done.output.includes("[redacted]"));
    assert.equal(done.artifactProposalIds.length, 1);
    assert.equal(f.changes.list(f.taskId)[0].status, "pending");
    assert.equal(
      fs.readFileSync(path.join(f.root, "app/a.ts"), "utf8"),
      "before",
    );
    await assert.rejects(
      f.service.decide(f.actor, f.decision(p), f.auth),
      code("conflict"),
    );
    assert.equal(calls, 1);
  } finally {
    await f.close();
  }
});
test("reject, digest drift, snapshot drift, stale controller and terminal denial never execute", async () => {
  for (const scenario of ["reject", "digest", "source", "control", "deny"]) {
    let calls = 0;
    const f = fixture({
      executor: {
        image,
        async ready() {},
        async remove() {},
        async execute() {
          calls++;
          throw new Error();
        },
      },
      confirm: async () => scenario !== "deny",
    });
    try {
      const p = await f.proposal();
      if (scenario === "source")
        fs.writeFileSync(path.join(f.root, "app/a.ts"), "user edit");
      if (scenario === "control")
        f.store.db
          .prepare("UPDATE tasks SET control_revision=1 WHERE id=?")
          .run(f.taskId);
      if (scenario === "reject")
        await f.service.decide(
          f.actor,
          f.decision(p, { decision: "reject" }),
          f.auth,
        );
      else
        await assert.rejects(
          f.service.decide(
            f.actor,
            f.decision(
              p,
              scenario === "digest" ? { digest: "b".repeat(64) } : {},
            ),
            f.auth,
          ),
        );
      assert.equal(calls, 0);
    } finally {
      await f.close();
    }
  }
});
test("cancellation stops owned execution and restart never replays its running journal", async () => {
  const driver = {
    image,
    async ready() {},
    async remove() {},
    execute(name, profile, files, emit, signal) {
      return new Promise((resolve, reject) => {
        signal.addEventListener("abort", () => reject(new Error("cancelled")), {
          once: true,
        });
      });
    },
  };
  const f = fixture({ executor: driver });
  try {
    const p = await f.proposal();
    await f.service.decide(f.actor, f.decision(p), f.auth);
    await f.service.decide(
      f.actor,
      f.decision(p, { decision: "cancel" }),
      f.auth,
    );
    assert.equal((await terminal(f, p.id)).status, "cancelled");
    f.store.db
      .prepare("UPDATE executions SET status='running' WHERE id=?")
      .run(p.id);
    f.store.db.close();
    const reopened = new Store(path.join(f.state, "runtime.sqlite"));
    assert.equal(
      reopened.db.prepare("SELECT status FROM executions WHERE id=?").get(p.id)
        .status,
      "interrupted",
    );
    reopened.db.close();
  } finally {
    await f.service.stop();
    fs.rmSync(f.temp, { recursive: true, force: true });
  }
});

test("engine command capability is explicit and no model controls environment, mounts or argv", async () => {
  const { decodeTool, runTask } =
    await import("../../packages/agent-engine/dist/index.js");
  assert.throws(() =>
    decodeTool("command_propose", {
      profile: "node-test",
      env: { SECRET: "fixture" },
    }),
  );
  assert.throws(() => decodeTool("command_propose", { profile: "shell" }));
  for (const allow of [false, true]) {
    let turns = 0,
      calls = 0;
    const ports = {
      model: {
        async *streamTurn(request) {
          turns++;
          assert.equal(
            request.tools.some((t) => t.function.name === "command_propose"),
            allow,
          );
          if (turns === 1)
            yield {
              type: "turn.complete",
              finish: "tool_calls",
              message: {
                role: "assistant",
                content: null,
                tool_calls: [
                  {
                    id: "run",
                    type: "function",
                    function: {
                      name: "command_propose",
                      arguments: '{"profile":"node-test"}',
                    },
                  },
                ],
              },
            };
          else {
            yield { type: "text.delta", text: "Pending human review" };
            yield {
              type: "turn.complete",
              finish: "stop",
              message: { role: "assistant", content: "Pending human review" },
            };
          }
        },
      },
      tools: {
        async invoke(name) {
          assert.equal(name, "command_propose");
          calls++;
          return { executed: false };
        },
      },
      beforeRound() {},
      emit() {},
      redact: (s) => s,
    };
    const run = runTask(
      {
        model: "fixture",
        prompt: "Suggest tests",
        contextCharacters: 24000,
        maxOutputTokens: 128,
        allowCommandProposals: allow,
      },
      ports,
      new AbortController().signal,
    );
    if (allow) await run;
    else await assert.rejects(run, code("forbidden"));
    assert.equal(calls, allow ? 1 : 0);
  }
});
test("controller lease expiry aborts a running owned executor and never resumes it", async () => {
  const { AgentRuntime } =
    await import("../../packages/local-agent/dist/runtime.js");
  let aborted = false;
  const driver = {
    image,
    async ready() {},
    async remove() {},
    execute(name, profile, files, emit, signal) {
      return new Promise((resolve, reject) => {
        signal.addEventListener(
          "abort",
          () => {
            aborted = true;
            reject(new Error("lease expired"));
          },
          { once: true },
        );
      });
    },
  };
  const f = fixture({ executor: driver });
  let engine;
  try {
    const p = await f.proposal();
    await f.service.decide(f.actor, f.decision(p), f.auth);
    engine = new AgentRuntime(
      f.store,
      f.files,
      f.store.snapshot(f.taskId).workspaceId,
      undefined,
      f.changes,
      f.service,
    );
    f.store.db
      .prepare("UPDATE tasks SET lease_expires=? WHERE id=?")
      .run(Date.now() - 1, f.taskId);
    engine.expireLeases();
    assert.equal((await terminal(f, p.id)).status, "cancelled");
    assert.equal(aborted, true);
    assert.equal(engine.task(f.taskId, f.actor).canControl, false);
  } finally {
    await engine?.stop();
    await f.close();
  }
});
test("late applying journal after async snapshot blocks final executor start", async () => {
  let calls = 0;
  const driver = {
    image,
    async ready() {},
    async remove() {},
    async execute() {
      calls++;
      return { exitCode: 0, files: [], omitted: 0 };
    },
  };
  const f = fixture({ executor: driver });
  try {
    const p = await f.proposal();
    const read = f.files.exactText.bind(f.files);
    let checks = 0;
    f.files.exactText = async (...args) => {
      const value = await read(...args);
      if (++checks === 2) {
        const id = randomUUID();
        f.store.db
          .prepare("INSERT INTO proposals VALUES (?,?,?,?,?)")
          .run(id, f.taskId, "late-journal", "{}", "applying");
        f.store.db
          .prepare("INSERT INTO change_journal VALUES (?,?,NULL)")
          .run(id, "applying");
      }
      return value;
    };
    await assert.rejects(
      f.service.decide(f.actor, f.decision(p), f.auth),
      code("busy"),
    );
    assert.equal(calls, 0);
    assert.equal(f.service.list(f.taskId)[0].status, "pending");
  } finally {
    await f.close();
  }
});
test("early cancellation cleanup rejection is handled; awaited cleanup remains authoritative", async () => {
  const { DockerExecutor } =
    await import("../../packages/local-agent/dist/execution/container.js");
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "omnidesk-m7-cleanup-"));
  const fake = path.join(temp, "docker");
  fs.writeFileSync(
    fake,
    '#!/bin/sh\nif [ "$5" = create ]; then exit 0; fi\nprintf \'{"type":"limit"}\\n\'\n',
    { mode: 0o700 },
  );
  const driver = new DockerExecutor({
    executable: fake,
    socket: path.join(temp, "unused.sock"),
    image,
    configDir: path.join(temp, "config"),
  });
  driver.ready = async () => {};
  let removals = 0;
  driver.remove = async () => {
    removals++;
    throw Object.assign(new Error("cleanup unavailable"), {
      cleanupFailed: true,
    });
  };
  const failures = [];
  const unhandled = (error) => failures.push(error);
  process.on("unhandledRejection", unhandled);
  try {
    await assert.rejects(
      driver.execute(
        "omnidesk-" + randomUUID(),
        "node-test",
        [],
        () => {},
        new AbortController().signal,
      ),
    );
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(failures.length, 0);
    assert.ok(removals >= 2);
  } finally {
    process.off("unhandledRejection", unhandled);
    fs.rmSync(temp, { recursive: true, force: true });
  }
});
