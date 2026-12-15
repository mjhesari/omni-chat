import {
  AgentError,
  decodeCommand,
  type CommandReceipt,
  type AgentCommand,
  CONTROL_LEASE_MS,
} from "@omnidesk/agent-protocol";
import { RecoveryService } from "./recovery/service.js";
import { assertControlLease } from "./recovery/leases.js";
import type { ExecutionService } from "./execution/service.js";
import type { ChangeService } from "./changes/service.js";
import { hash } from "./auth/grants.js";
import type { Store } from "./storage/sqlite.js";
import type { WorkspaceFiles } from "./workspace/files.js";
import { inspectWorkspace } from "./workspace/inspection.js";
import type { GatewayService } from "./model/gateway.js";
export class AgentRuntime {
  readonly recovery: RecoveryService;
  private running = new Map<string, AbortController>();
  constructor(
    readonly store: Store,
    readonly files: WorkspaceFiles,
    readonly workspaceId: string,
    private gateway?: GatewayService,
    private changes?: ChangeService,
    private executions?: ExecutionService,
    private now = Date.now,
  ) {
    this.recovery = new RecoveryService(store, files, workspaceId, (s) =>
      gateway ? gateway.redactOutput(s) : s,
    );
  }
  authorizeWorkspace(workspaceId: string) {
    if (workspaceId !== this.workspaceId) throw new AgentError("forbidden");
  }
  task(taskId: string, actor?: string) {
    const task = this.store.snapshot(taskId);
    this.authorizeWorkspace(task.workspaceId);
    if (actor) {
      const row = this.store.db
        .prepare("SELECT owner FROM tasks WHERE id=?")
        .get(taskId);
      return {
        ...task,
        canControl:
          row?.owner === actor && (task.leaseExpiresAt ?? 0) > this.now(),
      };
    }
    return task;
  }
  expireLeases() {
    const rows = this.store.db
      .prepare(
        "SELECT id,owner,status,control_revision FROM tasks WHERE lease_expires>0 AND (lease_expires<=? OR lease_expires>?)",
      )
      .all(this.now(), this.now() + CONTROL_LEASE_MS + 1000);
    for (const row of rows) {
      const taskId = String(row.id);
      this.running.get(taskId)?.abort();
      this.executions?.abortTask(taskId);
      this.store.transaction(() => {
        this.store.db
          .prepare(
            "UPDATE tasks SET lease_expires=0,control_revision=control_revision+1,revision=revision+1 WHERE id=?",
          )
          .run(taskId);
        this.store.append(taskId, {
          type: "task.control",
          controlRevision: Number(row.control_revision) + 1,
        });
        if (["queued", "running"].includes(String(row.status))) {
          this.store.db
            .prepare("UPDATE tasks SET status='interrupted' WHERE id=?")
            .run(taskId);
          this.store.append(taskId, {
            type: "task.status",
            status: "interrupted",
          });
        }
      });
    }
  }
  async command(
    actor: string,
    input: unknown,
    reauthorize: () => void = () => {},
  ) {
    const command = decodeCommand(input);
    return command.body.type === "task.resume"
      ? this.resume(actor, command, reauthorize)
      : this.accept(actor, command);
  }
  private async resume(
    actor: string,
    command: AgentCommand,
    reauthorize: () => void,
  ) {
    reauthorize();
    this.expireLeases();
    if (command.body.type !== "task.resume")
      throw new AgentError("invalid_request");
    const body = command.body,
      digest = hash(JSON.stringify(command));
    this.authorizeWorkspace(command.workspaceId);
    const old = this.store.db
      .prepare("SELECT * FROM commands WHERE id=?")
      .get(command.commandId);
    if (old) {
      if (old.actor !== actor || old.digest !== digest)
        throw new AgentError("conflict");
      return JSON.parse(String(old.receipt)) as CommandReceipt;
    }
    assertControlLease(
      this.store,
      body.taskId,
      actor,
      body.expectedControlRevision,
      this.now(),
    );
    let previous: ReturnType<Store["snapshot"]>;
    try {
      previous = await this.recovery.prepare(
        body.taskId,
        body.checkpointRevision,
        AbortSignal.timeout(10000),
      );
    } catch (error) {
      reauthorize();
      const duplicate = this.store.db
        .prepare("SELECT * FROM commands WHERE id=?")
        .get(command.commandId);
      if (duplicate && duplicate.actor === actor && duplicate.digest === digest)
        return JSON.parse(String(duplicate.receipt)) as CommandReceipt;
      throw error;
    }
    if (!this.gateway) throw new AgentError("model_unverified");
    const value = this.store.transaction(() => {
      const duplicate = this.store.db
        .prepare("SELECT * FROM commands WHERE id=?")
        .get(command.commandId);
      if (duplicate) {
        if (duplicate.actor !== actor || duplicate.digest !== digest)
          throw new AgentError("conflict");
        return {
          receipt: JSON.parse(String(duplicate.receipt)) as CommandReceipt,
          launch: false,
        };
      }
      reauthorize();
      assertControlLease(
        this.store,
        body.taskId,
        actor,
        body.expectedControlRevision,
        this.now(),
      );
      if (
        this.store.db
          .prepare("SELECT id FROM tasks WHERE status IN ('queued','running')")
          .get() ||
        this.store.db
          .prepare("SELECT id FROM executions WHERE status='running'")
          .get() ||
        this.store.db
          .prepare("SELECT proposal FROM change_journal WHERE state='applying'")
          .get()
      )
        throw new AgentError("busy");
      const details = this.gateway!.validate({
        type: "task.start",
        mode: "read",
        modelId: previous.modelId!,
        profileRevision: previous.profileRevision!,
        prompt: previous.prompt!,
        ...(previous.previousTaskId ? { previousTaskId: previous.previousTaskId } : {}),
        allowWorkspaceContext: true,
        ...(previous.contextRefs ? { contextRefs: previous.contextRefs } : {}),
      });
      const taskId = this.store.create(this.workspaceId, actor, details);
      this.store.db
        .prepare("UPDATE tasks SET lease_expires=? WHERE id=?")
        .run(this.now() + CONTROL_LEASE_MS, taskId);
      this.recovery.consume(body.taskId, taskId, body.checkpointRevision);
      const receipt: CommandReceipt = {
        accepted: true,
        commandId: command.commandId,
        taskId,
        taskRevision: this.task(taskId).revision,
      };
      this.store.db
        .prepare("INSERT INTO commands VALUES (?,?,?,?)")
        .run(command.commandId, actor, digest, JSON.stringify(receipt));
      return { receipt, launch: true };
    });
    if (value.launch) this.launch(value.receipt.taskId);
    return value.receipt;
  }
  accept(actor: string, input: unknown): CommandReceipt {
    this.expireLeases();
    const command = decodeCommand(input);
    this.authorizeWorkspace(command.workspaceId);
    const digest = hash(JSON.stringify(command));
    let launch: string | undefined;
    const receipt = this.store.transaction(() => {
      const old = this.store.db
        .prepare("SELECT * FROM commands WHERE id=?")
        .get(command.commandId);
      if (old) {
        if (old.actor !== actor || old.digest !== digest)
          throw new AgentError("conflict");
        return JSON.parse(String(old.receipt)) as CommandReceipt;
      }
      let taskId: string;
      if (
        this.store.db
          .prepare("SELECT proposal FROM change_journal WHERE state='applying'")
          .get()
      )
        throw new AgentError("busy");
      if (command.body.type === "task.start") {
        if (
          this.store.db
            .prepare("SELECT id FROM executions WHERE status='running'")
            .get()
        )
          throw new AgentError("busy");
        if (
          this.store.db
            .prepare(
              "SELECT id FROM tasks WHERE status IN ('queued','running')",
            )
            .get()
        )
          throw new AgentError("busy");
        let details:
          | { modelId: string; profileRevision: string; prompt: string }
          | undefined;
        if (command.body.mode === "read") {
          if (!this.gateway) throw new AgentError("model_unverified");
          if (command.body.previousTaskId) {
            const previous = this.task(command.body.previousTaskId);
            if (previous.workspaceId !== this.workspaceId || previous.mode !== "read") throw new AgentError("forbidden");
            if (["queued", "running"].includes(previous.status)) throw new AgentError("busy");
          }
          details = this.gateway.validate(command.body);
        }
        taskId = this.store.create(this.workspaceId, actor, details);
        this.store.db
          .prepare("UPDATE tasks SET lease_expires=? WHERE id=?")
          .run(this.now() + CONTROL_LEASE_MS, taskId);
        this.recovery.initialize(taskId);
        launch = taskId;
      } else if (command.body.type === "task.acquire-control") {
        taskId = command.body.taskId;
        const task = this.task(taskId);
        if (
          ![
            "queued",
            "running",
            "completed",
            "cancelled",
            "interrupted",
            "failed",
          ].includes(task.status)
        )
          throw new AgentError("conflict");
        const controlRevision = task.controlRevision ?? 0;
        if (controlRevision !== command.body.expectedControlRevision)
          throw new AgentError("conflict");
        this.store.db
          .prepare(
            "UPDATE tasks SET owner=?,lease_expires=?, control_revision=control_revision+1, revision=revision+1 WHERE id=?",
          )
          .run(actor, this.now() + CONTROL_LEASE_MS, taskId);
        this.store.append(taskId, {
          type: "task.control",
          controlRevision: controlRevision + 1,
        });
      } else if (command.body.type === "task.renew-control") {
        taskId = command.body.taskId;
        assertControlLease(
          this.store,
          taskId,
          actor,
          command.body.expectedControlRevision,
          this.now(),
        );
        this.store.db
          .prepare("UPDATE tasks SET lease_expires=? WHERE id=?")
          .run(this.now() + CONTROL_LEASE_MS, taskId);
      } else if (command.body.type === "task.cancel") {
        taskId = command.body.taskId;
        const task = this.task(taskId);
        const owner = this.store.db
          .prepare("SELECT owner FROM tasks WHERE id=?")
          .get(taskId);
        if (owner?.owner !== actor) throw new AgentError("forbidden");
        assertControlLease(this.store, taskId, actor, undefined, this.now());
        if (["queued", "running"].includes(task.status)) {
          this.running.get(taskId)?.abort();
          this.store.db
            .prepare(
              "UPDATE tasks SET status='cancelled',revision=revision+1 WHERE id=?",
            )
            .run(taskId);
          this.store.append(taskId, {
            type: "task.status",
            status: "cancelled",
          });
        }
      } else throw new AgentError("invalid_request");
      const value: CommandReceipt = {
        accepted: true,
        commandId: command.commandId,
        taskId,
        taskRevision: this.task(taskId).revision,
      };
      this.store.db
        .prepare("INSERT INTO commands VALUES (?,?,?,?)")
        .run(command.commandId, actor, digest, JSON.stringify(value));
      return value;
    });
    if (launch) this.launch(launch);
    return receipt;
  }
  private launch(taskId: string) {
    const controller = new AbortController();
    this.running.set(taskId, controller);
    setTimeout(
      () =>
        void (this.task(taskId).mode === "read"
          ? this.read(taskId, controller)
          : this.inspect(taskId, controller)),
      10,
    );
  }
  private async read(taskId: string, controller: AbortController) {
    const timeout = setTimeout(() => {
      controller.abort();
      if (["queued", "running"].includes(this.task(taskId).status))
        this.store.status(taskId, "interrupted");
    }, 120000);
    let buffer = "";
    let policy: ReturnType<GatewayService["outputPolicy"]> | undefined;
    const flush = (all = false) => {
      if (!policy || controller.signal.aborted) return;
      buffer = policy.redact(buffer);
      const size = all
        ? buffer.length
        : Math.max(0, buffer.length - policy.hold);
      if (size) {
        this.store.answer(taskId, buffer.slice(0, size));
        buffer = buffer.slice(size);
      }
    };
    try {
      if (controller.signal.aborted) return;
      const task = this.task(taskId);
      if (!this.gateway) throw new AgentError("model_unverified");
      policy = this.gateway.outputPolicy();
      this.store.status(taskId, "running");
      await this.gateway.run(
        {
          type: "task.start",
          mode: "read",
          modelId: task.modelId!,
          profileRevision: task.profileRevision!,
          prompt: task.prompt!,
          ...(task.previousTaskId ? { previousTaskId: task.previousTaskId } : {}),
          allowWorkspaceContext: true,
          allowChangeProposals: task.allowChangeProposals,
          allowCommandProposals: task.allowCommandProposals,
          ...(task.contextRefs ? { contextRefs: task.contextRefs } : {}),
        },
        (event) => {
          if (controller.signal.aborted) return;
          if (event.type === "assistant.delta") {
            this.recovery.charge(taskId, "output", event.text.length);
            buffer += event.text;
            if (buffer.length > policy!.hold + 512) flush();
          } else this.store.append(taskId, event);
        },
        controller.signal,
        this.changes
          ? (args, signal) =>
              this.changes!.propose(
                taskId,
                {
                  path: args.path!,
                  operation: args.operation!,
                  ...(args.content !== undefined
                    ? { content: args.content }
                    : {}),
                },
                signal,
              )
          : undefined,
        this.executions
          ? (args, signal) =>
              this.executions!.propose(taskId, args.profile!, signal)
          : undefined,
        {
          context: this.recovery.context(taskId),
          charge: (kind) => this.recovery.charge(taskId, kind),
          checkpoint: (observations) =>
            this.recovery.checkpoint(taskId, observations),
        },
      );
      controller.signal.throwIfAborted();
      flush(true);
      this.store.status(taskId, "completed");
    } catch (error) {
      if (!controller.signal.aborted) {
        flush(true);
        this.store.append(taskId, {
          type: "task.error",
          code: error instanceof AgentError ? error.code : "unavailable",
        });
        this.store.status(taskId, "failed");
      }
    } finally {
      clearTimeout(timeout);
      this.running.delete(taskId);
    }
  }
  private async inspect(taskId: string, controller: AbortController) {
    const timeout = setTimeout(() => {
      controller.abort();
      if (["queued", "running"].includes(this.task(taskId).status)) {
        this.store.append(taskId, { type: "task.error", code: "limit_exceeded" });
        this.store.status(taskId, "interrupted");
      }
    }, 30000);
    try {
      if (controller.signal.aborted) return;
      this.store.status(taskId, "running");
      const inspection = await inspectWorkspace(this.files, controller.signal, (count) => {
        if (controller.signal.aborted) return;
        this.store.transaction(() => {
          this.store.db.prepare("UPDATE tasks SET count=?,revision=revision+1 WHERE id=?").run(count, taskId);
          this.store.append(taskId, { type: "inspection.progress", entryCount: count });
        });
      });
      if (!controller.signal.aborted) this.store.completeInspection(taskId, inspection);
    } catch (error) {
      if (!controller.signal.aborted) {
        this.store.append(taskId, { type: "task.error", code: error instanceof AgentError ? error.code : "unavailable" });
        this.store.status(taskId, "failed");
      }
    } finally {
      clearTimeout(timeout);
      this.running.delete(taskId);
    }
  }
  abortOwner(client: string) {
    this.executions?.abortOwner(client);
    for (const [id, c] of this.running) {
      const row = this.store.db
        .prepare("SELECT owner FROM tasks WHERE id=?")
        .get(id);
      if (row?.owner === client) {
        c.abort();
        if (["queued", "running"].includes(this.task(id).status))
          this.store.status(id, "interrupted");
      }
    }
  }
  async stop() {
    await this.executions?.stop();
    for (const [id, c] of this.running) {
      c.abort();
      if (["queued", "running"].includes(this.task(id).status))
        this.store.status(id, "interrupted");
    }
    while (this.running.size)
      await new Promise((resolve) => setTimeout(resolve, 10));
  }
}
// Kept for M1 integration consumers; both modes now use the same coordinator.
export { AgentRuntime as InspectionRuntime };
