import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fork } from "node:child_process";
import { createLocalRuntime } from "../../packages/local-agent/dist/server.js";
import { DatabaseSync } from "node:sqlite";
test("hard crash releases the kernel singleton lock and marks the task interrupted without replay", async () => {
  const directory = fs.mkdtempSync(
    path.join(os.tmpdir(), "omnidesk-m1-crash-"),
  );
  const root = path.join(directory, "workspace"),
    state = path.join(directory, "state");
  fs.mkdirSync(root);
  const child = fork("tests/fixtures/agent-crash.mjs", [], {
    env: { ...process.env, FIXTURE_ROOT: root, FIXTURE_STATE: state },
    stdio: ["ignore", "ignore", "ignore", "ipc"],
  });
  let runtime;
  try {
    const { taskId } = await new Promise((resolve, reject) => {
      child.once("message", resolve);
      child.once("error", reject);
      child.once("exit", () => reject(new Error("fixture_early_exit")));
    });
    await new Promise((resolve) => {
      child.once("exit", resolve);
      child.kill("SIGKILL");
    });
    for (let i = 0; i < 20; i++) {
      try {
        runtime = await createLocalRuntime({
          stateDir: state,
          workspace: root,
          origin: "http://127.0.0.1:3015",
          confirmPairing: async () => false,
        });
        break;
      } catch (error) {
        if (error.message !== "runtime_locked") throw error;
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
    }
    assert.ok(runtime);
    const db = new DatabaseSync(path.join(state, "runtime.sqlite"));
    try {
      assert.equal(
        db.prepare("SELECT status FROM tasks WHERE id=?").get(taskId).status,
        "interrupted",
      );
      assert.equal(db.prepare("SELECT count(*) AS n FROM tasks").get().n, 1);
      assert.equal(
        db.prepare("SELECT count(*) AS n FROM events WHERE task=?").get(taskId)
          .n,
        2,
      );
    } finally {
      db.close();
    }
  } finally {
    if (child.exitCode === null && !child.killed) child.kill("SIGKILL");
    await runtime?.close();
    fs.rmSync(directory, { recursive: true, force: true });
  }
});
