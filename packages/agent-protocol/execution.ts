import { AgentError, exact, id, record, string } from "./index.js";
export const COMMANDS = {
  "node-test": ["/usr/local/bin/node", "--test"],
  "npm-test": ["/usr/local/bin/npm", "run", "test"],
  "npm-build": ["/usr/local/bin/npm", "run", "build"],
} as const;
export type CommandProfile = keyof typeof COMMANDS;
export const EXECUTION_LIMITS = {
  seconds: 60,
  cpus: 1,
  memoryMiB: 256,
  pids: 64,
  workspaceMiB: 64,
  outputCharacters: 32768,
  files: 128,
  sourceBytes: 1048576,
} as const;
export type ExecutionStatus =
  | "pending"
  | "rejected"
  | "running"
  | "completed"
  | "failed"
  | "cancelled"
  | "interrupted"
  | "expired";
export interface CommandSpec {
  id: string;
  taskId: string;
  workspaceId: string;
  profile: CommandProfile;
  image: string;
  snapshotDigest: string;
  fileCount: number;
  omittedCount: number;
  digest: string;
  createdAt: number;
  expiresAt: number;
  status: ExecutionStatus;
  output: string;
  exitCode: number | null;
  truncated: boolean;
  artifactProposalIds: string[];
}
export interface ExecutionDecision {
  executionId: string;
  digest: string;
  expectedControlRevision: number;
  decision: "approve" | "reject" | "cancel";
}
export function decodeExecutionDecision(input: unknown): ExecutionDecision {
  const v = record(input);
  exact(v, ["executionId", "digest", "expectedControlRevision", "decision"]);
  id(v.executionId);
  if (
    !/^[a-f0-9]{64}$/.test(string(v.digest, 64)) ||
    !Number.isSafeInteger(v.expectedControlRevision) ||
    Number(v.expectedControlRevision) < 0 ||
    !["approve", "reject", "cancel"].includes(String(v.decision))
  )
    throw new AgentError("invalid_request");
  return v as unknown as ExecutionDecision;
}
export function decodeExecution(input: unknown): CommandSpec {
  const v = record(input);
  id(v.id);
  id(v.taskId);
  id(v.workspaceId);
  if (
    !Object.hasOwn(COMMANDS, String(v.profile)) ||
    typeof v.image !== "string" ||
    !/^sha256:[a-f0-9]{64}$/.test(v.image) ||
    ![
      "pending",
      "rejected",
      "running",
      "completed",
      "failed",
      "cancelled",
      "interrupted",
      "expired",
    ].includes(String(v.status)) ||
    ![v.createdAt, v.expiresAt, v.fileCount, v.omittedCount].every(
      (n) => Number.isSafeInteger(n) && Number(n) >= 0,
    ) ||
    typeof v.output !== "string" ||
    v.output.length > 32768 ||
    typeof v.truncated !== "boolean" ||
    !(
      v.exitCode === null ||
      (Number.isInteger(v.exitCode) &&
        Number(v.exitCode) >= 0 &&
        Number(v.exitCode) <= 255)
    ) ||
    !Array.isArray(v.artifactProposalIds) ||
    v.artifactProposalIds.length > 8
  )
    throw new AgentError("invalid_request");
  for (const value of [v.digest, v.snapshotDigest])
    if (typeof value !== "string" || !/^[a-f0-9]{64}$/.test(value))
      throw new AgentError("invalid_request");
  v.artifactProposalIds.forEach(id);
  return v as unknown as CommandSpec;
}
