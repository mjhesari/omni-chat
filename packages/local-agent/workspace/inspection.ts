import { AgentError, type InspectionLimit, type InspectionSummary } from "@omnidesk/agent-protocol";
import type { WorkspaceFiles } from "./files.js";

export const INSPECTION_LIMITS = {
  maxEntries: 10000,
  maxDirectories: 1000,
  maxDepth: 12,
  maxDurationMs: 20000,
} as const;

type Options = Partial<{ [K in keyof typeof INSPECTION_LIMITS]: number }> & { now?: () => number };
export async function inspectWorkspace(
  files: Pick<WorkspaceFiles, "tree">,
  signal: AbortSignal,
  onProgress: (entryCount: number) => void = () => {},
  options: Options = {},
): Promise<InspectionSummary> {
  const budget = {
    maxEntries: options.maxEntries ?? INSPECTION_LIMITS.maxEntries,
    maxDirectories: options.maxDirectories ?? INSPECTION_LIMITS.maxDirectories,
    maxDepth: options.maxDepth ?? INSPECTION_LIMITS.maxDepth,
    maxDurationMs: options.maxDurationMs ?? INSPECTION_LIMITS.maxDurationMs,
  };
  for (const name of Object.keys(INSPECTION_LIMITS) as (keyof typeof INSPECTION_LIMITS)[])
    if (!Number.isSafeInteger(budget[name]) || budget[name] < 1 || budget[name] > INSPECTION_LIMITS[name])
      throw new AgentError("invalid_request");
  const now = options.now ?? Date.now;
  const started = now();
  const queue = [""];
  const result: InspectionSummary = {
    entryCount: 0, files: 0, directories: 0, visitedDirectories: 0,
    truncated: false, limits: [], skippedDirectories: 0, skipped: [],
  };
  function limit(reason: InspectionLimit) {
    result.truncated = true;
    if (!result.limits.includes(reason)) result.limits.push(reason);
  }
  function skip(relative: string, code: InspectionSummary["skipped"][number]["code"]) {
    result.truncated = true;
    result.skippedDirectories++;
    if (result.skipped.length < 20) result.skipped.push({ path: relative || ".", code });
  }
  function stop(reason: InspectionLimit, partialDirectory?: string) {
    limit(reason);
    if (partialDirectory !== undefined) skip(partialDirectory, "limit_exceeded");
    for (const relative of queue) skip(relative, "limit_exceeded");
    return result;
  }
  while (queue.length) {
    signal.throwIfAborted();
    if (now() - started >= budget.maxDurationMs) return stop("time");
    if (result.entryCount >= budget.maxEntries) return stop("entries");
    if (result.visitedDirectories >= budget.maxDirectories) return stop("directories");
    const relative = queue.shift()!;
    result.visitedDirectories++;
    let entries;
    try { entries = await files.tree(relative, signal, 2000); }
    catch (error) {
      signal.throwIfAborted();
      if (error instanceof AgentError && error.code === "limit_exceeded") limit("entries");
      else if (!relative) throw error;
      skip(relative, error instanceof AgentError ? error.code : "unavailable");
      continue;
    }
    signal.throwIfAborted();
    for (const entry of entries) {
      signal.throwIfAborted();
      if (now() - started >= budget.maxDurationMs) return stop("time", relative);
      if (result.entryCount >= budget.maxEntries) return stop("entries", relative);
      result.entryCount++;
      if (entry.kind === "file") result.files++;
      else {
        result.directories++;
        if (entry.path.split("/").length >= budget.maxDepth) {
          limit("depth"); skip(entry.path, "limit_exceeded");
        } else queue.push(entry.path);
      }
      if (result.entryCount % 50 === 0) onProgress(result.entryCount);
    }
  }
  return result;
}
