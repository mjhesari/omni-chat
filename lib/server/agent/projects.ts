import "server-only";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { AgentError } from "@omnidesk/agent-protocol";
import { createLocalRuntime } from "@omnidesk/local-agent/server";
import { discoverRuntime, nativeJson, nativeRequest, decodeTokens } from "@omnidesk/agent-client";
import type { AgentSession } from "./session";

const execute = promisify(execFile);
type Runtime = Awaited<ReturnType<typeof createLocalRuntime>>;
type Project = { runtime: Runtime; home: string; used: number; pairing: Promise<unknown> };
const processState = globalThis as typeof globalThis & {
  __omniProjects?: Map<string, Promise<Project>>;
};
const projects = (processState.__omniProjects ??= new Map<string, Promise<Project>>());

async function git(root: string, args: string[]) {
  try {
    const result = await execute("git", ["--no-optional-locks", "-c", "core.fsmonitor=false", "-c", "core.hooksPath=/dev/null", "-C", root, ...args], {
      timeout: 2000, maxBuffer: 8192, encoding: "utf8",
      env: { NODE_ENV: process.env.NODE_ENV, PATH: process.env.PATH, HOME: os.homedir(), GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: "/dev/null", GIT_TERMINAL_PROMPT: "0" },
    });
    return result.stdout.trim();
  } catch { return ""; }
}

export async function openProject(session: AgentSession, input: string) {
  if (!input.trim() || /[\u0000-\u001f]/.test(input)) throw new AgentError("invalid_request");
  const expanded = input.startsWith("~/") ? path.join(os.homedir(), input.slice(2)) : input;
  if (!path.isAbsolute(expanded)) throw new AgentError("invalid_request");
  let root: string, identity: fs.BigIntStats;
  try {
    root = fs.realpathSync(expanded);
    identity = fs.statSync(root, { bigint: true });
  } catch { throw new AgentError("invalid_request"); }
  if (!identity.isDirectory() || root === path.parse(root).root) throw new AgentError("invalid_request");
  const key = createHash("sha256").update(JSON.stringify([root, String(identity.dev), String(identity.ino), session.origin])).digest("hex");
  let pending = projects.get(key);
  if (!pending) {
    const previousProjects = [...projects];
    pending = (async () => {
    // Keep a bounded number of runtimes; old projects retain their SQLite history.
    for (const [id, value] of previousProjects) {
      if (id === key) continue;
      const project = await value.catch(() => undefined);
      if (project && Date.now() - project.used > 30 * 60 * 1000) {
        await project.runtime.close();
        projects.delete(id);
      }
    }
    if (projects.size > 8) throw new AgentError("busy");
      const home = path.join(process.env.OMNIDESK_PROJECTS_HOME ?? path.join(os.homedir(), ".omnidesk-agent", "projects"), key);
      const runtime = await createLocalRuntime({
        stateDir: home, workspace: root, origin: session.origin,
        allowFileChanges: true,
        // These actions are explicitly requested through the authenticated UI.
        // The runtime still validates the grant, proposal digest and control lease.
        confirmPairing: async () => true,
        confirmProfile: async () => true,
        confirmApply: async () => true,
      });
      return { runtime, home, used: Date.now(), pairing: Promise.resolve() };
    })();
    projects.set(key, pending);
    void pending.catch(() => { if (projects.get(key) === pending) projects.delete(key); });
  }
  const project = await pending;
  project.used = Date.now();
  const target = discoverRuntime(project.home);
  let tokens = session.runtimeId === target.runtimeId && session.tokens && session.tokens.expiresAt > Date.now() ? session.tokens : undefined;
  if (!tokens) {
    const pairing = project.pairing.then(async () => decodeTokens(await nativeJson(await nativeRequest(target, "/v1/pairing/redeem", {
      code: project.runtime.issuePairing(), origin: session.origin,
    }))));
    project.pairing = pairing.catch(() => {});
    tokens = await pairing;
  }
  const [repositoryRoot, branch, remote] = await Promise.all([
    git(root, ["rev-parse", "--show-toplevel"]),
    git(root, ["branch", "--show-current"]),
    git(root, ["config", "--get", "remote.origin.url"]),
  ]);
  let repository = repositoryRoot ? path.basename(repositoryRoot) : "";
  // Display a repository name, never a remote URL that could contain credentials.
  try {
    const remotePath = remote.includes("://") ? new URL(remote).pathname : /^[^@\s]+@[^:\s]+:(.+)$/.exec(remote)?.[1];
    if (remotePath) repository = remotePath.replace(/\.git$/, "").split("/").filter(Boolean).slice(-2).join("/") || repository;
  } catch {}
  // Commit the new selection only after registration and authentication succeed.
  session.tokens = tokens;
  session.runtimeId = target.runtimeId;
  session.runtimeUrl = target.url;
  session.runtimeHome = project.home;
  session.project = { rootPath: root, ...(repository ? { repository: repository.slice(0, 255) } : {}), ...(branch ? { branch: branch.slice(0, 255) } : {}) };
  return { connected: true };
}

export function touchProject(home: string) {
  for (const value of projects.values()) void value.then((project) => {
    if (project.home === home) project.used = Date.now();
  }).catch(() => {});
}
