import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { WorkspaceFiles, registerRoot } from "../../packages/local-agent/dist/workspace/files.js";
import { workspaceTools, workspaceOverview, redactor } from "../../packages/local-agent/dist/model/tools.js";

function fixture() {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "omnidesk-workspace-context-"));
  const root = path.join(temp, "project"), state = path.join(temp, "state");
  fs.mkdirSync(root); fs.mkdirSync(state); fs.mkdirSync(path.join(root, "src"));
  fs.writeFileSync(path.join(root, "src/index.ts"), "export const fixture = 1;\n");
  fs.writeFileSync(path.join(root, "package.json"), '{"name":"fixture"}');
  fs.writeFileSync(path.join(root, ".env.local"), "PRIVATE_FIXTURE");
  const files = new WorkspaceFiles(registerRoot(root, state));
  return { root, temp, files, cleanup: () => fs.rmSync(temp, { recursive: true, force: true }) };
}

test("standard root spellings list the selected project and ./ reads retain canonical source paths", async () => {
  const f = fixture();
  try {
    const tools = workspaceTools(f.files, (value) => value);
    const expected = await f.files.tree("");
    for (const spelling of ["", ".", "./", "/"]) {
      assert.deepEqual(await f.files.tree(spelling), expected);
      const result = await tools.invoke("workspace_list", { path: spelling }, new AbortController().signal);
      assert.equal(result.source.path, ".");
      assert.deepEqual(result.entries, expected);
    }
    const nested = await f.files.tree("./src/");
    assert.equal(nested[0].path, "src/index.ts");
    const read = await tools.invoke("workspace_read", { path: "./src/index.ts" }, new AbortController().signal);
    assert.equal(read.source.path, "src/index.ts");
    assert.equal(read.content, "export const fixture = 1;\n");
  } finally { f.cleanup(); }
});

test("read-path conveniences cannot escape the workspace, reveal secrets or loosen mutation policy", async () => {
  const f = fixture();
  try {
    const outside = path.join(f.temp, "outside.ts");
    fs.writeFileSync(outside, "OUTSIDE_FIXTURE");
    fs.symlinkSync(outside, path.join(f.root, "src/link.ts"));
    for (const relative of ["../outside.ts", "./../outside.ts", "/etc/passwd", ".//etc/passwd", "src//index.ts", "./.env.local", "./src/link.ts"]) {
      await assert.rejects(f.files.read(relative), /forbidden/);
    }
    await assert.rejects(f.files.tree("../"), /forbidden/);
    await assert.rejects(f.files.tree("/etc/"), /forbidden/);
    await assert.rejects(f.files.authorizeChange("./src/index.ts"), /forbidden/);
    const overview = await workspaceOverview(f.files, (value) => value, new AbortController().signal);
    assert.equal(overview.workspaceName, "project");
    assert.equal(overview.source.path, ".");
    assert.ok(overview.entries.some((entry) => entry.path === "src"));
    assert.ok(overview.entries.some((entry) => entry.path === "package.json"));
    assert.ok(!JSON.stringify(overview).includes(".env.local"));
    assert.ok(!JSON.stringify(overview).includes("PRIVATE_FIXTURE"));
    assert.ok(!JSON.stringify(overview).includes(f.root));
  } finally { f.cleanup(); }
});

test("initial workspace metadata is bounded, marked untrusted and redacted", async () => {
  const files = {
    root: { path: "/tmp/fixture" },
    tree: async () => Array.from({ length: 300 }, (_, i) => ({ path: "token-fixture-" + i + "-" + "x".repeat(80), name: "token-fixture-" + i, kind: "file" })),
  };
  const overview = await workspaceOverview(files, redactor(["token-fixture"]), new AbortController().signal);
  assert.equal(overview.untrusted_context, true);
  assert.equal(overview.truncated, true);
  assert.ok(JSON.stringify(overview.entries).length <= 4000);
  assert.ok(!JSON.stringify(overview).includes("token-fixture"));
});
