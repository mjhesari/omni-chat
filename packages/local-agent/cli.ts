import path from "node:path";
import fs from "node:fs";
import os from "node:os";
import { createInterface } from "node:readline/promises";
import { createLocalRuntime } from "./server.js";
const args = process.argv.slice(2);
const flags = new Map<string, string>();
for (let i = 0; i < args.length; i += 2) {
  if (
    ![
      "--workspace",
      "--origin",
      "--state-dir",
      "--file-changes",
      "--docker-executable",
      "--docker-socket",
      "--executor-image",
    ].includes(args[i]) ||
    !args[i + 1] ||
    flags.has(args[i])
  )
    throw new Error(
      "Use --workspace PATH --origin LOCAL_APP_ORIGIN [--state-dir PRIVATE_PATH]",
    );
  flags.set(args[i], args[i + 1]);
}
if (!flags.has("--workspace") || !flags.has("--origin") || !process.stdin.isTTY)
  throw new Error(
    "Run interactively: npm run agent -- --workspace PATH --origin LOCAL_APP_ORIGIN",
  );
if (flags.has("--file-changes") && flags.get("--file-changes") !== "reviewed")
  throw new Error(
    "Use --file-changes reviewed to enable individually confirmed file changes",
  );
if (
  ["--executor-image", "--docker-socket", "--docker-executable"].some((k) =>
    flags.has(k),
  ) &&
  !["--executor-image", "--docker-socket", "--docker-executable"].every((k) =>
    flags.has(k),
  )
)
  throw new Error(
    "Executor requires explicit image, absolute local socket and absolute Docker executable together",
  );
const input = createInterface({ input: process.stdin, output: process.stdout });
const workspace = fs.realpathSync(path.resolve(flags.get("--workspace")!));
console.log(
  "Selected workspace:",
  JSON.stringify(workspace),
  "\nWeb origin:",
  JSON.stringify(flags.get("--origin")),
);
if (
  (await input.question(
    "Type REGISTER to select this workspace (no commands or file changes): ",
  )) !== "REGISTER"
) {
  input.close();
  process.exit(0);
}
console.log(
  "File application:",
  flags.get("--file-changes") === "reviewed"
    ? "enabled per reviewed proposal with terminal confirmation"
    : "disabled (proposals only)",
);
let pending: ((allowed: boolean) => void) | undefined;
function confirm(label: string) {
  if (pending) return Promise.resolve(false);
  return new Promise<boolean>((resolve) => {
    const timer = setTimeout(() => {
      pending = undefined;
      resolve(false);
      console.log("Confirmation expired. Retry explicitly.");
    }, 110000);
    pending = (allowed) => {
      clearTimeout(timer);
      resolve(allowed);
    };
    console.log(label, "Type APPROVE or DENY:");
  });
}
const runtime = await createLocalRuntime({
  workspace,
  origin: flags.get("--origin")!,
  stateDir:
    flags.get("--state-dir") ??
    process.env.OMNIDESK_AGENT_HOME ??
    path.join(os.homedir(), ".omnidesk-agent"),
  allowFileChanges: flags.get("--file-changes") === "reviewed",
  confirmApply: (subject) =>
    confirm(
      JSON.stringify({
        action: "Apply exactly this reviewed single-file change",
        ...subject,
        notice:
          "Save or close affected buffers in ALL editors. Registered stale/dirty IDE guards block apply. No automatic rollback.",
      }),
    ),
  ...(flags.has("--executor-image")
    ? {
        executor: {
          image: flags.get("--executor-image")!,
          socket: flags.get("--docker-socket")!,
          executable: flags.get("--docker-executable")!,
        },
      }
    : {}),
  confirmExecution: (subject) =>
    confirm(
      JSON.stringify({
        action: "Run exactly this isolated command on a filtered COPY",
        ...subject,
        limits: { seconds: 60, memoryMiB: 256, pids: 64, network: "none" },
        notice:
          "Project scripts are untrusted. No host mounts, no automatic dependency installation or live-file application.",
      }),
    ),
  confirmPairing: () =>
    confirm(
      "Approve this local Web App or IDE client for the displayed origin and selected workspace?",
    ),
  confirmProfile: (action) =>
    confirm(
      JSON.stringify({
        action:
          action.kind === "probe-model"
            ? "Verify and allow this explicitly selected direct model, absent from the public catalog"
            : action.kind === "adopt"
              ? "Adopt shared OmniRoute profile (including management settings); runtime becomes sole profile writer"
              : "Update shared OmniRoute profile",
        destination: action.destination,
        ...(action.modelId ? { modelId: action.modelId } : {}),
        inputCharacterLimit: action.contextCharacters,
        outputTokenLimit: action.maxOutputTokens,
      }),
    ),
});
const pair = () =>
  console.log(
    "One-use pairing code (5 minutes; paste only into your local OmniDesk):",
    runtime.issuePairing(),
  );
pair();
console.log(
  "Runtime ready. Type PAIR for another code, REVOKE to disconnect all clients, CLEAR_EDITORS only after saving/closing every editor, RECONCILE <task-id> after inspecting unknown effects, or Ctrl+C to stop.",
);
input.on("line", (line) => {
  if (/^RECONCILE [0-9a-f-]{36}$/.test(line) && !pending) {
    const taskId = line.slice(10);
    void confirm(
      "Record that you inspected on-disk files and unknown container outcomes for task " +
        taskId +
        "? This does NOT apply, replay or rollback anything.",
    ).then(async (allowed) => {
      if (!allowed) return;
      try {
        await runtime.reconcileTask(taskId);
        console.log(
          "Inspection recorded. Unsupported task modes remain unsupported; no effect replayed.",
        );
      } catch {
        console.log(
          "Reconciliation blocked; restore the configured executor and inspect the task's files/container state.",
        );
      }
    });
    return;
  }
  if (line === "CLEAR_EDITORS" && !pending) {
    runtime.clearEditorGuards();
    console.log(
      "Editor guards cleared by local operator. Ensure all affected editors are saved/closed before approving a change.",
    );
    return;
  }
  if (line === "REVOKE") {
    pending?.(false);
    pending = undefined;
    runtime.revokeAll();
    console.log("All clients revoked.");
    return;
  }
  if (pending) {
    const resolve = pending;
    pending = undefined;
    resolve(line === "APPROVE");
  } else if (line === "PAIR") pair();
});
// Pairing confirmation reads stdin on redemption. No interactive command shell.
let stopping = false;
const stop = async () => {
  if (stopping) return;
  stopping = true;
  pending?.(false);
  pending = undefined;
  await runtime.close();
  input.close();
};
process.once("SIGINT", () => void stop());
process.once("SIGTERM", () => void stop());
input.on("SIGINT", () => void stop());
input.on("close", () => void stop());
