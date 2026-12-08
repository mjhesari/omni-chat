import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
// The kernel lock belongs to this fixed helper, not a user command. A parent
// crash closes stdin; the helper exits and the OS releases the lock automatically.
export function acquireStateLock(
  filename: string,
): Promise<{ release: () => Promise<void> }> {
  return new Promise((resolve, reject) => {
    const child = spawn(
      fileURLToPath(new URL("../reader", import.meta.url)),
      ["--lock", filename],
      {
        shell: false,
        detached: true,
        env: {},
        stdio: ["pipe", "pipe", "ignore"],
      },
    );
    let ready = false;
    let exited = false;
    const timeout = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new Error("runtime_lock_unavailable"));
    }, 3000);
    child.once("error", () => {
      clearTimeout(timeout);
      reject(new Error("runtime_lock_unavailable"));
    });
    child.once("close", () => {
      exited = true;
      clearTimeout(timeout);
      if (!ready) reject(new Error("runtime_locked"));
    });
    child.stdout.once("data", (data) => {
      if (String(data).trim() !== "locked") {
        child.kill("SIGKILL");
        reject(new Error("runtime_locked"));
        return;
      }
      ready = true;
      clearTimeout(timeout);
      resolve({
        release: async () => {
          if (exited) return;
          await new Promise<void>((done) => {
            child.once("close", () => done());
            child.stdin.end();
          });
        },
      });
    });
  });
}
