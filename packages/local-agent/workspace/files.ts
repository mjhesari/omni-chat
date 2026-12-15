import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { AgentError, type TreeEntry } from "@omnidesk/agent-protocol";
import { createHash } from "node:crypto";
export interface RootIdentity {
  path: string;
  dev: string;
  ino: string;
}
export function registerRoot(input: string, stateDir: string): RootIdentity {
  const root = fs.realpathSync(input);
  const stat = fs.statSync(root, { bigint: true });
  const state = fs.realpathSync(stateDir);
  if (
    !stat.isDirectory() ||
    root === path.parse(root).root ||
    /[\u0000-\u001f]/.test(root) ||
    state === root ||
    state.startsWith(root + path.sep) ||
    root.startsWith(state + path.sep)
  )
    throw new AgentError("forbidden");
  return { path: root, dev: String(stat.dev), ino: String(stat.ino) };
}
export function validatePath(relative: string, rootAllowed = false) {
  if (rootAllowed && relative === "") return;
  if (
    !relative ||
    relative.length > 1000 ||
    /[\\\u0000-\u001f\u007f:%]/.test(relative) ||
    relative.startsWith("/") ||
    relative.split("/").some((p) => !p || p === "." || p === "..")
  )
    throw new AgentError("forbidden");
}
export function normalizeReadPath(relative: string, rootAllowed = false) {
  if (rootAllowed && ["", ".", "./", "/"].includes(relative)) return "";
  let normalized = relative;
  while (normalized.startsWith("./")) normalized = normalized.slice(2);
  if (rootAllowed && normalized.endsWith("/")) normalized = normalized.slice(0, -1);
  validatePath(normalized, rootAllowed);
  return normalized;
}
const denied = new Set([
  ".git",
  ".svn",
  ".ssh",
  ".aws",
  ".npmrc",
  ".netrc",
  ".pypirc",
  ".git-credentials",
  ".docker",
  ".kube",
  ".azure",
  ".gnupg",
  ".envrc",
  ".direnv",
  ".codex",
  ".agents",
  ".omnidesk",
  ".omnidesk-agent",
  "node_modules",
  ".next",
  "dist",
  "build",
  "coverage",
  "playwright-report",
  "test-results",
]);
function permitted(relative: string) {
  return relative
    .split("/")
    .every(
      (part) =>
        !denied.has(part.toLowerCase()) &&
        !/^\.env(?:\.|$)/i.test(part) &&
        !/\.(?:pem|key|p12|pfx|sqlite|db|log)$/i.test(part) &&
        !/(?:^|[._-])(?:credentials|secrets|id_rsa|id_ed25519)(?:$|[._-])/i.test(
          part,
        ),
    );
}
const helper = fileURLToPath(new URL("../reader", import.meta.url));
// Bounded dynamic matching avoids executing repository-supplied regular expressions.
function ignoreRule(pattern: string) {
  const anchored = pattern.startsWith("/");
  const tokens =
    pattern
      .replace(/^\//, "")
      .replace(/\/$/, "")
      .match(/\*\*|\*|[\s\S]/g) ?? [];
  return (relative: string) => {
    let positions = Array.from(
      { length: relative.length + 1 },
      (_, i) => i === 0 || (!anchored && relative[i - 1] === "/"),
    );
    for (const token of tokens) {
      const next = new Array<boolean>(relative.length + 1).fill(false);
      for (let i = 0; i <= relative.length; i++) {
        if (token === "*" || token === "**") {
          next[i] ||= positions[i];
          if (i < relative.length && (token === "**" || relative[i] !== "/"))
            next[i + 1] ||= next[i];
        } else if (i < relative.length && positions[i] && relative[i] === token)
          next[i + 1] = true;
      }
      positions = next;
    }
    return positions.some(
      (matched, i) => matched && (i === relative.length || relative[i] === "/"),
    );
  };
}
async function anchored(
  root: RootIdentity,
  operation: "read" | "list",
  relative: string,
  signal?: AbortSignal,
): Promise<Buffer> {
  signal?.throwIfAborted();
  return new Promise((resolve, reject) => {
    // Fixed, compiled, descriptor-relative helper; no model/user executable, shell,
    // command string, PATH lookup, project environment or extension code execution.
    const child = spawn(
      helper,
      [root.path, root.dev, root.ino, operation, relative],
      { shell: false, env: {}, stdio: ["ignore", "pipe", "ignore"] },
    );
    const chunks: Buffer[] = [];
    let size = 0;
    let failure: AgentError | undefined;
    const stop = () => child.kill("SIGKILL");
    signal?.addEventListener("abort", stop, { once: true });
    const timeout = setTimeout(() => {
      failure = new AgentError("limit_exceeded");
      stop();
    }, 3000);
    child.stdout.on("data", (data: Buffer) => {
      size += data.length;
      if (size > 1024 * 1024) {
        failure = new AgentError("limit_exceeded");
        stop();
      } else chunks.push(data);
    });
    child.on("error", () => {
      failure = new AgentError("unavailable");
    });
    child.on("close", (code) => {
      clearTimeout(timeout);
      signal?.removeEventListener("abort", stop);
      if (signal?.aborted) reject(new AgentError("unavailable"));
      else if (failure) reject(failure);
      else if (code !== 0) {
        const error = new AgentError(
          code === 11 ? "limit_exceeded" : "forbidden",
        );
        if (code === 13)
          Object.defineProperty(error, "missing", { value: true });
        reject(error);
      } else resolve(Buffer.concat(chunks));
    });
  });
}
export class WorkspaceFiles {
  constructor(readonly root: RootIdentity) {}
  private async ignored(signal?: AbortSignal) {
    try {
      const text = new TextDecoder("utf-8", { fatal: true }).decode(
        await anchored(this.root, "read", ".gitignore", signal),
      );
      const patterns = text
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter((s) => s && !s.startsWith("#") && !s.startsWith("!"));
      if (
        patterns.length > 300 ||
        patterns.some((s) => s.length > 512) ||
        patterns.join("").length > 8192
      )
        throw new AgentError("limit_exceeded");
      return patterns.map(ignoreRule);
    } catch (error) {
      if (error && typeof error === "object" && "missing" in error) return [];
      throw error;
    }
  }
  async tree(relative = "", signal?: AbortSignal, maxEntries = 500): Promise<TreeEntry[]> {
    // Inspection can use the native reader's full directory budget. Model/UI
    // listings retain their smaller default; this never changes reader policy.
    if (!Number.isSafeInteger(maxEntries) || maxEntries < 1 || maxEntries > 2000)
      throw new AgentError("invalid_request");
    relative = normalizeReadPath(relative, true);
    if (relative && !permitted(relative)) throw new AgentError("forbidden");
    const ignored = await this.ignored(signal);
    const raw = JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(
        await anchored(this.root, "list", relative, signal),
      ),
    ) as { name: string; kind: "file" | "directory" }[];
    const entries = raw
      .flatMap((entry) => {
        const child = relative ? relative + "/" + entry.name : entry.name;
        try {
          validatePath(child);
        } catch {
          return [];
        }
        return permitted(child) && !ignored.some((rule) => rule(child))
          ? [{ path: child, name: entry.name, kind: entry.kind }]
          : [];
      })
      .sort((a, b) =>
        a.kind === b.kind
          ? a.name.localeCompare(b.name)
          : a.kind === "directory"
            ? -1
            : 1,
      );
    if (entries.length > maxEntries) throw new AgentError("limit_exceeded");
    return entries;
  }
  async authorizeChange(relative: string, signal?: AbortSignal) {
    validatePath(relative);
    // Policy/instruction/config files can change authority and are excluded from mutations.
    if (
      /[\u202a-\u202e\u2066-\u2069]/.test(relative) ||
      !permitted(relative) ||
      relative
        .split("/")
        .some(
          (p) => p.startsWith(".") || /^(?:AGENTS|CLAUDE|GEMINI)\.md$/i.test(p),
        ) ||
      (await this.ignored(signal)).some((rule) => rule(relative))
    )
      throw new AgentError("forbidden");
  }
  async exactText(relative: string, signal?: AbortSignal) {
    await this.authorizeChange(relative, signal);
    const bytes = await anchored(this.root, "read", relative, signal);
    if (bytes.length > 32768) throw new AgentError("limit_exceeded");
    let content: string;
    try {
      content = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      throw new AgentError("forbidden");
    }
    if (content.includes("\0") || !bytes.equals(Buffer.from(content, "utf8")))
      throw new AgentError("forbidden");
    return content;
  }
  async read(relative: string, signal?: AbortSignal) {
    relative = normalizeReadPath(relative);
    if (
      !permitted(relative) ||
      (await this.ignored(signal)).some((rule) => rule(relative))
    )
      throw new AgentError("forbidden");
    const bytes = await anchored(this.root, "read", relative, signal);
    let content: string;
    try {
      content = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      throw new AgentError("forbidden");
    }
    if (content.includes("\0")) throw new AgentError("forbidden");
    return {
      path: relative,
      sha256: createHash("sha256").update(bytes).digest("hex"),
      content: content
        .replace(/\b(?:sk-|oma_)[A-Za-z0-9_-]{8,}\b/g, "[redacted]")
        .replace(/Bearer\s+[^\s"<>]+/gi, "Bearer [redacted]"),
    };
  }
  async *walk(signal?: AbortSignal) {
    const queue = [""];
    let total = 0;
    while (queue.length) {
      signal?.throwIfAborted();
      const entries = await this.tree(queue.shift()!, signal);
      for (const entry of entries) {
        if (++total > 500) throw new AgentError("limit_exceeded");
        yield entry;
        if (entry.kind === "directory") {
          if (entry.path.split("/").length >= 8)
            throw new AgentError("limit_exceeded");
          queue.push(entry.path);
        }
      }
    }
  }
  async search(query: string, signal?: AbortSignal) {
    if (!query || query.length > 120) throw new AgentError("invalid_request");
    const matches: { path: string; line: number; text: string }[] = [];
    let files = 0,
      characters = 0;
    for await (const entry of this.walk(signal)) {
      if (entry.kind !== "file") continue;
      if (++files > 100) break;
      try {
        const { content } = await this.read(entry.path, signal);
        characters += content.length;
        if (characters > 1024 * 1024) break;
        for (const [i, line] of content.split("\n").entries())
          if (line.toLowerCase().includes(query.toLowerCase())) {
            matches.push({
              path: entry.path,
              line: i + 1,
              text: line.slice(0, 300),
            });
            if (matches.length === 20) return { matches, truncated: true };
          }
      } catch (error) {
        if (signal?.aborted) throw error;
      }
    }
    return { matches, truncated: files > 100 || characters > 1024 * 1024 };
  }
}
