export const PROTOCOL = "omnidesk.agent/1" as const;
export type AgentCode =
  | "invalid_request"
  | "unauthorized"
  | "forbidden"
  | "conflict"
  | "busy"
  | "limit_exceeded"
  | "model_unverified"
  | "gateway_error"
  | "invalid_model_response"
  | "context_limit"
  | "unavailable";
export class AgentError extends Error {
  constructor(public code: AgentCode) {
    super(code);
    this.name = "AgentError";
  }
}
export const ERROR_STATUS: Record<AgentCode, number> = {
  invalid_request: 400,
  unauthorized: 401,
  forbidden: 403,
  conflict: 409,
  busy: 409,
  limit_exceeded: 413,
  unavailable: 503,
  model_unverified: 409,
  gateway_error: 503,
  invalid_model_response: 502,
  context_limit: 413,
};
export function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new AgentError("invalid_request");
  return value as Record<string, unknown>;
}
export function exact(value: Record<string, unknown>, keys: string[]) {
  if (Object.keys(value).some((key) => !keys.includes(key)))
    throw new AgentError("invalid_request");
}
export function string(value: unknown, max = 200): string {
  if (
    typeof value !== "string" ||
    !value ||
    value.length > max ||
    /[\u0000-\u001f\u007f]/.test(value)
  )
    throw new AgentError("invalid_request");
  return value;
}
export function id(value: unknown): string {
  const text = string(value, 36);
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      text,
    )
  )
    throw new AgentError("invalid_request");
  return text;
}
export function text(value: unknown, max: number): string {
  if (
    typeof value !== "string" ||
    !value.trim() ||
    value.length > max ||
    /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)
  )
    throw new AgentError("invalid_request");
  return value;
}
export type TaskStatus =
  "queued" | "running" | "completed" | "cancelled" | "interrupted" | "failed";
export interface WorkspaceView {
  id: string;
  name: string;
  readOnly: true;
  rootPath?: string;
  repository?: string;
  branch?: string;
}
export interface AgentModelOption {
  id: string;
  kind: "model" | "combo";
  provider: string;
  status: "unknown" | "verified" | "unsupported" | "combo_blocked";
  testedAt?: string;
  source?: "public" | "operator";
}
export interface GatewayView {
  configured: boolean;
  revision?: string;
  contextCharacters?: number;
  maxOutputTokens?: number;
  targets: AgentModelOption[];
}
export interface TreeEntry {
  path: string;
  name: string;
  kind: "directory" | "file";
}
export interface ContextReference {
  path: string;
  sha256: string;
  startLine: number;
  endLine: number;
}
export function decodeContextReferences(value: unknown): ContextReference[] {
  if (!Array.isArray(value) || value.length > 5)
    throw new AgentError("invalid_request");
  return value.map((item) => {
    const v = record(item);
    exact(v, ["path", "sha256", "startLine", "endLine"]);
    const path = string(v.path, 1000);
    if (
      /[\\\u0000-\u001f\u007f:%]/.test(path) ||
      path.startsWith("/") ||
      path.split("/").some((part) => !part || part === "." || part === "..") ||
      typeof v.sha256 !== "string" ||
      !/^[a-f0-9]{64}$/.test(v.sha256) ||
      !Number.isSafeInteger(v.startLine) ||
      !Number.isSafeInteger(v.endLine) ||
      Number(v.startLine) < 1 ||
      Number(v.endLine) > 1000000 ||
      Number(v.endLine) < Number(v.startLine) ||
      Number(v.endLine) - Number(v.startLine) >= 200
    )
      throw new AgentError("invalid_request");
    return {
      path,
      sha256: v.sha256,
      startLine: Number(v.startLine),
      endLine: Number(v.endLine),
    };
  });
}
export type InspectionLimit = "entries" | "directories" | "depth" | "time";
export interface InspectionSummary {
  entryCount: number;
  files: number;
  directories: number;
  visitedDirectories: number;
  truncated: boolean;
  limits: InspectionLimit[];
  skippedDirectories: number;
  skipped: { path: string; code: AgentCode }[];
}
export function decodeInspectionSummary(input: unknown): InspectionSummary {
  const value = record(input);
  for (const key of ["entryCount", "files", "directories", "visitedDirectories", "skippedDirectories"])
    if (!Number.isSafeInteger(value[key]) || Number(value[key]) < 0) throw new AgentError("invalid_request");
  if (Number(value.files) + Number(value.directories) !== value.entryCount || typeof value.truncated !== "boolean" ||
    !Array.isArray(value.limits) || value.limits.length > 4 || value.limits.some((limit) => !["entries", "directories", "depth", "time"].includes(String(limit))) ||
    !Array.isArray(value.skipped) || value.skipped.length > 20 || value.skipped.length > Number(value.skippedDirectories))
    throw new AgentError("invalid_request");
  for (const item of value.skipped) {
    const skipped = record(item);
    string(skipped.path, 1000);
    if (typeof skipped.code !== "string" || !Object.hasOwn(ERROR_STATUS, skipped.code)) throw new AgentError("invalid_request");
  }
  if (!value.truncated && (value.limits.length || value.skippedDirectories)) throw new AgentError("invalid_request");
  return value as unknown as InspectionSummary;
}
export interface TaskSnapshot {
  taskId: string;
  workspaceId: string;
  status: TaskStatus;
  revision: number;
  latestSeq: number;
  entryCount: number;
  inspection?: InspectionSummary;
  mode: "inspect" | "read";
  controlRevision?: number;
  canControl?: boolean;
  leaseExpiresAt?: number;
  attempt?: number;
  resumedFrom?: string;
  allowChangeProposals?: boolean;
  allowCommandProposals?: boolean;
  contextRefs?: ContextReference[];
  modelId?: string;
  profileRevision?: string;
  prompt?: string;
  previousTaskId?: string;
  answer?: string;
}
export interface AgentCommand {
  protocol: typeof PROTOCOL;
  commandId: string;
  workspaceId: string;
  body:
    | { type: "task.start"; mode: "inspect" }
    | {
        type: "task.start";
        mode: "read";
        modelId: string;
        profileRevision: string;
        prompt: string;
        previousTaskId?: string;
        allowWorkspaceContext: true;
        contextRefs?: ContextReference[];
        allowChangeProposals?: boolean;
        allowCommandProposals?: boolean;
      }
    | {
        type: "task.renew-control";
        taskId: string;
        expectedControlRevision: number;
      }
    | {
        type: "task.resume";
        taskId: string;
        checkpointRevision: number;
        expectedControlRevision: number;
        allowWorkspaceContext: true;
      }
    | { type: "task.cancel"; taskId: string }
    | {
        type: "task.acquire-control";
        taskId: string;
        expectedControlRevision: number;
      };
}
export interface CommandReceipt {
  commandId: string;
  taskId: string;
  taskRevision: number;
  accepted: true;
}
export interface AgentEvent {
  protocol: typeof PROTOCOL;
  taskId: string;
  workspaceId: string;
  seq: number;
  at: string;
  body:
    | { type: "task.status"; status: TaskStatus }
    | { type: "inspection.progress"; entryCount: number }
    | { type: "task.completed"; entryCount: number; inspection?: InspectionSummary }
    | { type: "assistant.delta"; text: string }
    | { type: "tool.started"; callId: string; name: string }
    | { type: "tool.completed"; callId: string; name: string; ok: boolean }
    | { type: "task.error"; code: AgentCode }
    | { type: "task.control"; controlRevision: number }
    | { type: "change.proposed" | "change.resolved"; proposalId: string }
    | { type: "execution.updated"; executionId: string }
    | { type: "task.checkpoint"; checkpointRevision: number }
    | { type: "task.resumed"; nextTaskId: string };
}
export function decodeCommand(input: unknown): AgentCommand {
  const v = record(input);
  exact(v, ["protocol", "commandId", "workspaceId", "body"]);
  if (v.protocol !== PROTOCOL) throw new AgentError("invalid_request");
  const body = record(v.body);
  if (body.type === "task.start") {
    if (body.mode === "inspect") exact(body, ["type", "mode"]);
    else if (body.mode === "read") {
      exact(body, [
        "type",
        "mode",
        "modelId",
        "profileRevision",
        "prompt",
        "previousTaskId",
        "allowWorkspaceContext",
        "contextRefs",
        "allowChangeProposals",
        "allowCommandProposals",
      ]);
      if (
        body.allowChangeProposals !== undefined &&
        typeof body.allowChangeProposals !== "boolean"
      )
        throw new AgentError("invalid_request");
      if (
        body.allowCommandProposals !== undefined &&
        typeof body.allowCommandProposals !== "boolean"
      )
        throw new AgentError("invalid_request");
      string(body.modelId, 500);
      id(body.profileRevision);
      text(body.prompt, 4000);
      if (body.previousTaskId !== undefined) id(body.previousTaskId);
      if (body.contextRefs !== undefined)
        decodeContextReferences(body.contextRefs);
      if (body.allowWorkspaceContext !== true)
        throw new AgentError("forbidden");
    } else throw new AgentError("invalid_request");
  } else if (body.type === "task.resume") {
    exact(body, [
      "type",
      "taskId",
      "checkpointRevision",
      "expectedControlRevision",
      "allowWorkspaceContext",
    ]);
    id(body.taskId);
    if (
      body.allowWorkspaceContext !== true ||
      !Number.isSafeInteger(body.checkpointRevision) ||
      Number(body.checkpointRevision) < 1 ||
      !Number.isSafeInteger(body.expectedControlRevision) ||
      Number(body.expectedControlRevision) < 0
    )
      throw new AgentError("invalid_request");
  } else if (
    body.type === "task.acquire-control" ||
    body.type === "task.renew-control"
  ) {
    exact(body, ["type", "taskId", "expectedControlRevision"]);
    id(body.taskId);
    if (
      !Number.isSafeInteger(body.expectedControlRevision) ||
      Number(body.expectedControlRevision) < 0
    )
      throw new AgentError("invalid_request");
  } else if (body.type === "task.cancel") {
    exact(body, ["type", "taskId"]);
    id(body.taskId);
  } else throw new AgentError("invalid_request");
  id(v.commandId);
  id(v.workspaceId);
  return v as unknown as AgentCommand;
}
export function decodeSnapshot(input: unknown): TaskSnapshot {
  const v = record(input);
  id(v.taskId);
  id(v.workspaceId);
  if (
    ![
      "queued",
      "running",
      "completed",
      "cancelled",
      "interrupted",
      "failed",
    ].includes(String(v.status)) ||
    !["inspect", "read"].includes(String(v.mode)) ||
    ![v.revision, v.latestSeq, v.entryCount].every(
      (n) => Number.isSafeInteger(n) && Number(n) >= 0,
    )
  )
    throw new AgentError("invalid_request");
  if (
    v.controlRevision !== undefined &&
    (!Number.isSafeInteger(v.controlRevision) || Number(v.controlRevision) < 0)
  )
    throw new AgentError("invalid_request");
  if (v.resumedFrom !== undefined) id(v.resumedFrom);
  if (v.previousTaskId !== undefined) id(v.previousTaskId);
  for (const n of [v.leaseExpiresAt, v.attempt])
    if (n !== undefined && (!Number.isSafeInteger(n) || Number(n) < 0))
      throw new AgentError("invalid_request");
  if (v.canControl !== undefined && typeof v.canControl !== "boolean")
    throw new AgentError("invalid_request");
  if (
    v.allowChangeProposals !== undefined &&
    typeof v.allowChangeProposals !== "boolean"
  )
    throw new AgentError("invalid_request");
  if (
    v.allowCommandProposals !== undefined &&
    typeof v.allowCommandProposals !== "boolean"
  )
    throw new AgentError("invalid_request");
  if (v.contextRefs !== undefined) decodeContextReferences(v.contextRefs);
  if (v.inspection !== undefined) {
    const inspection = decodeInspectionSummary(v.inspection);
    if (v.mode !== "inspect" || inspection.entryCount !== v.entryCount) throw new AgentError("invalid_request");
  }
  if (v.mode === "read") {
    string(v.modelId, 500);
    id(v.profileRevision);
    text(v.prompt, 4000);
    if (typeof v.answer !== "string" || v.answer.length > 64000)
      throw new AgentError("invalid_request");
  }
  return v as unknown as TaskSnapshot;
}
export function decodeEvent(input: unknown): AgentEvent {
  const v = record(input);
  const b = record(v.body);
  id(v.taskId);
  id(v.workspaceId);
  string(v.at, 64);
  if (
    v.protocol !== PROTOCOL ||
    !Number.isSafeInteger(v.seq) ||
    Number(v.seq) < 1 ||
    !Number.isFinite(Date.parse(String(v.at)))
  )
    throw new AgentError("invalid_request");
  if (b.type === "task.status") {
    if (
      ![
        "queued",
        "running",
        "completed",
        "cancelled",
        "interrupted",
        "failed",
      ].includes(String(b.status))
    )
      throw new AgentError("invalid_request");
  } else if (b.type === "inspection.progress" || b.type === "task.completed") {
    if (!Number.isSafeInteger(b.entryCount) || Number(b.entryCount) < 0)
      throw new AgentError("invalid_request");
    if (b.type === "task.completed" && b.inspection !== undefined && decodeInspectionSummary(b.inspection).entryCount !== b.entryCount)
      throw new AgentError("invalid_request");
  } else if (b.type === "assistant.delta") {
    if (typeof b.text !== "string" || !b.text.length || b.text.length > 64000)
      throw new AgentError("invalid_request");
  } else if (b.type === "tool.started" || b.type === "tool.completed") {
    string(b.callId, 128);
    if (
      ![
        "workspace_list",
        "workspace_read",
        "workspace_search",
        "workspace_propose",
        "command_propose",
      ].includes(String(b.name)) ||
      (b.type === "tool.completed" && typeof b.ok !== "boolean")
    )
      throw new AgentError("invalid_request");
  } else if (b.type === "change.proposed" || b.type === "change.resolved") {
    id(b.proposalId);
  } else if (b.type === "task.checkpoint") {
    if (
      !Number.isSafeInteger(b.checkpointRevision) ||
      Number(b.checkpointRevision) < 1
    )
      throw new AgentError("invalid_request");
  } else if (b.type === "task.resumed") {
    id(b.nextTaskId);
  } else if (b.type === "execution.updated") {
    id(b.executionId);
  } else if (b.type === "task.control") {
    if (
      !Number.isSafeInteger(b.controlRevision) ||
      Number(b.controlRevision) < 1
    )
      throw new AgentError("invalid_request");
  } else if (b.type === "task.error") {
    if (
      ![
        "invalid_request",
        "forbidden",
        "unavailable",
        "gateway_error",
        "model_unverified",
        "invalid_model_response",
        "context_limit",
        "limit_exceeded",
        "conflict",
      ].includes(String(b.code))
    )
      throw new AgentError("invalid_request");
  } else throw new AgentError("invalid_request");
  return v as unknown as AgentEvent;
}
// Native adapter signing inputs. Main protocol remains free of Node/browser APIs.
export function channelRequestText(
  nonce: string,
  method: string,
  path: string,
  authorization: string,
  bodyDigest: string,
) {
  return JSON.stringify([
    "request",
    nonce,
    method,
    path,
    authorization,
    bodyDigest,
  ]);
}
export function channelResponseText(
  nonce: string,
  method: string,
  path: string,
  status: number,
) {
  return JSON.stringify(["response", nonce, method, path, status]);
}

export * from "./changes.js";

export * from "./execution.js";

export * from "./recovery.js";
