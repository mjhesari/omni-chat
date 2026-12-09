import * as vscode from "vscode";
import fs from "node:fs";
import path from "node:path";
import {
  AgentError,
  decodeContextReferences,
  type ContextReference,
} from "@omnidesk/agent-protocol";
import { validateLocation } from "./location";
export function workspaceRoot() {
  const root = validateLocation(
    vscode.workspace.isTrusted,
    vscode.env.remoteName,
    (vscode.workspace.workspaceFolders ?? []).map((f) => ({
      scheme: f.uri.scheme,
      path: f.uri.fsPath,
    })),
  );
  return fs.realpathSync(root);
}
export async function savedSelection(
  root: string,
  readHash: (path: string) => Promise<string>,
): Promise<ContextReference> {
  const editor = vscode.window.activeTextEditor;
  if (
    !editor ||
    editor.document.uri.scheme !== "file" ||
    editor.document.isDirty ||
    editor.document.isUntitled ||
    editor.selection.isEmpty
  )
    throw new AgentError("forbidden");
  const relative = path
    .relative(root, editor.document.uri.fsPath)
    .split(path.sep)
    .join("/");
  const startLine = editor.selection.start.line + 1;
  const endLine =
    editor.selection.end.line + (editor.selection.end.character === 0 ? 0 : 1);
  decodeContextReferences([
    { path: relative, sha256: "0".repeat(64), startLine, endLine },
  ]);
  const version = editor.document.version;
  // Only the Runtime reads project bytes, through its anchored policy-enforcing reader.
  const sha256 = await readHash(relative);
  if (
    editor.document.isDirty ||
    editor.document.version !== version ||
    workspaceRoot() !== root
  )
    throw new AgentError("conflict");
  return decodeContextReferences([
    { path: relative, sha256, startLine, endLine },
  ])[0];
}
export function assertSavedReference(root: string, ref: ContextReference) {
  const target = vscode.Uri.file(path.join(root, ref.path)).toString();
  if (
    vscode.workspace.textDocuments.some(
      (doc) => doc.uri.toString() === target && doc.isDirty,
    )
  )
    throw new AgentError("conflict");
}

export function dirtyPaths(root: string) {
  return vscode.workspace.textDocuments
    .filter((doc) => doc.isDirty && doc.uri.scheme === "file")
    .map((doc) => path.relative(root, doc.uri.fsPath).split(path.sep).join("/"))
    .filter(
      (name) =>
        name &&
        !name.startsWith("../") &&
        name !== ".." &&
        !name.startsWith("/"),
    );
}
