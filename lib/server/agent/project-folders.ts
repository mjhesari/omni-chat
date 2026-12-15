import "server-only";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { AgentError, exact, record, string } from "@omnidesk/agent-protocol";
import type { ProjectFolderListing } from "@/lib/contracts/project-folders";

// Folder discovery is a local UI capability, before granting a model access to
// a project. Return directory names only; never read files or start a runtime.
export async function browseProjectFolders(
  input: unknown,
  signal: AbortSignal,
): Promise<ProjectFolderListing> {
  const value = record(input);
  exact(value, ["path", "query", "showHidden"]);
  const rootPath = path.parse(os.homedir()).root;
  const requested = value.path === undefined ? os.homedir() : string(value.path, 4096);
  const query = value.query === undefined || value.query === "" ? "" : string(value.query, 255).toLocaleLowerCase();
  if (value.showHidden !== undefined && typeof value.showHidden !== "boolean")
    throw new AgentError("invalid_request");
  const expanded = requested.startsWith("~/")
    ? path.join(os.homedir(), requested.slice(2))
    : requested;
  if (!path.isAbsolute(expanded) || /[\u0000-\u001f\u007f]/.test(expanded))
    throw new AgentError("invalid_request");

  try {
    signal.throwIfAborted();
    const current = await fs.realpath(expanded);
    const folders: ProjectFolderListing["folders"] = [];
    let scanned = 0;
    let truncated = false;
    for await (const entry of await fs.opendir(current)) {
      signal.throwIfAborted();
      if (++scanned > 20000) { truncated = true; break; }
      if (!value.showHidden && entry.name.startsWith(".")) continue;
      if (query && !entry.name.toLocaleLowerCase().includes(query)) continue;
      if (/[\u0000-\u001f\u007f]/.test(entry.name)) continue;
      const child = path.join(current, entry.name);
      if (child.length > 4096) continue;
      let directory = entry.isDirectory();
      if (entry.isSymbolicLink()) {
        try { directory = (await fs.stat(child)).isDirectory(); }
        catch { continue; }
      }
      if (!directory) continue;
      if (folders.length >= 500) { truncated = true; break; }
      folders.push({ name: entry.name, path: child });
    }
    return {
      path: current,
      parentPath: current === rootPath ? null : path.dirname(current),
      homePath: os.homedir(), rootPath,
      folders: folders.sort((a, b) => a.name.localeCompare(b.name)),
      truncated,
    };
  } catch (error) {
    if (signal.aborted) throw signal.reason;
    if (error instanceof AgentError) throw error;
    const code = error && typeof error === "object" && "code" in error ? error.code : "";
    throw new AgentError(
      code === "EACCES" || code === "EPERM" ? "forbidden" :
        code === "ENOENT" || code === "ENOTDIR" ? "invalid_request" : "unavailable",
    );
  }
}
