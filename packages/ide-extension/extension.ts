import * as vscode from "vscode";
import { ChangeDiffProvider } from "./diff-provider";
import {
  AgentError,
  COMMANDS,
  type ContextReference,
  type TaskSnapshot,
} from "@omnidesk/agent-protocol";
import { RuntimeClient } from "./runtime-client";
import { createPanel, type PanelState } from "./panel";
import { decodeAction, type Action } from "./bridge";
import {
  workspaceRoot,
  savedSelection,
  assertSavedReference,
  dirtyPaths,
} from "./workspace-context";
const safeError = (e: unknown) => {
  const code = e instanceof AgentError ? e.code : "unavailable";
  const messages: Record<string, string> = {
    forbidden:
      "Access denied. Use one trusted local workspace matching the registered Agent root; remote and virtual windows are unsupported.",
    unauthorized:
      "Connection expired or revoked. Connect again; use PAIR in the Agent terminal if needed.",
    unavailable:
      "Local Agent unavailable. Start the updated Agent under the same OS user and check its private state location.",
    conflict:
      "State changed. Refresh/attach the task or attach the saved selection again before retrying.",
    busy: "Another task or gateway operation is active. Wait for it or attach that task.",
    model_unverified:
      "Configure the shared profile and verify an independent model in Web → Projects first.",
  };
  return messages[code] ?? code;
};
export function activate(context: vscode.ExtensionContext) {
  const client = new RuntimeClient(context.secrets);
  const diffs = new ChangeDiffProvider();
  const terminal = vscode.window.createOutputChannel(
    "OmniDesk · Isolated execution",
  );
  context.subscriptions.push(terminal);
  const outputPollers = new Map<string, ReturnType<typeof setInterval>>();
  const watchExecution = (taskId: string, executionId: string) => {
    const poll = async () => {
      try {
        const row = (await client.executions(taskId)).find(
          (r) => r.id === executionId,
        );
        if (!row) return;
        terminal.clear();
        terminal.appendLine(
          COMMANDS[row.profile].join(" ") +
            " · " +
            row.status +
            " · exit " +
            row.exitCode,
        );
        terminal.append(row.output);
        if (row.status !== "running") {
          clearInterval(outputPollers.get(executionId));
          outputPollers.delete(executionId);
        }
      } catch {
        clearInterval(outputPollers.get(executionId));
        outputPollers.delete(executionId);
      }
    };
    if (!outputPollers.has(executionId))
      outputPollers.set(
        executionId,
        setInterval(() => void poll(), 1500),
      );
    void poll();
    terminal.show(true);
  };
  let reporting: Promise<void> | undefined;
  let reportAgain = false;
  const reportEditors = (): Promise<void> => {
    if (!connected) return Promise.resolve();
    reportAgain = true;
    if (!reporting)
      reporting = (async () => {
        while (reportAgain && connected) {
          reportAgain = false;
          await client.reportEditors(dirtyPaths(workspaceRoot()));
        }
      })().finally(() => {
        reporting = undefined;
      });
    return reporting;
  };
  let panel: vscode.WebviewPanel | undefined;
  let selection: ContextReference | undefined;
  let current: TaskSnapshot | undefined;
  let stream: AbortController | undefined;
  let busy = false;
  let connected = false;
  let workspace = "";
  let error = "";
  let activity: string[] = [];
  let disposed = false;
  const render = () => {
    const state: PanelState = {
      connected,
      workspace,
      context: selection
        ? `${selection.path}:${selection.startLine}–${selection.endLine} · saved bytes`
        : undefined,
      task: current
        ? {
            id: current.taskId,
            status: current.status,
            model: current.modelId,
            prompt: current.prompt,
            answer: current.answer ?? "",
            canControl: current.canControl === true,
          }
        : undefined,
      busy,
      activity,
      error,
    };
    void panel?.webview.postMessage({ type: "state", state });
  };
  const open = () => {
    if (panel) {
      panel.reveal();
      render();
      return;
    }
    panel = createPanel(context.extensionUri);
    const messages = panel.webview.onDidReceiveMessage((data: unknown) => {
      try {
        void action(decodeAction(data));
      } catch (e) {
        error = safeError(e);
        render();
      }
    });
    panel.onDidDispose(() => {
      messages.dispose();
      panel = undefined;
      stream?.abort();
      stream = undefined;
    });
  };
  const observe = async (taskId: string) => {
    stream?.abort();
    const controller = new AbortController();
    stream = controller;
    const initial = await client.task(taskId);
    if (controller.signal.aborted || stream !== controller) return;
    current = initial;
    activity = [];
    let coveredSeq = current.latestSeq;
    render();
    void (async () => {
      let seq = 0;
      try {
        while (!controller.signal.aborted) {
          for await (const event of client.events(
            taskId,
            seq,
            controller.signal,
          )) {
            if (controller.signal.aborted) return;
            seq = event.seq;
            if (!current || current.taskId !== taskId) return;
            const b = event.body;
            if (b.type === "assistant.delta") {
              if (seq > coveredSeq)
                current = {
                  ...current,
                  answer: (current.answer ?? "") + b.text,
                };
            } else {
              activity = [
                ...activity,
                `${seq} · ${b.type}${"name" in b ? " · " + b.name : ""}${"status" in b ? " · " + b.status : ""}${"code" in b ? " · " + b.code : ""}`,
              ].slice(-100);
              if (b.type === "task.status" && seq > coveredSeq)
                current = { ...current, status: b.status };
              if (b.type === "task.completed")
                current = { ...current, status: "completed" };
              if (b.type === "task.control") {
                const snapshot = await client.task(taskId);
                if (controller.signal.aborted || stream !== controller) return;
                current = snapshot;
                coveredSeq = current.latestSeq;
              }
            }
            render();
          }
          if (controller.signal.aborted) return;
          const snapshot = await client.task(taskId);
          if (controller.signal.aborted || stream !== controller) return;
          current = snapshot;
          coveredSeq = current.latestSeq;
          render();
          if (!["queued", "running"].includes(current.status)) return;
          // An access token can expire during SSE. Refresh and replay from the last cursor,
          // never restart a task. Delay bounds reconnects without blocking the extension host.
          await new Promise((resolve) => setTimeout(resolve, 1000));
        }
      } catch (e) {
        if (!controller.signal.aborted) {
          error = safeError(e);
          render();
        }
      }
    })();
  };
  const consent = async (message: string, accept: string) =>
    (await vscode.window.showWarningMessage(
      message,
      { modal: true },
      accept,
    )) === accept;
  async function action(kind: Action) {
    if (disposed) return;
    if (kind === "ready") {
      render();
      if (!busy && connected && current && (!stream || stream.signal.aborted)) {
        void observe(current.taskId).catch((e) => {
          error = safeError(e);
          render();
        });
      }
      return;
    }
    if (busy) return;
    busy = true;
    error = "";
    render();
    try {
      if (kind === "disconnect") {
        stream?.abort();
        try {
          await client.disconnect();
        } finally {
          connected = false;
          current = undefined;
          selection = undefined;
          activity = [];
        }
        return;
      }
      const root = workspaceRoot();
      if (kind === "connect") {
        const bound = await client.connect();
        connected = !!bound;
        if (connected) await reportEditors();
        workspace = bound?.name ?? "";
        return;
      }
      client.workspace();
      if (kind === "selection") {
        const ref = await savedSelection(root, (path) =>
          client.referenceHash(path),
        );
        selection = ref;
        // Runtime exclusions checked before offering context; task start re-reads it.
        return;
      }
      if (kind === "clearSelection") {
        selection = undefined;
        return;
      }
      if (kind === "copyTask") {
        if (current) await vscode.env.clipboard.writeText(current.taskId);
        return;
      }
      if (kind === "attach") {
        const rows = await client.tasks();
        const chosen = await vscode.window.showQuickPick(
          rows.map((row) => ({
            label: row.label,
            description: row.taskId,
            taskId: row.taskId,
          })),
          { title: "Attach existing task · no new model request" },
        );
        if (chosen) await observe(chosen.taskId);
        return;
      }
      if (kind === "inspect") {
        if (
          await consent(
            "Inspect the registered workspace structure locally? No model request or file changes.",
            "Inspect",
          )
        ) {
          workspaceRoot();
          await observe(
            await client.command({ type: "task.start", mode: "inspect" }),
          );
        }
        return;
      }
      if (kind === "resume") {
        if (!current) return;
        const task = await client.task(current.taskId),
          view = await client.recovery(task.taskId);
        if (!view.supported) {
          void vscode.window.showInformationMessage(
            "Recovery unavailable: " +
              view.reason +
              (view.nextTaskId ? " · Next task: " + view.nextTaskId : "") +
              (view.needsReconciliation
                ? " · Inspect disk/container outcomes and record RECONCILE in the Agent terminal."
                : ""),
          );
          return;
        }
        if (!task.canControl) throw new AgentError("forbidden");
        if (
          !(await consent(
            "Continue from a complete read checkpoint with a fresh model request? Prior bounded observations will be sent again; quota applies. No previous effect will replay. Remaining attempts: " +
              view.remainingAttempts +
              ". Omitted observations: " +
              view.omittedObservations,
            "Continue",
          ))
        )
          return;
        const next = await client.command({
          type: "task.resume",
          taskId: task.taskId,
          checkpointRevision: view.checkpointRevision,
          expectedControlRevision: task.controlRevision ?? 0,
          allowWorkspaceContext: true,
        });
        await observe(next);
        return;
      }
      if (kind === "reviewCommands") {
        if (!current) return;
        const rows = await client.executions(current.taskId);
        const chosen = await vscode.window.showQuickPick(
          rows.map((r) => ({
            label: COMMANDS[r.profile].join(" "),
            description: r.status,
            row: r,
          })),
          { title: "Review isolated command" },
        );
        if (!chosen) return;
        const row = chosen.row;
        watchExecution(row.taskId, row.id);
        const options =
          row.status === "pending"
            ? ["Approve isolated execution", "Reject"]
            : row.status === "running"
              ? ["Cancel container"]
              : [];
        const selected = await vscode.window.showQuickPick(options, {
          title:
            "Snapshot " +
            row.snapshotDigest +
            " · " +
            row.fileCount +
            " files / " +
            row.omittedCount +
            " omitted",
        });
        if (!selected) return;
        const task = await client.task(row.taskId);
        if (!task.canControl) throw new AgentError("forbidden");
        if (
          !(await consent(
            COMMANDS[row.profile].join(" ") +
              "\nImage: " +
              row.image +
              "\nDigest: " +
              row.digest +
              "\nNo network or live-root mounts. 60s, 256 MiB, 64 PIDs. Project scripts are untrusted. Approve separately in the Agent terminal.",
            "Confirm",
          ))
        )
          return;
        await reportEditors();
        await client.decideExecution({
          executionId: row.id,
          digest: row.digest,
          expectedControlRevision: task.controlRevision ?? 0,
          decision:
            selected === "Reject"
              ? "reject"
              : selected === "Cancel container"
                ? "cancel"
                : "approve",
        });
        watchExecution(row.taskId, row.id);
        return;
      }
      if (kind === "reviewChanges") {
        if (!current) return;
        const task = await client.task(current.taskId),
          view = await client.changes(task.taskId);
        const p = await vscode.window.showQuickPick(
          view.proposals.map((p) => ({
            label: p.operation + ": " + p.path,
            description: p.status,
            proposal: p,
          })),
          { title: "Review immutable file proposal" },
        );
        if (!p) return;
        await diffs.show(p.proposal);
        const subject = p.proposal;
        if (subject.status !== "pending") return;
        const options = [
          "Reject",
          ...(view.applyEnabled && task.status === "completed"
            ? ["Approve and apply"]
            : []),
        ];
        const decision = await vscode.window.showQuickPick(options, {
          title:
            "Review the proposed diff, then choose a decision (Esc leaves it pending)",
        });
        if (!decision) return;
        if (!task.canControl) throw new AgentError("conflict");
        const approve = decision === "Approve and apply";
        if (approve && dirtyPaths(root).includes(subject.path))
          throw new AgentError("conflict");
        if (
          !(await consent(
            `${approve ? (subject.operation === "delete" ? "DELETE this file?" : "Apply exactly this reviewed change?") : "Reject this proposal?"} ${subject.path}\nDigest: ${subject.digest}\n${approve ? "Save/close affected buffers in all editors. Then approve in the Agent terminal." : ""}`,
            approve ? "Confirm" : "Reject",
          ))
        )
          return;
        await reportEditors();
        if (approve && dirtyPaths(workspaceRoot()).includes(subject.path))
          throw new AgentError("conflict");
        await client.decideChange({
          proposalId: subject.id,
          digest: subject.digest,
          expectedControlRevision: task.controlRevision ?? 0,
          decision: approve ? "approve" : "reject",
          confirmDelete: approve && subject.operation === "delete",
        });
        error =
          "Proposal decision recorded. Use Review file changes to inspect its outcome.";
        return;
      }
      if (kind === "ask") {
        const gateway = await client.gateway();
        const models = gateway.targets.filter(
          (m) => m.kind === "model" && m.status === "verified",
        );
        if (!gateway.configured || !gateway.revision || !models.length) {
          void vscode.window.showInformationMessage(
            "Configure the shared OmniRoute profile and explicitly verify a model in OmniDesk Web → Projects first. No model probe runs automatically.",
          );
          return;
        }
        const model = await vscode.window.showQuickPick(
          models.map((m) => ({ label: m.id })),
          { title: "Choose a verified OmniRoute model" },
        );
        if (!model) return;
        const prompt = await vscode.window.showInputBox({
          title: "Ask your project",
          prompt:
            "Read-only task. Permitted excerpts may be sent to the configured model.",
          validateInput: (value) =>
            !value.trim() || value.length > 4000
              ? "Enter 1–4,000 characters."
              : undefined,
        });
        if (!prompt) return;
        const mode = await vscode.window.showQuickPick(
          [
            "Read-only answer",
            "Answer with reviewable file proposals",
            "Answer with isolated test/build proposals",
          ],
          { title: "Choose task permissions · no automatic file changes" },
        );
        if (!mode) return;
        const allowCommandProposals =
          mode === "Answer with isolated test/build proposals";
        const allowChangeProposals =
          mode === "Answer with reviewable file proposals";
        const ref = selection ? { ...selection } : undefined;
        if (ref) assertSavedReference(root, ref);
        if (
          !(await consent(
            `Send this question and bounded permitted workspace context to ${model.label}? Limit: ${gateway.contextCharacters ?? 24000} context characters. Model usage may consume quota.${ref ? " Saved selection: " + ref.path + ":" + ref.startLine + "–" + ref.endLine : " No selection attached."}`,
            "Start read-only task",
          ))
        )
          return;
        if (workspaceRoot() !== root) throw new AgentError("forbidden");
        if (ref) assertSavedReference(root, ref);
        await observe(
          await client.command({
            type: "task.start",
            mode: "read",
            modelId: model.label,
            profileRevision: gateway.revision,
            prompt,
            allowWorkspaceContext: true,
            ...(allowChangeProposals ? { allowChangeProposals: true } : {}),
            ...(allowCommandProposals ? { allowCommandProposals: true } : {}),
            ...(ref ? { contextRefs: [ref] } : {}),
          }),
        );
        return;
      }
      if (!current) return;
      const task = await client.task(current.taskId);
      if (kind === "takeControl") {
        if (
          await consent(
            "Take control of this task from the other client? That client will become an observer.",
            "Take control",
          )
        ) {
          await client.command({
            type: "task.acquire-control",
            taskId: task.taskId,
            expectedControlRevision: task.controlRevision ?? 0,
          });
          current = await client.task(task.taskId);
        }
      } else if (kind === "cancel") {
        if (!task.canControl) throw new AgentError("forbidden");
        await client.command({ type: "task.cancel", taskId: task.taskId });
        current = await client.task(task.taskId);
      }
    } catch (e) {
      error = safeError(e);
    } finally {
      busy = false;
      if (!disposed) render();
    }
  }
  const leaseTimer = setInterval(() => {
    if (!connected || !panel || !current?.canControl) return;
    const task = current;
    void client
      .command({
        type: "task.renew-control",
        taskId: task.taskId,
        expectedControlRevision: task.controlRevision ?? 0,
      })
      .catch(async (e) => {
        error = safeError(e);
        try {
          current = await client.task(task.taskId);
        } catch {}
        render();
      });
  }, 20000);
  const guardTimer = setInterval(() => {
    void reportEditors().catch((e) => {
      error = safeError(e);
      render();
    });
  }, 10000);
  context.subscriptions.push(
    vscode.workspace.registerTextDocumentContentProvider(
      "omnidesk-change",
      diffs,
    ),
    vscode.workspace.onDidChangeTextDocument(() => {
      void reportEditors().catch((e) => {
        error = safeError(e);
        render();
      });
    }),
    vscode.workspace.onDidSaveTextDocument(() => {
      void reportEditors().catch((e) => {
        error = safeError(e);
        render();
      });
    }),
    vscode.workspace.onDidCloseTextDocument(() => {
      void reportEditors().catch((e) => {
        error = safeError(e);
        render();
      });
    }),
    {
      dispose() {
        clearInterval(guardTimer);
        clearInterval(leaseTimer);
        for (const timer of outputPollers.values()) clearInterval(timer);
      },
    },
    vscode.commands.registerCommand("omnidesk.open", () => {
      try {
        workspaceRoot();
        open();
      } catch (e) {
        void vscode.window.showErrorMessage(safeError(e));
      }
    }),
    vscode.commands.registerCommand("omnidesk.attachSelection", () => {
      open();
      return action("selection");
    }),
    vscode.commands.registerCommand("omnidesk.disconnect", () =>
      action("disconnect"),
    ),
    vscode.workspace.onDidChangeWorkspaceFolders(() => {
      stream?.abort();
      connected = false;
      current = undefined;
      selection = undefined;
      activity = [];
      void client
        .forget()
        .catch((e) => {
          error = safeError(e);
        })
        .finally(render);
    }),
    {
      dispose() {
        disposed = true;
        stream?.abort();
        panel?.dispose();
      },
    },
  );
}
