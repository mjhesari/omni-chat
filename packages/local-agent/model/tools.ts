import type { ToolPort } from "@omnidesk/agent-engine";
import { AgentError, type TreeEntry } from "@omnidesk/agent-protocol";
import type { WorkspaceFiles } from "../workspace/files.js";
import { normalizeReadPath } from "../workspace/files.js";
import path from "node:path";
export function redactor(secrets: string[]) {
  return (input: string) => {
    let text = input;
    for (const secret of secrets)
      if (secret) text = text.split(secret).join("[redacted]");
    return text
      .replace(/\b(?:sk-|oma_)[A-Za-z0-9_-]{8,}\b/g, "[redacted]")
      .replace(/Bearer\s+[^\s"<>]+/gi, "Bearer [redacted]");
  };
}
export async function workspaceOverview(files: WorkspaceFiles, redact: (text: string) => string, signal: AbortSignal) {
  const entries = await files.tree("", signal);
  const selected: TreeEntry[] = [];
  for (const entry of entries) {
    const next = { ...entry, path: redact(entry.path), name: redact(entry.name) };
    if (JSON.stringify([...selected, next]).length > 4000) break;
    selected.push(next);
  }
  return {
    untrusted_context: true,
    workspaceName: redact(path.basename(files.root.path)),
    source: { kind: "workspace-directory", path: "." },
    entries: selected,
    truncated: selected.length < entries.length,
  };
}
export function workspaceTools(
  files: WorkspaceFiles,
  redact: (text: string) => string,
  propose?: (
    args: import("@omnidesk/agent-engine").ToolArguments,
    signal: AbortSignal,
  ) => Promise<unknown>,
  command?: (
    args: import("@omnidesk/agent-engine").ToolArguments,
    signal: AbortSignal,
  ) => Promise<unknown>,
): ToolPort {
  return {
    async invoke(name, args, signal) {
      if (name === "command_propose") {
        if (!command) throw new AgentError("forbidden");
        return command(args, signal);
      }
      if (name === "workspace_propose") {
        if (!propose) throw new AgentError("forbidden");
        return propose(args, signal);
      }
      if (name === "workspace_list") {
        const relative = normalizeReadPath(args.path ?? "", true);
        const entries = await files.tree(relative, signal);
        return {
          untrusted_context: true,
          source: { kind: "workspace-directory", path: relative || "." },
          entries: entries.slice(0, 100),
          truncated: entries.length > 100,
        };
      }
      if (name === "workspace_search")
        return {
          untrusted_context: true,
          source: { kind: "workspace-search", query: args.query },
          ...(await files.search(args.query!, signal)),
        };
      const result = await files.read(args.path!, signal),
        all = redact(result.content),
        lines = all.split("\n"),
        start = args.startLine ?? 1,
        end = args.endLine ?? Math.min(start + 199, lines.length);
      if (start > lines.length || end < start)
        throw new AgentError("invalid_request");
      const excerpt = lines.slice(start - 1, end).join("\n"),
        content = excerpt.slice(0, 8000);
      return {
        untrusted_context: true,
        source: {
          kind: "workspace-file",
          path: result.path,
          sha256: result.sha256,
          startLine: start,
          endLine: start + content.split("\n").length - 1,
        },
        content,
        truncated:
          content.length < excerpt.length || start > 1 || end < lines.length,
      };
    },
  };
}
