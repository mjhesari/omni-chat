import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import { AgentError, type ChangeProposal } from "@omnidesk/agent-protocol";
import type { RootIdentity } from "../workspace/files.js";
const executable = fileURLToPath(new URL("../writer", import.meta.url));
export function commitFile(
  root: RootIdentity,
  proposal: Pick<ChangeProposal, "path" | "operation" | "before" | "after">,
  beforeCommit: () => void | Promise<void>,
): Promise<void> {
  const old =
    proposal.before === null ? null : Buffer.from(proposal.before, "utf8");
  const post =
    proposal.after === null ? null : Buffer.from(proposal.after, "utf8");
  return new Promise((resolve, reject) => {
    const child = spawn(
      executable,
      [
        root.path,
        root.dev,
        root.ino,
        proposal.operation,
        proposal.path,
        String(old?.length ?? -1),
        String(post?.length ?? -1),
        randomBytes(16).toString("hex"),
      ],
      { shell: false, env: {}, stdio: ["pipe", "pipe", "ignore"] },
    );
    let output = "",
      ready = false,
      failure: unknown;
    const timer = setTimeout(() => {
      failure = new AgentError("unavailable");
      child.kill("SIGKILL");
    }, 5000);
    child.stdin.on("error", () => {});
    child.on("error", () => {
      failure = new AgentError("unavailable");
    });
    child.stdout.on("data", (data: Buffer) => {
      output += data.toString("utf8");
      if (output.length > 100) {
        failure = new AgentError("unavailable");
        child.kill("SIGKILL");
        return;
      }
      if (!ready && output.startsWith("ready\n")) {
        ready = true;
        void Promise.resolve()
          .then(beforeCommit)
          .then(() => {
            if (!failure) child.stdin.end("C");
          })
          .catch((error) => {
            failure = error;
            child.stdin.end();
          });
      }
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (failure) reject(failure);
      else if (code === 0 && output === "ready\napplied\n") resolve();
      else
        reject(
          new AgentError(
            code === 14
              ? "conflict"
              : code === 10
                ? "forbidden"
                : "unavailable",
          ),
        );
    });
    child.stdin.write(
      Buffer.concat([old ?? Buffer.alloc(0), post ?? Buffer.alloc(0)]),
    );
  });
}
