// Node 26 strips these pure TypeScript modules; no vscode host or engine is loaded.
import test from "node:test";
import assert from "node:assert/strict";
import { decodeAction } from "../../packages/ide-extension/bridge.ts";
import { validateLocation } from "../../packages/ide-extension/location.ts";
import { decodeContextReferences } from "../../packages/agent-protocol/dist/index.js";
test("webview bridge accepts only known actions without authority-bearing arguments", () => {
  assert.equal(decodeAction({ type: "attach" }), "attach");
  for (const value of [
    null,
    [],
    { type: "exec" },
    { type: "ask", prompt: "run this" },
    { type: "connect", url: "untrusted" },
    { type: "cancel", taskId: "other" },
    { type: "ready", token: "fixture" },
  ])
    assert.throws(() => decodeAction(value));
});
test("workspace location fails closed for untrusted, remote, virtual and multi-root windows", () => {
  const local = [{ scheme: "file", path: "/fixture" }];
  assert.equal(validateLocation(true, undefined, local), "/fixture");
  for (const args of [
    [false, undefined, local],
    [true, "ssh-remote", local],
    [true, "dev-container", local],
    [true, undefined, []],
    [true, undefined, [...local, ...local]],
    [true, undefined, [{ scheme: "vscode-remote", path: "/fixture" }]],
  ])
    assert.throws(() => validateLocation(...args));
});
test("context references reject authority escape, unbounded ranges and editor payloads", () => {
  const ref = {
    path: "app/page.tsx",
    sha256: "a".repeat(64),
    startLine: 1,
    endLine: 200,
  };
  assert.deepEqual(decodeContextReferences([ref]), [ref]);
  for (const bad of [
    { ...ref, path: "../outside" },
    { ...ref, path: "/outside" },
    { ...ref, path: "a\\b" },
    { ...ref, path: "a%2fb" },
    { ...ref, endLine: 201 },
    { ...ref, sha256: "no" },
    { ...ref, content: "editor bytes" },
  ])
    assert.throws(() => decodeContextReferences([bad]));
  assert.throws(() => decodeContextReferences(Array(6).fill(ref)));
});
