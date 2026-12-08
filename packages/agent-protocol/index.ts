export const PROTOCOL = "omnidesk.agent/1" as const;
export type AgentCode =
  | "invalid_request"
  | "unauthorized"
  | "forbidden"
  | "conflict"
  | "busy"
  | "limit_exceeded"
  | "unavailable";
export class AgentError extends Error {
  constructor(public code: AgentCode) {
    super(code);
    this.name = "AgentError";
  }
}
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
export type TaskStatus =
  "queued" | "running" | "completed" | "cancelled" | "interrupted" | "failed";
export interface WorkspaceView {
  id: string;
  name: string;
  readOnly: true;
}
export interface TreeEntry {
  path: string;
  name: string;
  kind: "directory" | "file";
}
export interface TaskSnapshot {
  taskId: string;
  workspaceId: string;
  status: TaskStatus;
  revision: number;
  latestSeq: number;
  entryCount: number;
  mode: "inspect";
}
export interface AgentCommand {
  protocol: typeof PROTOCOL;
  commandId: string;
  workspaceId: string;
  body:
    | { type: "task.start"; mode: "inspect" }
    | { type: "task.cancel"; taskId: string };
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
    | { type: "task.completed"; entryCount: number };
}
export function decodeCommand(input: unknown): AgentCommand {
  const v = record(input);
  exact(v, ["protocol", "commandId", "workspaceId", "body"]);
  if (v.protocol !== PROTOCOL) throw new AgentError("invalid_request");
  const body = record(v.body);
  if (body.type === "task.start") {
    exact(body, ["type", "mode"]);
    if (body.mode !== "inspect") throw new AgentError("invalid_request");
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
    v.mode !== "inspect" ||
    ![v.revision, v.latestSeq, v.entryCount].every(
      (n) => Number.isSafeInteger(n) && Number(n) >= 0,
    )
  )
    throw new AgentError("invalid_request");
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
