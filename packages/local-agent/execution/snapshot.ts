import { createHash } from "node:crypto";
import { AgentError, EXECUTION_LIMITS } from "@omnidesk/agent-protocol";
import type { WorkspaceFiles } from "../workspace/files.js";
export interface SnapshotFile {
  path: string;
  content: string;
  sha256: string;
}
export interface SourceSnapshot {
  files: SnapshotFile[];
  digest: string;
  omittedCount: number;
}
export const digest = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export async function snapshot(
  files: WorkspaceFiles,
  redact: (s: string) => string,
  signal: AbortSignal,
): Promise<SourceSnapshot> {
  const selected: SnapshotFile[] = [];
  let omittedCount = 0,
    bytes = 0;
  for await (const entry of files.walk(signal)) {
    if (entry.kind !== "file") continue;
    let content: string;
    try {
      content = await files.exactText(entry.path, signal);
    } catch (error) {
      signal.throwIfAborted();
      if (
        error instanceof AgentError &&
        ["forbidden", "limit_exceeded"].includes(error.code)
      ) {
        omittedCount++;
        continue;
      }
      throw error;
    }
    if (redact(content) !== content) {
      omittedCount++;
      continue;
    }
    bytes += Buffer.byteLength(content);
    if (
      selected.length >= EXECUTION_LIMITS.files ||
      bytes > EXECUTION_LIMITS.sourceBytes
    )
      throw new AgentError("limit_exceeded");
    selected.push({ path: entry.path, content, sha256: digest(content) });
  }
  selected.sort((a, b) => a.path.localeCompare(b.path));
  return {
    files: selected,
    digest: digest(JSON.stringify(selected)),
    omittedCount,
  };
}
