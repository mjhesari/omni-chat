import { AgentError, exact, id, record, string } from "./index.js";
export type ChangeOperation = "create" | "modify" | "delete";
export type ChangeStatus =
  | "pending"
  | "rejected"
  | "applying"
  | "applied"
  | "conflict"
  | "interrupted"
  | "expired";
export interface ChangeProposal {
  id: string;
  taskId: string;
  workspaceId: string;
  path: string;
  operation: ChangeOperation;
  before: string | null;
  after: string | null;
  beforeHash: string | null;
  afterHash: string | null;
  digest: string;
  controlRevision: number;
  profileRevision: string;
  policy: string;
  createdAt: number;
  expiresAt: number;
  status: ChangeStatus;
}
export interface ChangeDecision {
  proposalId: string;
  digest: string;
  expectedControlRevision: number;
  decision: "approve" | "reject";
  confirmDelete: boolean;
}
export function decodeDecision(input: unknown): ChangeDecision {
  const v = record(input);
  exact(v, [
    "proposalId",
    "digest",
    "expectedControlRevision",
    "decision",
    "confirmDelete",
  ]);
  id(v.proposalId);
  if (
    !/^[a-f0-9]{64}$/.test(string(v.digest, 64)) ||
    !Number.isSafeInteger(v.expectedControlRevision) ||
    Number(v.expectedControlRevision) < 0 ||
    !["approve", "reject"].includes(String(v.decision)) ||
    typeof v.confirmDelete !== "boolean"
  )
    throw new AgentError("invalid_request");
  return v as unknown as ChangeDecision;
}
export function decodeProposal(input: unknown): ChangeProposal {
  const v = record(input);
  id(v.id);
  id(v.taskId);
  id(v.workspaceId);
  id(v.profileRevision);
  string(v.path, 1000);
  string(v.policy, 100);
  if (
    !["create", "modify", "delete"].includes(String(v.operation)) ||
    ![
      "pending",
      "rejected",
      "applying",
      "applied",
      "conflict",
      "interrupted",
      "expired",
    ].includes(String(v.status)) ||
    !Number.isSafeInteger(v.controlRevision) ||
    Number(v.controlRevision) < 0 ||
    !Number.isSafeInteger(v.createdAt) ||
    !Number.isSafeInteger(v.expiresAt) ||
    typeof v.digest !== "string" ||
    !/^[a-f0-9]{64}$/.test(v.digest)
  )
    throw new AgentError("invalid_request");
  for (const key of ["before", "after"])
    if (
      v[key] !== null &&
      (typeof v[key] !== "string" || (v[key] as string).length > 32768)
    )
      throw new AgentError("invalid_request");
  for (const key of ["beforeHash", "afterHash"])
    if (
      v[key] !== null &&
      (typeof v[key] !== "string" || !/^[a-f0-9]{64}$/.test(v[key] as string))
    )
      throw new AgentError("invalid_request");
  if (
    (v.operation === "create" &&
      (v.before !== null || typeof v.after !== "string")) ||
    (v.operation === "modify" &&
      (typeof v.before !== "string" || typeof v.after !== "string")) ||
    (v.operation === "delete" &&
      (typeof v.before !== "string" || v.after !== null))
  )
    throw new AgentError("invalid_request");
  return v as unknown as ChangeProposal;
}
// Exact, bounded full-image diff. Common edges stay as context; changed middles
// are rendered as remove/add blocks (valid but not a minimal edit-distance diff).
export function changeDiff(
  before: string | null,
  after: string | null,
): string {
  const a = before === null ? [] : before.split("\n"),
    b = after === null ? [] : after.split("\n");
  let start = 0,
    end = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  while (
    end < a.length - start &&
    end < b.length - start &&
    a[a.length - end - 1] === b[b.length - end - 1]
  )
    end++;
  return [
    "--- before",
    "+++ after",
    ...a.slice(0, start).map((l) => " " + l),
    ...a.slice(start, a.length - end).map((l) => "-" + l),
    ...b.slice(start, b.length - end).map((l) => "+" + l),
    ...(end ? a.slice(a.length - end) : []).map((l) => " " + l),
  ].join("\n");
}
