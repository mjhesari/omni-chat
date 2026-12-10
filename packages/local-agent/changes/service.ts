import { assertEffectsIdle } from "../security/effects.js";
import { assertControlLease } from "../recovery/leases.js";
import { randomUUID, createHash } from "node:crypto";
import {
  AgentError,
  decodeDecision,
  type ChangeProposal,
  type ChangeOperation,
  type ChangeStatus,
} from "@omnidesk/agent-protocol";
import type { Store } from "../storage/sqlite.js";
import type { WorkspaceFiles } from "../workspace/files.js";
import { commitFile } from "./writer.js";
import { EditorGuards } from "./editors.js";
export const CHANGE_POLICY = "omnidesk.single-file/1";
const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export type ApplyConfirmation = Pick<
  ChangeProposal,
  "id" | "path" | "operation" | "beforeHash" | "afterHash" | "digest"
>;
export class ChangeService {
  readonly editors: EditorGuards;
  private busy = false;
  constructor(
    private store: Store,
    private files: WorkspaceFiles,
    readonly workspaceId: string,
    private profile: (revision: string) => void,
    private redact: (text: string) => string,
    private confirm: (
      subject: ApplyConfirmation,
    ) => Promise<boolean> = async () => false,
    private enabled = false,
    private now = Date.now,
  ) {
    this.editors = new EditorGuards(store, now);
  }
  private task(taskId: string) {
    const task = this.store.snapshot(taskId);
    if (task.workspaceId !== this.workspaceId)
      throw new AgentError("forbidden");
    return task;
  }
  private get(proposalId: string) {
    const row = this.store.db
      .prepare("SELECT data,status FROM proposals WHERE id=?")
      .get(proposalId);
    if (!row) throw new AgentError("forbidden");
    const value = {
      ...JSON.parse(String(row.data)),
      status: String(row.status),
    } as ChangeProposal;
    this.task(value.taskId);
    if (value.workspaceId !== this.workspaceId)
      throw new AgentError("forbidden");
    return value;
  }
  list(taskId: string) {
    this.task(taskId);
    return this.store.db
      .prepare("SELECT id FROM proposals WHERE task=? ORDER BY rowid")
      .all(taskId)
      .map((r) => {
        const p = this.get(String(r.id));
        return p.status === "pending" && p.expiresAt <= this.now()
          ? { ...p, status: "expired" as const }
          : p;
      });
  }
  private status(p: ChangeProposal, status: ChangeStatus) {
    this.store.db
      .prepare("UPDATE proposals SET status=? WHERE id=?")
      .run(status, p.id);
    this.store.append(p.taskId, { type: "change.resolved", proposalId: p.id });
  }
  async propose(
    taskId: string,
    input: { path: string; operation: ChangeOperation; content?: string },
    signal: AbortSignal,
    fromExecution = false,
    expectedBefore?: string | null,
  ) {
    const task = this.task(taskId);
    if (!["create", "modify", "delete"].includes(input.operation))
      throw new AgentError("invalid_request");
    if (
      fromExecution
        ? !task.allowCommandProposals || task.status !== "completed"
        : !task.allowChangeProposals || task.status !== "running"
    )
      throw new AgentError("forbidden");
    this.profile(task.profileRevision!);
    await this.files.authorizeChange(input.path, signal);
    let before: string | null = null;
    try {
      before = await this.files.exactText(input.path, signal);
    } catch (error) {
      if (!(error && typeof error === "object" && "missing" in error))
        throw error;
    }
    if (fromExecution && before !== expectedBefore)
      throw new AgentError("conflict");
    if (input.operation === "create" ? before !== null : before === null)
      throw new AgentError("conflict");
    const after = input.operation === "delete" ? null : input.content!;
    if (
      after !== null &&
      (typeof after !== "string" ||
        Buffer.byteLength(after, "utf8") > 32768 ||
        after.includes("\0") ||
        new TextDecoder("utf-8", { fatal: true }).decode(Buffer.from(after)) !==
          after)
    )
      throw new AgentError("limit_exceeded");
    if (before === after) throw new AgentError("invalid_request");
    for (const image of [before, after])
      if (image !== null && this.redact(image) !== image)
        throw new AgentError("forbidden");
    signal.throwIfAborted();
    const latest = this.task(taskId);
    if (
      latest.status !== (fromExecution ? "completed" : "running") ||
      latest.controlRevision !== task.controlRevision
    )
      throw new AgentError("conflict");
    const beforeHash = before === null ? null : hash(before),
      afterHash = after === null ? null : hash(after);
    const subject = {
      taskId,
      workspaceId: this.workspaceId,
      path: input.path,
      operation: input.operation,
      beforeHash,
      afterHash,
      profileRevision: task.profileRevision!,
      policy: CHANGE_POLICY,
      controlRevision: task.controlRevision ?? 0,
    };
    const previous = this.list(taskId);
    if (previous.length >= 8) throw new AgentError("limit_exceeded");
    if (
      previous.some(
        (p) =>
          p.path === input.path &&
          p.operation === input.operation &&
          p.beforeHash === beforeHash &&
          p.afterHash === afterHash,
      )
    )
      throw new AgentError("conflict");
    const proposal: ChangeProposal = {
      ...subject,
      id: randomUUID(),
      before,
      after,
      digest: hash(JSON.stringify(subject)),
      createdAt: this.now(),
      expiresAt: this.now() + 600000,
      status: "pending",
    };
    this.store.transaction(() => {
      this.store.db
        .prepare("INSERT INTO proposals VALUES (?,?,?,?,?)")
        .run(
          proposal.id,
          taskId,
          proposal.digest,
          JSON.stringify(proposal),
          "pending",
        );
      this.store.append(taskId, {
        type: "change.proposed",
        proposalId: proposal.id,
      });
    });
    return {
      untrusted_context: true,
      proposalId: proposal.id,
      status: "pending_review",
      applied: false,
    };
  }
  async proposeOutput(
    taskId: string,
    input: { path: string; operation: ChangeOperation; content?: string },
    expectedBefore: string | null,
  ) {
    let observed: string | null = null;
    try {
      observed = await this.files.exactText(input.path);
    } catch (error) {
      if (!(error && typeof error === "object" && "missing" in error))
        throw error;
    }
    if (observed !== expectedBefore) throw new AgentError("conflict");
    return this.propose(
      taskId,
      input,
      new AbortController().signal,
      true,
      expectedBefore,
    );
  }
  private authorize(p: ChangeProposal, actor: string, controlRevision: number) {
    const task = this.task(p.taskId);
    const row = this.store.db
      .prepare("SELECT owner FROM tasks WHERE id=?")
      .get(p.taskId);
    if (row?.owner !== actor) throw new AgentError("forbidden");
    assertControlLease(this.store, p.taskId, actor, controlRevision);
    if (
      task.controlRevision !== controlRevision ||
      p.policy !== CHANGE_POLICY ||
      !(task.allowChangeProposals || task.allowCommandProposals)
    )
      throw new AgentError("conflict");
    this.profile(p.profileRevision);
    if (this.now() < p.createdAt || this.now() >= p.expiresAt)
      throw new AgentError("conflict");
    if (this.get(p.id).status !== "pending") throw new AgentError("conflict");
    if (!["running", "completed"].includes(task.status))
      throw new AgentError("conflict");
    return task;
  }
  async decide(actor: string, raw: unknown, reauthorize: () => void) {
    const decision = decodeDecision(raw),
      p = this.get(decision.proposalId);
    if (decision.digest !== p.digest) throw new AgentError("conflict");
    reauthorize();
    const task = this.authorize(p, actor, decision.expectedControlRevision);
    if (decision.decision === "reject") {
      this.store.transaction(() => {
        this.authorize(p, actor, decision.expectedControlRevision);
        this.status(p, "rejected");
      });
      return this.get(p.id);
    }
    // Finish inference before effects. Approval never resumes/replays a model loop.
    if (!this.enabled || task.status !== "completed")
      throw new AgentError("forbidden");
    if (p.operation === "delete" && !decision.confirmDelete)
      throw new AgentError("forbidden");
    if (this.busy) throw new AgentError("busy");
    this.busy = true;
    let journaled = false;
    const check = async () => {
      reauthorize();
      this.authorize(p, actor, decision.expectedControlRevision);
      if (
        this.store.db
          .prepare("SELECT id FROM executions WHERE status='running'")
          .get()
      )
        throw new AgentError("busy");
      this.editors.assertClean(p.path);
      if (
        this.store.db
          .prepare("SELECT id FROM tasks WHERE status IN ('queued','running')")
          .get()
      )
        throw new AgentError("busy");
      await this.files.authorizeChange(p.path);
      let observed: string | null = null;
      try {
        observed = await this.files.exactText(p.path);
      } catch (error) {
        if (!(error && typeof error === "object" && "missing" in error))
          throw error;
      }
      if (observed !== p.before) throw new AgentError("conflict");
    };
    try {
      await check();
      if (
        !(await this.confirm({
          id: p.id,
          path: p.path,
          operation: p.operation,
          beforeHash: p.beforeHash,
          afterHash: p.afterHash,
          digest: p.digest,
        }))
      )
        throw new AgentError("forbidden");
      await check();
      await commitFile(this.files.root, p, async () => {
        await check();
        // All awaits complete before the durable journal/last authorization check.
        reauthorize();
        this.authorize(p, actor, decision.expectedControlRevision);
        this.editors.assertClean(p.path);
        assertEffectsIdle(this.store);
        this.store.transaction(() => {
          this.store.db
            .prepare("INSERT INTO change_journal VALUES (?,?,NULL)")
            .run(p.id, "applying");
          this.store.db
            .prepare("UPDATE proposals SET status='applying' WHERE id=?")
            .run(p.id);
        });
        journaled = true;
      });
      // No re-authorization after the commit: record the outcome even if the grant expires.
      this.store.transaction(() => {
        this.store.db
          .prepare(
            "UPDATE change_journal SET state='applied',receipt=? WHERE proposal=?",
          )
          .run(
            JSON.stringify({ afterHash: p.afterHash, appliedAt: this.now() }),
            p.id,
          );
        this.status(p, "applied");
      });
      return this.get(p.id);
    } catch (error) {
      if (journaled) {
        this.store.transaction(() => {
          this.store.db
            .prepare(
              "UPDATE change_journal SET state='interrupted' WHERE proposal=?",
            )
            .run(p.id);
          this.status(p, "interrupted");
        });
      } else if (
        error instanceof AgentError &&
        error.code === "conflict" &&
        this.get(p.id).status === "pending"
      )
        this.status(p, "conflict");
      throw error instanceof AgentError ? error : new AgentError("unavailable");
    } finally {
      this.busy = false;
    }
  }
}
