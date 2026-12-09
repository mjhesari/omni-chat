import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { commitFile } from "../../packages/local-agent/dist/changes/writer.js";
import { registerRoot } from "../../packages/local-agent/dist/workspace/files.js";
const code = (wanted) => (e) => e.code === wanted;
test("anchored commit rejects parent swaps, symlink/hardlink targets, drift and no-replace create", async () => {
  for (const attack of [
    "parent",
    "symlink",
    "hardlink",
    "drift",
    "create",
    "root",
    "abort",
  ]) {
    const temp = fs.mkdtempSync(path.join(os.tmpdir(), "omnidesk-m4-writer-")),
      root = path.join(temp, "root"),
      state = path.join(temp, "state"),
      outside = path.join(temp, "outside");
    fs.mkdirSync(root);
    fs.mkdirSync(state);
    fs.mkdirSync(outside);
    fs.mkdirSync(path.join(root, "app"));
    fs.writeFileSync(path.join(root, "app/file.ts"), "before");
    fs.writeFileSync(path.join(outside, "file.ts"), "outside");
    const identity = registerRoot(root, state),
      operation = attack === "create" ? "create" : "modify";
    if (attack === "create") fs.unlinkSync(path.join(root, "app/file.ts"));
    try {
      await assert.rejects(
        commitFile(
          identity,
          {
            path: "app/file.ts",
            operation,
            before: operation === "create" ? null : "before",
            after: "after",
          },
          () => {
            const target = path.join(root, "app/file.ts");
            if (attack === "parent") {
              fs.renameSync(path.join(root, "app"), path.join(root, "moved"));
              fs.symlinkSync(outside, path.join(root, "app"));
            }
            if (attack === "symlink") {
              fs.unlinkSync(target);
              fs.symlinkSync(path.join(outside, "file.ts"), target);
            }
            if (attack === "hardlink") {
              fs.unlinkSync(target);
              fs.linkSync(path.join(outside, "file.ts"), target);
            }
            if (attack === "drift" || attack === "create")
              fs.writeFileSync(target, "user edit");
            if (attack === "root") {
              fs.renameSync(root, path.join(temp, "old-root"));
              fs.mkdirSync(root);
              fs.mkdirSync(path.join(root, "app"));
              fs.writeFileSync(target, "new-root");
            }
            if (attack === "abort")
              throw Object.assign(new Error("fixture revoked"), {
                code: "unauthorized",
              });
          },
        ),
      );
      assert.equal(
        fs.readFileSync(path.join(outside, "file.ts"), "utf8"),
        "outside",
      );
      if (attack === "drift" || attack === "create")
        assert.equal(
          fs.readFileSync(path.join(root, "app/file.ts"), "utf8"),
          "user edit",
        );
    } finally {
      fs.rmSync(temp, { recursive: true, force: true });
    }
  }
});
test("native helper refuses traversal before staging", async () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "omnidesk-m4-path-")),
    root = path.join(temp, "root"),
    state = path.join(temp, "state");
  fs.mkdirSync(root);
  fs.mkdirSync(state);
  try {
    await assert.rejects(
      commitFile(
        registerRoot(root, state),
        {
          path: "../outside.ts",
          operation: "create",
          before: null,
          after: "after",
        },
        () => {},
      ),
      code("forbidden"),
    );
    assert.equal(fs.existsSync(path.join(temp, "outside.ts")), false);
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});
