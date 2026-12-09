import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import {
  WorkspaceFiles,
  registerRoot,
} from "../../packages/local-agent/dist/workspace/files.js";
import { Store } from "../../packages/local-agent/dist/storage/sqlite.js";
import { Grants } from "../../packages/local-agent/dist/auth/grants.js";
import { InspectionRuntime } from "../../packages/local-agent/dist/runtime.js";
function fixture() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "omnidesk-m1-boundary-"));
  const root = path.join(dir, "project"),
    state = path.join(dir, "state");
  fs.mkdirSync(root);
  fs.mkdirSync(state, { mode: 0o700 });
  return {
    dir,
    root,
    state,
    cleanup: () => fs.rmSync(dir, { recursive: true, force: true }),
  };
}
test("native reader denies parent replacement, hardlinks, nonregular data and ignored reads", async () => {
  const f = fixture();
  try {
    const outside = path.join(f.dir, "outside");
    fs.mkdirSync(outside);
    fs.writeFileSync(path.join(outside, "private.txt"), "PRIVATE");
    fs.mkdirSync(path.join(f.root, "nested"));
    fs.writeFileSync(path.join(f.root, "nested", "ok.txt"), "SAFE");
    const files = new WorkspaceFiles(registerRoot(f.root, f.state));
    fs.writeFileSync(
      path.join(f.root, ".npmrc"),
      "//registry.example/:_authToken=PRIVATE_FIXTURE",
    );
    await assert.rejects(files.read(".npmrc"));
    assert.equal((await files.read("nested/ok.txt")).content, "SAFE");
    fs.renameSync(path.join(f.root, "nested"), path.join(f.root, "before"));
    fs.symlinkSync(outside, path.join(f.root, "nested"), "dir");
    await assert.rejects(files.read("nested/private.txt"));
    fs.linkSync(
      path.join(outside, "private.txt"),
      path.join(f.root, "hardlink"),
    );
    await assert.rejects(files.read("hardlink"));
    fs.writeFileSync(path.join(f.root, ".gitignore"), "hidden/\n*.fixture\n");
    fs.mkdirSync(path.join(f.root, "hidden"));
    fs.writeFileSync(path.join(f.root, "hidden", "file"), "PRIVATE");
    fs.writeFileSync(path.join(f.root, "data.fixture"), "PRIVATE");
    await assert.rejects(files.read("hidden/file"));
    await assert.rejects(files.read("data.fixture"));
    assert.ok(!(await files.tree()).some((e) => e.name === "hidden"));
    fs.writeFileSync(path.join(f.root, "large"), Buffer.alloc(262145));
    await assert.rejects(files.read("large"));
    fs.writeFileSync(path.join(f.root, "binary"), Buffer.from([0, 1]));
    await assert.rejects(files.read("binary"));
    fs.writeFileSync(path.join(f.root, "سلام.txt"), "متن");
    assert.equal(
      (await files.tree()).find((e) => e.name === "سلام.txt").kind,
      "file",
    );
    assert.equal((await files.read("سلام.txt")).content, "متن");
    fs.appendFileSync(path.join(f.root, ".gitignore"), "😀*.txt\n");
    fs.writeFileSync(path.join(f.root, "😀-private.txt"), "PRIVATE");
    await assert.rejects(files.read("😀-private.txt"));
    fs.writeFileSync(path.join(f.root, ".gitignore"), "ignored\n".repeat(301));
    await assert.rejects(files.tree(), /limit_exceeded/);
    fs.writeFileSync(path.join(f.root, ".gitignore"), "hidden/\n*.fixture\n");
    fs.writeFileSync(path.join(f.root, "root-replacement"), "allowed");
    fs.renameSync(f.root, path.join(f.dir, "previous-root"));
    fs.mkdirSync(f.root);
    fs.writeFileSync(path.join(f.root, "root-replacement"), "PRIVATE");
    await assert.rejects(files.read("root-replacement"));
  } finally {
    f.cleanup();
  }
});
test("challenge expiry, brute-force cap, scope binding, private hashes and refresh-family revocation", async () => {
  const f = fixture();
  const store = new Store(path.join(f.state, "test.sqlite"));
  let now = 1000;
  const grants = new Grants(
    store,
    () => now,
    "http://127.0.0.1:3000",
    async () => true,
  );
  try {
    const old = grants.issue();
    now += 300001;
    await assert.rejects(grants.redeem(old, grants.origin));
    const code = grants.issue();
    for (let i = 0; i < 4; i++)
      await assert.rejects(grants.redeem("bad", grants.origin));
    await assert.rejects(grants.redeem(code, grants.origin));
    now += 60001;
    const tokens = await grants.redeem(grants.issue(), grants.origin);
    const row = store.db.prepare("SELECT * FROM grants").get();
    assert.ok(!JSON.stringify(row).includes(tokens.accessToken));
    assert.ok(!JSON.stringify(row).includes(tokens.refreshToken));
    assert.equal(grants.authenticate(tokens.accessToken), tokens.clientId);
    const fresh = grants.refresh(tokens.refreshToken);
    assert.throws(() => grants.authenticate(tokens.accessToken));
    assert.equal(grants.authenticate(fresh.accessToken), tokens.clientId);
    const replay = grants.refresh(tokens.refreshToken);
    assert.equal(replay.accessToken, "");
    grants.revoke(replay.clientId);
    assert.throws(() => grants.authenticate(fresh.accessToken));
  } finally {
    store.db.close();
    f.cleanup();
  }
});
test("inspection cancellation is durable, deduplicated, single-run and unknown schema fails closed", async () => {
  const f = fixture();
  let store = new Store(path.join(f.state, "test.sqlite"));
  try {
    const workspaceId = randomUUID(),
      actor = randomUUID();
    const runtime = new InspectionRuntime(
      store,
      new WorkspaceFiles(registerRoot(f.root, f.state)),
      workspaceId,
    );
    const start = {
      protocol: "omnidesk.agent/1",
      commandId: randomUUID(),
      workspaceId,
      body: { type: "task.start", mode: "inspect" },
    };
    const task = runtime.accept(actor, start);
    assert.throws(
      () => runtime.accept(actor, { ...start, commandId: randomUUID() }),
      /busy/,
    );
    assert.throws(
      () =>
        runtime.accept(randomUUID(), {
          protocol: "omnidesk.agent/1",
          commandId: randomUUID(),
          workspaceId,
          body: { type: "task.cancel", taskId: task.taskId },
        }),
      /forbidden/,
    );
    runtime.accept(actor, {
      protocol: "omnidesk.agent/1",
      commandId: randomUUID(),
      workspaceId,
      body: { type: "task.cancel", taskId: task.taskId },
    });
    await runtime.stop();
    assert.equal(store.snapshot(task.taskId).status, "cancelled");
    const count = store.events(task.taskId, 0).length;
    assert.deepEqual(runtime.accept(actor, start), task);
    assert.equal(store.events(task.taskId, 0).length, count);
    store.db.close();
    store = new Store(path.join(f.state, "test.sqlite"));
    assert.equal(store.snapshot(task.taskId).status, "cancelled");
    store.db.exec("PRAGMA user_version=99");
    store.db.close();
    store = undefined;
    assert.throws(
      () => new Store(path.join(f.state, "test.sqlite")),
      /unavailable/,
    );
  } finally {
    store?.db.close();
    f.cleanup();
  }
});
