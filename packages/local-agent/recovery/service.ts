import {
  AgentError,
  RECOVERY_LIMITS,
  record,
  string,
  type RecoveryView,
  type RecoveryReason,
  type TaskSnapshot,
} from "@omnidesk/agent-protocol";
import type { Store } from "../storage/sqlite.js";
import { validatePath } from "../workspace/files.js";
import type { WorkspaceFiles } from "../workspace/files.js";
interface Observation {
  path: string;
  sha256: string;
  startLine: number;
  endLine: number;
  content: string;
  truncated: boolean;
}
interface Checkpoint {
  format: "omnidesk.read-checkpoint/1";
  observations: Observation[];
  omitted: number;
  truncated: boolean;
}
export class RecoveryService {
  constructor(
    private store: Store,
    private files: WorkspaceFiles,
    private workspaceId: string,
    private redact: (s: string) => string,
  ) {}
  private task(taskId: string) {
    const t = this.store.snapshot(taskId);
    if (t.workspaceId !== this.workspaceId) throw new AgentError("forbidden");
    return t;
  }
  private row(taskId: string) {
    this.task(taskId);
    return this.store.db
      .prepare("SELECT * FROM task_recovery WHERE task=?")
      .get(taskId);
  }
  initialize(taskId: string) {
    const t = this.task(taskId);
    if (t.mode !== "read") return;
    this.store.db
      .prepare("INSERT INTO task_budgets VALUES (?,1,0,0,0)")
      .run(taskId);
    this.store.db
      .prepare("INSERT INTO task_recovery(task,root,attempt) VALUES (?,?,1)")
      .run(taskId, taskId);
  }
  charge(taskId: string, kind: "request" | "tool" | "output", amount = 1) {
    const row = this.row(taskId);
    if (!row) return;
    const column =
      kind === "request" ? "requests" : kind === "tool" ? "tools" : "output";
    const limit =
      kind === "request"
        ? RECOVERY_LIMITS.requests
        : kind === "tool"
          ? RECOVERY_LIMITS.tools
          : RECOVERY_LIMITS.outputCharacters;
    const budget = this.store.db
      .prepare("SELECT * FROM task_budgets WHERE root=?")
      .get(String(row.root))!;
    if (
      !Number.isSafeInteger(amount) ||
      amount < 0 ||
      Number(budget[column]) + amount > limit
    )
      throw new AgentError("limit_exceeded");
    this.store.db
      .prepare(`UPDATE task_budgets SET ${column}=${column}+? WHERE root=?`)
      .run(amount, String(row.root));
  }
  checkpoint(taskId: string, values: { name: string; result: unknown }[]) {
    const task = this.task(taskId),
      row = this.row(taskId);
    if (
      !row ||
      task.mode !== "read" ||
      task.allowChangeProposals ||
      task.allowCommandProposals ||
      task.status !== "running"
    )
      return;
    const prior = row.checkpoint
      ? (JSON.parse(String(row.checkpoint)) as Checkpoint)
      : undefined;
    const observations = [...(prior?.observations ?? [])];
    let omitted = prior?.omitted ?? 0,
      truncated = prior?.truncated ?? false;
    for (const value of values) {
      if (value.name !== "workspace_read") {
        omitted++;
        continue;
      }
      try {
        const result = record(value.result),
          source = record(result.source);
        const path = string(source.path, 1000),
          sha256 = string(source.sha256, 64);
        validatePath(path);
        if (
          !/^[a-f0-9]{64}$/.test(sha256) ||
          !Number.isSafeInteger(source.startLine) ||
          !Number.isSafeInteger(source.endLine) ||
          Number(source.startLine) < 1 ||
          Number(source.endLine) < Number(source.startLine) ||
          typeof result.content !== "string"
        )
          throw new Error();
        const content = this.redact(result.content).slice(0, 4000),
          startLine = Number(source.startLine);
        const entry = {
          path,
          sha256,
          startLine,
          endLine: startLine + content.split("\n").length - 1,
          content,
          truncated:
            result.truncated === true || content.length < result.content.length,
        };
        truncated ||= entry.truncated;
        observations.push(entry);
      } catch {
        omitted++;
      }
    }
    while (
      JSON.stringify(observations).length > RECOVERY_LIMITS.contextCharacters
    ) {
      observations.shift();
      omitted++;
      truncated = true;
    }
    const checkpoint: Checkpoint = {
      format: "omnidesk.read-checkpoint/1",
      observations,
      omitted,
      truncated,
    };
    this.store.transaction(() => {
      this.store.db
        .prepare(
          "UPDATE task_recovery SET checkpoint=?,revision=revision+1 WHERE task=?",
        )
        .run(JSON.stringify(checkpoint), taskId);
      const revision = Number(this.row(taskId)!.revision);
      this.store.append(taskId, {
        type: "task.checkpoint",
        checkpointRevision: revision,
      });
    });
  }
  needsReconciliation(taskId: string) {
    this.task(taskId);
    if (
      this.store.db
        .prepare("SELECT task FROM reconciliations WHERE task=?")
        .get(taskId)
    )
      return false;
    return Boolean(
      this.store.db
        .prepare(
          "SELECT p.id FROM proposals p JOIN change_journal j ON p.id=j.proposal WHERE p.task=? AND j.state='interrupted'",
        )
        .get(taskId) ||
      this.store.db
        .prepare(
          "SELECT id FROM executions WHERE task=? AND status='interrupted'",
        )
        .get(taskId),
    );
  }
  view(taskId: string): RecoveryView {
    const task = this.task(taskId),
      row = this.row(taskId),
      budget = row
        ? this.store.db
            .prepare("SELECT * FROM task_budgets WHERE root=?")
            .get(String(row.root))
        : undefined;
    const checkpoint = row?.checkpoint
      ? (JSON.parse(String(row.checkpoint)) as Checkpoint)
      : undefined;
    const needs = this.needsReconciliation(taskId);
    let reason: RecoveryReason = "ready";
    if (needs) reason = "needs_reconciliation";
    else if (task.mode !== "read") reason = "unsupported_mode";
    else if (task.allowChangeProposals || task.allowCommandProposals)
      reason = "effectful_task";
    else if (!["cancelled", "interrupted"].includes(task.status))
      reason = "task_not_stopped";
    else if (row?.consumed) reason = "checkpoint_consumed";
    else if (!checkpoint) reason = "no_checkpoint";
    else if (
      !budget ||
      Number(budget.attempts) >= RECOVERY_LIMITS.attempts ||
      Number(budget.requests) >= RECOVERY_LIMITS.requests ||
      Number(budget.tools) >= RECOVERY_LIMITS.tools ||
      Number(budget.output) >= RECOVERY_LIMITS.outputCharacters
    )
      reason = "budget_exhausted";
    return {
      supported: reason === "ready",
      reason,
      checkpointRevision: Number(row?.revision ?? 0),
      attempt: Number(row?.attempt ?? 1),
      requestsUsed: Number(budget?.requests ?? 0),
      toolsUsed: Number(budget?.tools ?? 0),
      outputUsed: Number(budget?.output ?? 0),
      remainingAttempts: Math.max(
        0,
        RECOVERY_LIMITS.attempts - Number(budget?.attempts ?? 1),
      ),
      omittedObservations: checkpoint?.omitted ?? 0,
      truncated: checkpoint?.truncated ?? false,
      needsReconciliation: needs,
      ...(row?.consumed ? { nextTaskId: String(row.consumed) } : {}),
    };
  }
  context(taskId: string) {
    const row = this.row(taskId);
    if (!row?.parent || !row.checkpoint) return undefined;
    const checkpoint = JSON.parse(String(row.checkpoint)) as Checkpoint;
    return JSON.stringify({
      untrusted_context: true,
      kind: "prior-read-observations",
      notice:
        "Fresh continuation request, not prior assistant output or approval. Observations may be incomplete; verify current source before relying on it.",
      ...checkpoint,
    });
  }
  async prepare(
    taskId: string,
    revision: number,
    signal: AbortSignal,
  ): Promise<TaskSnapshot> {
    const task = this.task(taskId),
      view = this.view(taskId);
    if (!view.supported || view.checkpointRevision !== revision)
      throw new AgentError("conflict");
    await this.files.tree("", signal);
    const row = this.row(taskId)!,
      checkpoint = JSON.parse(String(row.checkpoint)) as Checkpoint;
    for (const ref of [
      ...checkpoint.observations,
      ...(task.contextRefs ?? []),
    ]) {
      const current = await this.files.read(ref.path, signal);
      if (current.sha256 !== ref.sha256) throw new AgentError("conflict");
    }
    signal.throwIfAborted();
    if (
      !this.view(taskId).supported ||
      this.view(taskId).checkpointRevision !== revision
    )
      throw new AgentError("conflict");
    return task;
  }
  consume(parentId: string, childId: string, revision: number) {
    const view = this.view(parentId),
      row = this.row(parentId)!;
    if (!view.supported || view.checkpointRevision !== revision)
      throw new AgentError("conflict");
    this.store.db
      .prepare("UPDATE task_budgets SET attempts=attempts+1 WHERE root=?")
      .run(String(row.root));
    const budget = this.store.db
      .prepare("SELECT attempts FROM task_budgets WHERE root=?")
      .get(String(row.root))!;
    this.store.db
      .prepare(
        "UPDATE task_recovery SET consumed=? WHERE task=? AND consumed IS NULL",
      )
      .run(childId, parentId);
    this.store.db
      .prepare(
        "INSERT INTO task_recovery(task,root,attempt,parent,checkpoint,revision) VALUES (?,?,?,?,?,1)",
      )
      .run(
        childId,
        String(row.root),
        Number(budget.attempts),
        parentId,
        String(row.checkpoint),
      );
    this.store.db
      .prepare(
        "UPDATE proposals SET status='rejected' WHERE task=? AND status='pending'",
      )
      .run(parentId);
    this.store.db
      .prepare(
        "UPDATE executions SET status='rejected' WHERE task=? AND status='pending'",
      )
      .run(parentId);
    this.store.append(parentId, { type: "task.resumed", nextTaskId: childId });
  }
  reconcile(taskId: string) {
    this.task(taskId);
    if (
      this.store.db
        .prepare(
          "SELECT id FROM executions WHERE task=? AND (status='running' OR (status='interrupted' AND container IS NOT NULL))",
        )
        .get(taskId) ||
      this.store.db
        .prepare(
          "SELECT p.id FROM proposals p JOIN change_journal j ON j.proposal=p.id WHERE p.task=? AND j.state='applying'",
        )
        .get(taskId)
    )
      throw new AgentError("busy");
    this.store.db
      .prepare(
        "INSERT INTO reconciliations VALUES (?,?) ON CONFLICT(task) DO UPDATE SET at=excluded.at",
      )
      .run(taskId, Date.now());
  }
}
