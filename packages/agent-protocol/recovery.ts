import { AgentError, id, record } from "./index.js";
export const CONTROL_LEASE_MS = 60000;
export const RECOVERY_LIMITS = {
  attempts: 3,
  requests: 6,
  tools: 12,
  outputCharacters: 64000,
  contextCharacters: 10000,
} as const;
export type RecoveryReason =
  | "ready"
  | "task_not_stopped"
  | "unsupported_mode"
  | "effectful_task"
  | "no_checkpoint"
  | "checkpoint_consumed"
  | "budget_exhausted"
  | "needs_reconciliation";
export interface RecoveryView {
  supported: boolean;
  reason: RecoveryReason;
  checkpointRevision: number;
  attempt: number;
  requestsUsed: number;
  toolsUsed: number;
  outputUsed: number;
  remainingAttempts: number;
  omittedObservations: number;
  truncated: boolean;
  needsReconciliation: boolean;
  nextTaskId?: string;
}
export function decodeRecovery(input: unknown): RecoveryView {
  const v = record(input);
  if (
    typeof v.supported !== "boolean" ||
    typeof v.needsReconciliation !== "boolean" ||
    typeof v.truncated !== "boolean" ||
    ![
      "ready",
      "task_not_stopped",
      "unsupported_mode",
      "effectful_task",
      "no_checkpoint",
      "checkpoint_consumed",
      "budget_exhausted",
      "needs_reconciliation",
    ].includes(String(v.reason)) ||
    ![
      v.checkpointRevision,
      v.attempt,
      v.requestsUsed,
      v.toolsUsed,
      v.outputUsed,
      v.remainingAttempts,
      v.omittedObservations,
    ].every((n) => Number.isSafeInteger(n) && Number(n) >= 0)
  )
    throw new AgentError("invalid_request");
  if (v.nextTaskId !== undefined) id(v.nextTaskId);
  return v as unknown as RecoveryView;
}
