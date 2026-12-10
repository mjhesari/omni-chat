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
import {
  AgentError,
  decodeDecision,
  decodeProposal,
} from "../../packages/agent-protocol/dist/index.js";
const code = (wanted) => (e) => e.code === wanted;
function fixture(options = {}) {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "omnidesk-m4-")),
    root = path.join(temp, "project"),
    state = path.join(temp, "state");
  fs.mkdirSync(root);
  fs.mkdirSync(state, { mode: 0o700 });
  fs.mkdirSync(path.join(root, "app"));
  const filename = path.join(state, "runtime.sqlite"),
    store = new Store(filename),
    files = new WorkspaceFiles(registerRoot(root, state));
  const workspace = randomUUID(),
    actor = randomUUID(),
    profile = randomUUID();
  let time = 100000,
    authorized = true;
  const service = new ChangeService(
    store,
    files,
    workspace,
    (revision) => {
      if (revision !== profile) throw new AgentError("conflict");
    },
    (s) => s.replaceAll("fixture-secret", "[redacted]"),
    options.confirm ?? (async () => true),
    options.enabled ?? true,
    () => time,
  );
  const newTask = () => {
    const id = store.create(workspace, actor, {
      modelId: "fixture/model",
      profileRevision: profile,
      prompt: "Suggest a change",
      allowChangeProposals: true,
    });
    store.status(id, "running");
    return id;
  };
  const taskId = newTask();
  const propose = async (operation, file, content) => {
    const result = await service.propose(
      taskId,
      { operation, path: file, ...(content !== undefined ? { content } : {}) },
      new AbortController().signal,
    );
    return service.list(taskId).find((p) => p.id === result.proposalId);
  };
  const decision = (p, overrides = {}) => ({
    proposalId: p.id,
    digest: p.digest,
    expectedControlRevision: 0,
    decision: "approve",
    confirmDelete: p.operation === "delete",
    ...overrides,
  });
  const auth = () => {
    if (!authorized) throw new AgentError("unauthorized");
  };
  return {
    temp,
    root,
    state,
    filename,
    store,
    files,
    service,
    taskId,
    workspace,
    actor,
    profile,
    propose,
    decision,
    auth,
    newTask,
    setTime(value) {
      time = value;
    },
    revoke() {
      authorized = false;
    },
    complete() {
      store.status(taskId, "completed");
    },
    close() {
      store.db.close();
      fs.rmSync(temp, { recursive: true, force: true });
    },
  };
}
test("reviewed create, modify, delete preserve exact UTF-8 bytes and one-use journal receipts", async () => {
  for (const operation of ["create", "modify", "delete"]) {
    const f = fixture();
    try {
      const file = path.join(f.root, "app/file.ts");
      if (operation !== "create") fs.writeFileSync(file, "before\nفارسی\n");
      const p = await f.propose(
        operation,
        "app/file.ts",
        operation === "delete" ? undefined : "after\nفارسی\n",
      );
      assert.equal(decodeProposal(p).status, "pending");
      assert.equal(fs.existsSync(file), operation !== "create");
      await assert.rejects(
        f.service.decide(f.actor, f.decision(p), f.auth),
        code("forbidden"),
      ); // model still running
      f.complete();
      const result = await f.service.decide(f.actor, f.decision(p), f.auth);
      assert.equal(result.status, "applied");
      if (operation === "delete") assert.equal(fs.existsSync(file), false);
      else assert.equal(fs.readFileSync(file, "utf8"), "after\nفارسی\n");
      assert.equal(
        f.store.db
          .prepare("SELECT state FROM change_journal WHERE proposal=?")
          .get(p.id).state,
        "applied",
      );
      await assert.rejects(
        f.service.decide(f.actor, f.decision(p), f.auth),
        code("conflict"),
      );
      assert.ok(
        f.store
          .events(f.taskId, 0)
          .some((e) => e.body.type === "change.resolved"),
      );
    } finally {
      f.close();
    }
  }
});
test("rejection, disabled apply, expiry, explicit delete and changed bytes do not mutate", async () => {
  for (const scenario of [
    "reject",
    "disabled",
    "expired",
    "delete-confirmation",
    "preimage",
    "revoked",
  ]) {
    const f = fixture({ enabled: scenario !== "disabled" });
    try {
      const file = path.join(f.root, "app/file.ts");
      fs.writeFileSync(file, "before");
      const p = await f.propose(
        scenario === "delete-confirmation" ? "delete" : "modify",
        "app/file.ts",
        scenario === "delete-confirmation" ? undefined : "after",
      );
      f.complete();
      if (scenario === "reject") {
        assert.equal(
          (
            await f.service.decide(
              f.actor,
              f.decision(p, { decision: "reject" }),
              f.auth,
            )
          ).status,
          "rejected",
        );
        f.store.status(f.taskId, "running");
        await assert.rejects(
          f.propose("modify", "app/file.ts", "after"),
          code("conflict"),
        );
      } else {
        if (scenario === "expired") f.setTime(800000);
        if (scenario === "preimage") fs.writeFileSync(file, "user edit");
        if (scenario === "revoked") f.revoke();
        await assert.rejects(
          f.service.decide(
            f.actor,
            f.decision(p, { confirmDelete: false }),
            f.auth,
          ),
        );
      }
      assert.equal(
        fs.readFileSync(file, "utf8"),
        scenario === "preimage" ? "user edit" : "before",
      );
    } finally {
      f.close();
    }
  }
});
test("dirty and stale IDE guards block web decisions, including changes during terminal confirmation", async () => {
  let f;
  f = fixture({
    confirm: async () => {
      f.service.editors.update("ide", { dirty: ["app/file.ts"] });
      return true;
    },
  });
  try {
    fs.writeFileSync(path.join(f.root, "app/file.ts"), "before");
    const p = await f.propose("modify", "app/file.ts", "after");
    f.complete();
    f.service.editors.update("ide", { dirty: [] });
    await assert.rejects(
      f.service.decide(f.actor, f.decision(p), f.auth),
      code("conflict"),
    );
    assert.equal(
      fs.readFileSync(path.join(f.root, "app/file.ts"), "utf8"),
      "before",
    );
    f.service.editors.update("ide", { dirty: [] });
    f.setTime(131001);
    assert.throws(
      () => f.service.editors.assertClean("app/file.ts"),
      code("conflict"),
    );
    f.service.editors.clear();
    assert.doesNotThrow(() => f.service.editors.assertClean("app/file.ts"));
  } finally {
    f.close();
  }
});
test("decision is bound to actor/current control/digest/profile and rejects cross-workspace/replayed payloads", async () => {
  const f = fixture();
  try {
    const p = await f.propose("create", "app/file.ts", "after");
    f.complete();
    await assert.rejects(
      f.service.decide(randomUUID(), f.decision(p), f.auth),
      code("forbidden"),
    );
    await assert.rejects(
      f.service.decide(
        f.actor,
        f.decision(p, { digest: "a".repeat(64) }),
        f.auth,
      ),
      code("conflict"),
    );
    assert.throws(
      () => decodeDecision({ ...f.decision(p), content: "unreviewed" }),
      code("invalid_request"),
    );
    f.store.db
      .prepare("UPDATE tasks SET control_revision=1 WHERE id=?")
      .run(f.taskId);
    await assert.rejects(
      f.service.decide(f.actor, f.decision(p), f.auth),
      code("conflict"),
    );
    assert.equal(
      (
        await f.service.decide(
          f.actor,
          f.decision(p, { expectedControlRevision: 1 }),
          f.auth,
        )
      ).status,
      "applied",
    );
    const isolated = new ChangeService(
      f.store,
      f.files,
      randomUUID(),
      () => {},
      (s) => s,
    );
    assert.throws(() => isolated.list(f.taskId), code("forbidden"));
  } finally {
    f.close();
  }
});
test("only one concurrent decision can enter file application", async () => {
  let release, entered;
  const waiting = new Promise((resolve) => {
    entered = resolve;
  });
  const f = fixture({
    confirm: () => {
      entered();
      return new Promise((resolve) => {
        release = resolve;
      });
    },
  });
  try {
    const p = await f.propose("create", "app/file.ts", "after");
    f.complete();
    const first = f.service.decide(f.actor, f.decision(p), f.auth);
    await waiting;
    await assert.rejects(
      f.service.decide(f.actor, f.decision(p), f.auth),
      code("busy"),
    );
    release(true);
    assert.equal((await first).status, "applied");
  } finally {
    f.close();
  }
});
test("sensitive, ignored, instruction, traversal, hardlink and symlink paths cannot become proposals", async () => {
  const f = fixture();
  try {
    fs.writeFileSync(path.join(f.root, ".gitignore"), "ignored.ts\n");
    fs.writeFileSync(path.join(f.root, "app/source.ts"), "before");
    fs.linkSync(
      path.join(f.root, "app/source.ts"),
      path.join(f.root, "app/hard.ts"),
    );
    fs.symlinkSync(
      path.join(f.root, "app/source.ts"),
      path.join(f.root, "app/link.ts"),
    );
    for (const file of [
      "../outside.ts",
      ".env.local",
      "AGENTS.md",
      "ignored.ts",
      "app/hard.ts",
      "app/link.ts",
    ])
      await assert.rejects(
        f.propose(file.startsWith("app/") ? "modify" : "create", file, "after"),
      );
    await assert.rejects(
      f.propose("create", "app/secret.ts", "fixture-secret"),
      code("forbidden"),
    );
    await assert.rejects(
      f.propose("create", "app/large.ts", "x".repeat(32769)),
      code("limit_exceeded"),
    );
    assert.equal(f.service.list(f.taskId).length, 0);
  } finally {
    f.close();
  }
});
test("startup marks an unknown applying journal interrupted and never replays it", async () => {
  const f = fixture();
  let reopened;
  try {
    const p = await f.propose("create", "app/file.ts", "after");
    f.complete();
    f.store.db
      .prepare("UPDATE proposals SET status='applying' WHERE id=?")
      .run(p.id);
    f.store.db
      .prepare("INSERT INTO change_journal VALUES (?,?,NULL)")
      .run(p.id, "applying");
    f.store.db.close();
    reopened = new Store(f.filename);
    assert.equal(
      reopened.db.prepare("SELECT status FROM proposals WHERE id=?").get(p.id)
        .status,
      "interrupted",
    );
    assert.equal(
      reopened.db
        .prepare("SELECT state FROM change_journal WHERE proposal=?")
        .get(p.id).state,
      "interrupted",
    );
    assert.equal(fs.existsSync(path.join(f.root, "app/file.ts")), false);
  } finally {
    reopened?.db.close();
    fs.rmSync(f.temp, { recursive: true, force: true });
  }
});

test("unsupported BOM/NUL encodings, hidden directories and missing parents fail without effects", async () => {
  const f = fixture();
  try {
    fs.writeFileSync(
      path.join(f.root, "app/bom.ts"),
      Buffer.from([0xef, 0xbb, 0xbf, 0x61]),
    );
    fs.writeFileSync(
      path.join(f.root, "app/nul.ts"),
      Buffer.from([0x61, 0x00]),
    );
    await assert.rejects(f.propose("modify", "app/bom.ts", "after"));
    await assert.rejects(f.propose("modify", "app/nul.ts", "after"));
    await assert.rejects(f.propose("create", ".vscode/new.ts", "after"));
    const p = await f.propose("create", "missing/new.ts", "after");
    f.complete();
    await assert.rejects(f.service.decide(f.actor, f.decision(p), f.auth));
    assert.equal(fs.existsSync(path.join(f.root, "missing")), false);
  } finally {
    f.close();
  }
});
test("terminal denial, revocation and control transfer while confirming stop commit", async () => {
  for (const scenario of ["deny", "revoke", "takeover"]) {
    let f;
    f = fixture({
      confirm: async () => {
        if (scenario === "revoke") f.revoke();
        if (scenario === "takeover")
          f.store.db
            .prepare("UPDATE tasks SET control_revision=1 WHERE id=?")
            .run(f.taskId);
        return scenario !== "deny";
      },
    });
    try {
      const p = await f.propose("create", "app/new.ts", "after");
      f.complete();
      await assert.rejects(f.service.decide(f.actor, f.decision(p), f.auth));
      assert.equal(fs.existsSync(path.join(f.root, "app/new.ts")), false);
      assert.equal(
        f.store.db.prepare("SELECT COUNT(*) AS n FROM change_journal").get().n,
        0,
      );
    } finally {
      f.close();
    }
  }
});
test("lease expiry during local file approval blocks commit without changing disk", async () => {
  let f;
  f = fixture({
    confirm: async () => {
      f.store.db
        .prepare("UPDATE tasks SET lease_expires=? WHERE id=?")
        .run(Date.now() - 1, f.taskId);
      return true;
    },
  });
  try {
    const p = await f.propose("create", "app/new.ts", "after");
    f.complete();
    await assert.rejects(f.service.decide(f.actor, f.decision(p), f.auth));
    assert.equal(fs.existsSync(path.join(f.root, "app/new.ts")), false);
    assert.equal(
      f.store.db.prepare("SELECT COUNT(*) AS n FROM change_journal").get().n,
      0,
    );
  } finally {
    f.close();
  }
});
test("late queued work after async preimage check blocks the final file commit", async () => {
  const f = fixture();
  try {
    const p = await f.propose("create", "app/new.ts", "after");
    f.complete();
    const read = f.files.exactText.bind(f.files);
    let checks = 0;
    f.files.exactText = async (...args) => {
      try {
        return await read(...args);
      } finally {
        if (++checks === 3) f.store.create(f.workspace, f.actor);
      }
    };
    await assert.rejects(
      f.service.decide(f.actor, f.decision(p), f.auth),
      code("busy"),
    );
    assert.equal(fs.existsSync(path.join(f.root, "app/new.ts")), false);
    assert.equal(
      f.store.db.prepare("SELECT COUNT(*) AS n FROM change_journal").get().n,
      0,
    );
  } finally {
    f.close();
  }
});
