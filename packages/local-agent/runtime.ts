import {
  AgentError,
  decodeCommand,
  type CommandReceipt,
} from "@omnidesk/agent-protocol";
import { hash } from "./auth/grants.js";
import type { Store } from "./storage/sqlite.js";
import type { WorkspaceFiles } from "./workspace/files.js";
export class InspectionRuntime {
  private running = new Map<string, AbortController>();
  constructor(
    readonly store: Store,
    readonly files: WorkspaceFiles,
    readonly workspaceId: string,
  ) {}
  authorizeWorkspace(workspaceId: string) {
    if (workspaceId !== this.workspaceId) throw new AgentError("forbidden");
  }
  task(taskId: string) {
    const task = this.store.snapshot(taskId);
    this.authorizeWorkspace(task.workspaceId);
    return task;
  }
  accept(actor: string, input: unknown): CommandReceipt {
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
      if (command.body.type === "task.start") {
        if (
          this.store.db
            .prepare(
              "SELECT id FROM tasks WHERE status IN ('queued','running')",
            )
            .get()
        )
          throw new AgentError("busy");
        taskId = this.store.create(this.workspaceId, actor);
        launch = taskId;
      } else {
        taskId = command.body.taskId;
        const task = this.task(taskId);
        const owner = this.store.db
          .prepare("SELECT owner FROM tasks WHERE id=?")
          .get(taskId);
        if (owner?.owner !== actor) throw new AgentError("forbidden");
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
      }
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
    if (launch) {
      const controller = new AbortController();
      this.running.set(launch, controller);
      setTimeout(() => void this.inspect(launch!, controller), 10);
    }
    return receipt;
  }
  private async inspect(taskId: string, controller: AbortController) {
    const timeout = setTimeout(() => {
      controller.abort();
      if (["queued", "running"].includes(this.task(taskId).status))
        this.store.status(taskId, "interrupted");
    }, 30000);
    try {
      if (controller.signal.aborted) return;
      this.store.status(taskId, "running");
      let count = 0;
      for await (const entry of this.files.walk(controller.signal)) {
        if (!entry.path) continue;
        if (controller.signal.aborted) return;
        count++;
        if (count % 10 === 0)
          this.store.transaction(() => {
            this.store.db
              .prepare(
                "UPDATE tasks SET count=?,revision=revision+1 WHERE id=?",
              )
              .run(count, taskId);
            this.store.append(taskId, {
              type: "inspection.progress",
              entryCount: count,
            });
          });
      }
      if (controller.signal.aborted) return;
      this.store.transaction(() => {
        this.store.db
          .prepare(
            "UPDATE tasks SET status='completed',count=?,revision=revision+1 WHERE id=?",
          )
          .run(count, taskId);
        this.store.append(taskId, {
          type: "task.completed",
          entryCount: count,
        });
      });
    } catch {
      if (!controller.signal.aborted) this.store.status(taskId, "failed");
    } finally {
      clearTimeout(timeout);
      this.running.delete(taskId);
    }
  }
  abortOwner(client: string) {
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
    for (const [id, c] of this.running) {
      c.abort();
      if (["queued", "running"].includes(this.task(id).status))
        this.store.status(id, "interrupted");
    }
    while (this.running.size)
      await new Promise((resolve) => setTimeout(resolve, 10));
  }
}
