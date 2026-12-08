import path from "node:path";
import fs from "node:fs";
import os from "node:os";
import { createInterface } from "node:readline/promises";
import { createLocalRuntime } from "./server.js";
const args = process.argv.slice(2);
const flags = new Map<string, string>();
for (let i = 0; i < args.length; i += 2) {
  if (
    !["--workspace", "--origin", "--state-dir"].includes(args[i]) ||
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
const input = createInterface({ input: process.stdin, output: process.stdout });
const workspace = fs.realpathSync(path.resolve(flags.get("--workspace")!));
console.log(
  "Read-only workspace:",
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
let pending: ((allowed: boolean) => void) | undefined;
const runtime = await createLocalRuntime({
  workspace,
  origin: flags.get("--origin")!,
  stateDir:
    flags.get("--state-dir") ??
    process.env.OMNIDESK_AGENT_HOME ??
    path.join(os.homedir(), ".omnidesk-agent"),
  confirmPairing: () =>
    new Promise((resolve) => {
      pending = resolve;
      console.log(
        "Approve this browser for the displayed origin and selected workspace? Type APPROVE or DENY:",
      );
    }),
});
const pair = () =>
  console.log(
    "One-use pairing code (5 minutes; paste only into your local OmniDesk):",
    runtime.issuePairing(),
  );
pair();
console.log(
  "Runtime ready. Type PAIR for another code, REVOKE to disconnect all clients, or Ctrl+C to stop.",
);
input.on("line", (line) => {
  if (pending) {
    const resolve = pending;
    pending = undefined;
    resolve(line === "APPROVE");
  } else if (line === "PAIR") pair();
  else if (line === "REVOKE") {
    runtime.revokeAll();
    console.log("All clients revoked.");
  }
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
