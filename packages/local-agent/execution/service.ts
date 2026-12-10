import { assertEffectsIdle } from "../security/effects.js";
import { assertControlLease } from "../recovery/leases.js";
import { randomUUID } from "node:crypto";
import {
  AgentError,
  COMMANDS,
  EXECUTION_LIMITS,
  decodeExecutionDecision,
  type CommandProfile,
  type CommandSpec,
  type ExecutionStatus,
} from "@omnidesk/agent-protocol";
import type { Store } from "../storage/sqlite.js";
import type { WorkspaceFiles } from "../workspace/files.js";
import type { ChangeService } from "../changes/service.js";
import { snapshot, digest, type SourceSnapshot } from "./snapshot.js";
import type { Executor } from "./container.js";
export type ExecutionConfirmation = Pick<
  CommandSpec,
  | "id"
  | "profile"
  | "image"
  | "snapshotDigest"
  | "fileCount"
  | "omittedCount"
  | "digest"
>;
export class ExecutionService {
  private active = new Map<string, AbortController>();
  private pending = false;
  constructor(
    private store: Store,
    private files: WorkspaceFiles,
    private workspaceId: string,
    private changes: ChangeService,
    private assertProfile: (revision: string) => void,
    private redact: (text: string) => string,
    private executor?: Executor,
    private confirm: (
      subject: ExecutionConfirmation,
    ) => Promise<boolean> = async () => false,
    private now = Date.now,
  ) {}
  async capability() {
    if (!this.executor) return { available: false, reason: "not_configured" };
    try {
      await this.executor.ready();
      return {
        available: true,
        image: this.executor.image,
        profiles: Object.keys(COMMANDS),
        limits: EXECUTION_LIMITS,
      };
    } catch {
      return { available: false, reason: "sandbox_unavailable" };
    }
  }
  private task(taskId: string) {
    const task = this.store.snapshot(taskId);
    if (task.workspaceId !== this.workspaceId)
      throw new AgentError("forbidden");
    return task;
  }
  private get(id: string) {
    const row = this.store.db
      .prepare("SELECT data,status FROM executions WHERE id=?")
      .get(id);
    if (!row) throw new AgentError("forbidden");
    const v = {
      ...JSON.parse(String(row.data)),
      status: String(row.status),
    } as CommandSpec;
    this.task(v.taskId);
    if (v.workspaceId !== this.workspaceId) throw new AgentError("forbidden");
    return v;
  }
  list(taskId: string) {
    this.task(taskId);
    return this.store.db
      .prepare("SELECT id FROM executions WHERE task=? ORDER BY rowid")
      .all(taskId)
      .map((row) => {
        const v = this.get(String(row.id));
        return v.status === "pending" && v.expiresAt <= this.now()
          ? { ...v, status: "expired" as const }
          : v;
      });
  }
  private save(spec: CommandSpec) {
    this.store.transaction(() => {
      this.store.db
        .prepare("UPDATE executions SET data=?,status=? WHERE id=?")
        .run(JSON.stringify(spec), spec.status, spec.id);
      this.store.append(spec.taskId, {
        type: "execution.updated",
        executionId: spec.id,
      });
    });
  }
  async propose(taskId: string, profile: CommandProfile, signal: AbortSignal) {
    const task = this.task(taskId);
    if (
      !task.allowCommandProposals ||
      task.status !== "running" ||
      !Object.hasOwn(COMMANDS, profile)
    )
      throw new AgentError("forbidden");
    if (!this.executor) throw new AgentError("unavailable");
    this.assertProfile(task.profileRevision!);
    await this.executor.ready();
    const source = await snapshot(this.files, this.redact, signal);
    signal.throwIfAborted();
    if (this.task(taskId).status !== "running")
      throw new AgentError("conflict");
    const previous = this.list(taskId);
    if (previous.length >= 4) throw new AgentError("limit_exceeded");
    if (
      previous.some(
        (p) => p.profile === profile && p.snapshotDigest === source.digest,
      )
    )
      throw new AgentError("conflict");
    const subject = {
      taskId,
      workspaceId: this.workspaceId,
      profile,
      image: this.executor.image,
      snapshotDigest: source.digest,
      limits: EXECUTION_LIMITS,
      policy: "omnidesk.container/1",
      profileRevision: task.profileRevision,
    };
    const spec: CommandSpec = {
      ...subject,
      id: randomUUID(),
      fileCount: source.files.length,
      omittedCount: source.omittedCount,
      digest: digest(JSON.stringify(subject)),
      createdAt: this.now(),
      expiresAt: this.now() + 600000,
      status: "pending",
      output: "",
      exitCode: null,
      truncated: false,
      artifactProposalIds: [],
    };
    this.store.transaction(() => {
      this.store.db
        .prepare("INSERT INTO executions VALUES (?,?,?,?,?,?,NULL)")
        .run(
          spec.id,
          taskId,
          spec.digest,
          JSON.stringify(spec),
          JSON.stringify(source),
          "pending",
        );
      this.store.append(taskId, {
        type: "execution.updated",
        executionId: spec.id,
      });
    });
    return {
      untrusted_context: true,
      executionId: spec.id,
      status: "pending_review",
      executed: false,
    };
  }
  private authorize(spec: CommandSpec, actor: string, revision: number) {
    const task = this.task(spec.taskId),
      row = this.store.db
        .prepare("SELECT owner FROM tasks WHERE id=?")
        .get(spec.taskId);
    if (row?.owner !== actor) throw new AgentError("forbidden");
    assertControlLease(this.store, spec.taskId, actor, revision);
    if ((task.controlRevision ?? 0) !== revision)
      throw new AgentError("conflict");
    return task;
  }
  async decide(actor: string, input: unknown, reauthorize: () => void) {
    const decision = decodeExecutionDecision(input),
      spec = this.get(decision.executionId);
    reauthorize();
    const task = this.authorize(spec, actor, decision.expectedControlRevision);
    if (spec.digest !== decision.digest) throw new AgentError("conflict");
    if (decision.decision === "cancel") {
      if (spec.status !== "running") throw new AgentError("conflict");
      this.active.get(spec.id)?.abort();
      return this.get(spec.id);
    }
    if (
      spec.status !== "pending" ||
      spec.expiresAt <= this.now() ||
      this.now() < spec.createdAt
    )
      throw new AgentError("conflict");
    if (decision.decision === "reject") {
      this.save({ ...spec, status: "rejected" });
      return this.get(spec.id);
    }
    if (
      task.status !== "completed" ||
      !task.allowCommandProposals ||
      !this.executor
    )
      throw new AgentError("forbidden");
    if (
      this.pending ||
      this.active.size ||
      this.store.db
        .prepare("SELECT proposal FROM change_journal WHERE state='applying'")
        .get() ||
      this.store.db
        .prepare("SELECT id FROM tasks WHERE status IN ('queued','running')")
        .get()
    )
      throw new AgentError("busy");
    this.pending = true;
    try {
      const source = JSON.parse(
        String(
          this.store.db
            .prepare("SELECT snapshot FROM executions WHERE id=?")
            .get(spec.id)!.snapshot,
        ),
      ) as SourceSnapshot;
      const check = async () => {
        reauthorize();
        this.authorize(spec, actor, decision.expectedControlRevision);
        this.assertProfile(task.profileRevision!);
        if (
          this.get(spec.id).status !== "pending" ||
          spec.expiresAt <= this.now()
        )
          throw new AgentError("conflict");
        if (
          this.store.db
            .prepare(
              "SELECT proposal FROM change_journal WHERE state='applying'",
            )
            .get() ||
          this.store.db
            .prepare(
              "SELECT id FROM tasks WHERE status IN ('queued','running')",
            )
            .get()
        )
          throw new AgentError("busy");
        for (const file of source.files)
          this.changes.editors.assertClean(file.path);
        await this.executor!.ready();
        const latest = await snapshot(
          this.files,
          this.redact,
          new AbortController().signal,
        );
        if (latest.digest !== source.digest) throw new AgentError("conflict");
      };
      await check();
      if (
        !(await this.confirm({
          id: spec.id,
          profile: spec.profile,
          image: spec.image,
          snapshotDigest: spec.snapshotDigest,
          fileCount: spec.fileCount,
          omittedCount: spec.omittedCount,
          digest: spec.digest,
        }))
      )
        throw new AgentError("forbidden");
      await check();
      reauthorize();
      this.authorize(spec, actor, decision.expectedControlRevision);
      assertEffectsIdle(this.store);
      const controller = new AbortController();
      this.active.set(spec.id, controller);
      this.store.db
        .prepare("UPDATE executions SET container=? WHERE id=?")
        .run("omnidesk-" + spec.id, spec.id);
      this.save({ ...spec, status: "running" });
      void this.run(
        spec,
        source,
        controller,
        actor,
        decision.expectedControlRevision,
        reauthorize,
      );
      return this.get(spec.id);
    } finally {
      this.pending = false;
    }
  }
  private async run(
    spec: CommandSpec,
    source: SourceSnapshot,
    controller: AbortController,
    actor: string,
    revision: number,
    reauthorize: () => void,
  ) {
    let output = "",
      tail = "",
      truncated = false;
    const flush = (all = false) => {
      tail = this.redact(tail);
      const size = all ? tail.length : Math.max(0, tail.length - 8192);
      if (size) {
        output = (output + tail.slice(0, size)).slice(
          0,
          EXECUTION_LIMITS.outputCharacters,
        );
        tail = tail.slice(size);
        this.save({ ...this.get(spec.id), output, truncated });
      }
    };
    const interval = setInterval(() => {
      try {
        reauthorize();
        this.authorize(spec, actor, revision);
        this.assertProfile(this.task(spec.taskId).profileRevision!);
      } catch {
        controller.abort();
      }
    }, 1000);
    try {
      const result = await this.executor!.execute(
        "omnidesk-" + spec.id,
        spec.profile,
        source.files,
        (text) => {
          tail += text.replace(
            /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,
            "",
          );
          if (output.length + tail.length > EXECUTION_LIMITS.outputCharacters) {
            truncated = true;
            controller.abort();
          }
          flush();
        },
        controller.signal,
      );
      controller.signal.throwIfAborted();
      flush(true);
      reauthorize();
      this.authorize(spec, actor, revision);
      const ids: string[] = [];
      const observed = new Map<string, string>();
      for (const file of result.files) {
        await this.files.authorizeChange(file.path);
        if (
          observed.has(file.path) ||
          Buffer.byteLength(file.content) > 32768 ||
          this.redact(file.content) !== file.content
        )
          throw new AgentError("invalid_request");
        observed.set(file.path, file.content);
      }
      const original = new Map(source.files.map((f) => [f.path, f.content]));
      // Missing output files are not inferred as deletes: collection can omit files.
      for (const [path, content] of observed) {
        if (ids.length >= 8) break;
        const before = original.get(path) ?? null;
        if (before === content) continue;
        try {
          const proposal = await this.changes.proposeOutput(
            spec.taskId,
            { path, operation: before === null ? "create" : "modify", content },
            before,
          );
          ids.push(proposal.proposalId);
        } catch {
          /* conflicts/denials stay unapplied; never overwrite drift */
        }
      }
      if (result.omitted === 0) {
        for (const [path, before] of original) {
          if (ids.length >= 8) break;
          if (observed.has(path)) continue;
          try {
            const p = await this.changes.proposeOutput(
              spec.taskId,
              { path, operation: "delete" },
              before,
            );
            ids.push(p.proposalId);
          } catch {}
        }
      }
      this.save({
        ...this.get(spec.id),
        status: result.exitCode === 0 ? "completed" : "failed",
        exitCode: result.exitCode,
        output,
        truncated,
        artifactProposalIds: ids,
      });
    } catch (error) {
      flush(true);
      const status: ExecutionStatus =
        controller.signal.aborted &&
        !(error && typeof error === "object" && "cleanupFailed" in error)
          ? "cancelled"
          : "interrupted";
      this.save({
        ...this.get(spec.id),
        status,
        output,
        truncated:
          truncated ||
          (error instanceof AgentError && error.code === "limit_exceeded"),
      });
    } finally {
      clearInterval(interval);
      this.active.delete(spec.id);
    }
  }
  abortTask(taskId: string) {
    for (const [id, controller] of this.active)
      if (this.get(id).taskId === taskId) controller.abort();
  }
  async reconcileTask(taskId: string) {
    const rows = this.store.db
      .prepare(
        "SELECT id,container FROM executions WHERE task=? AND status='interrupted' AND container IS NOT NULL",
      )
      .all(taskId);
    if (rows.length && !this.executor) throw new AgentError("unavailable");
    for (const row of rows) {
      await this.executor!.remove(String(row.container));
      this.store.db
        .prepare("UPDATE executions SET container=NULL WHERE id=?")
        .run(String(row.id));
    }
  }
  abortOwner(actor: string) {
    for (const [id, controller] of this.active) {
      const spec = this.get(id),
        row = this.store.db
          .prepare("SELECT owner FROM tasks WHERE id=?")
          .get(spec.taskId);
      if (row?.owner === actor) controller.abort();
    }
  }
  async stop() {
    for (const c of this.active.values()) c.abort();
    while (this.active.size) await new Promise((r) => setTimeout(r, 20));
  }
  async reconcile() {
    if (!this.executor) return;
    for (const row of this.store.db
      .prepare(
        "SELECT id,container FROM executions WHERE status='interrupted' AND container IS NOT NULL",
      )
      .all()) {
      await this.executor.remove(String(row.container));
      this.store.db
        .prepare("UPDATE executions SET container=NULL WHERE id=?")
        .run(String(row.id));
    }
  }
}
