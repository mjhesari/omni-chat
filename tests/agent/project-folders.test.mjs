import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadApp } from "../../scripts/load-app-typescript.mjs";
const { browseProjectFolders } = loadApp("./lib/server/agent/project-folders.ts");
const { handleAgent } = loadApp("./lib/server/agent/handler.ts");
const { sessionFor, resetAgentSessionsForTests } = loadApp("./lib/server/agent/session.ts");
const signal = () => new AbortController().signal;

test("folder discovery lists directories and directory links without reading files", async () => {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), "omnidesk-folders-"));
  const root = fs.realpathSync(temporary);
  try {
    fs.mkdirSync(path.join(root, "project-b"));
    fs.mkdirSync(path.join(root, "project-a"));
    fs.mkdirSync(path.join(root, ".hidden-project"));
    fs.writeFileSync(path.join(root, "private.txt"), "PRIVATE_FILE_CONTENT");
    fs.symlinkSync(path.join(root, "project-a"), path.join(root, "project-link"));
    fs.symlinkSync(path.join(root, "missing"), path.join(root, "broken-link"));
    const view = await browseProjectFolders({ path: root }, signal());
    assert.equal(view.path, root);
    assert.equal(view.parentPath, path.dirname(root));
    assert.deepEqual(view.folders.map((folder) => folder.name), ["project-a", "project-b", "project-link"]);
    assert.ok(!JSON.stringify(view).includes("PRIVATE_FILE_CONTENT"));
    assert.equal(view.truncated, false);
    const hidden = await browseProjectFolders({ path: root, query: "HIDDEN", showHidden: true }, signal());
    assert.deepEqual(hidden.folders.map((folder) => folder.name), [".hidden-project"]);
    const linked = await browseProjectFolders({ path: path.join(root, "project-link"), query: "" }, signal());
    assert.equal(linked.path, path.join(root, "project-a"));
    assert.deepEqual(linked.folders, []);
    await assert.rejects(browseProjectFolders({ path: path.join(root, "private.txt") }, signal()), /invalid_request/);
    await assert.rejects(browseProjectFolders({ path: "relative/project" }, signal()), /invalid_request/);
    await assert.rejects(browseProjectFolders({ path: root, showHidden: "yes" }, signal()), /invalid_request/);
    await assert.rejects(browseProjectFolders({ path: root, other: true }, signal()), /invalid_request/);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test("home is the default, system root has no parent and directory listings are bounded", async () => {
  const home = await browseProjectFolders({}, signal());
  assert.equal(home.path, fs.realpathSync(os.homedir()));
  const root = await browseProjectFolders({ path: path.parse(os.homedir()).root }, signal());
  assert.equal(root.path, path.parse(os.homedir()).root);
  assert.equal(root.parentPath, null);
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), "omnidesk-folder-limit-"));
  try {
    for (let i = 0; i < 501; i++) fs.mkdirSync(path.join(temporary, "folder-" + i));
    const view = await browseProjectFolders({ path: temporary }, signal());
    assert.equal(view.folders.length, 500);
    assert.equal(view.truncated, true);
    const filtered = await browseProjectFolders({ path: temporary, query: "folder-500" }, signal());
    assert.equal(filtered.truncated, false);
    assert.equal(filtered.folders[0].name, "folder-500");
  } finally { fs.rmSync(temporary, { recursive: true, force: true }); }
});

test("browsing requires same-origin session/CSRF but no project or model grant", async () => {
  const origin = "http://127.0.0.1:3015";
  process.env.OMNIDESK_APP_ORIGIN = origin;
  const url = origin + "/api/agent/v1/projects/directories";
  const first = sessionFor(new Request(origin + "/api/agent/v1/session"), true);
  const cookie = first.cookie.split(";")[0];
  const request = (headers) => new Request(url, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: "{}" });
  try {
    assert.equal((await handleAgent(request({ Origin: origin }), ["projects", "directories"])).status, 401);
    assert.equal((await handleAgent(request({ Origin: origin, Cookie: cookie }), ["projects", "directories"])).status, 403);
    assert.equal((await handleAgent(request({ Origin: "https://other.invalid", Cookie: cookie, "X-OmniDesk-Csrf": first.session.csrf }), ["projects", "directories"])).status, 403);
    const response = await handleAgent(request({ Origin: origin, Cookie: cookie, "X-OmniDesk-Csrf": first.session.csrf }), ["projects", "directories"]);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal((await response.json()).path, fs.realpathSync(os.homedir()));
    assert.equal(first.session.tokens, undefined);
    assert.equal(first.session.runtimeHome, undefined);
  } finally { resetAgentSessionsForTests(); }
});
