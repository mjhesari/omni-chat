import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import {
  AgentError,
  type CommandProfile,
  EXECUTION_LIMITS,
} from "@omnidesk/agent-protocol";
import { BOOTSTRAP } from "./bootstrap.js";
import type { SnapshotFile } from "./snapshot.js";
export interface DockerOptions {
  executable: string;
  socket: string;
  image: string;
  configDir: string;
}
export interface ContainerResult {
  exitCode: number;
  files: { path: string; content: string }[];
  omitted: number;
}
export interface Executor {
  readonly image: string;
  ready(): Promise<void>;
  execute(
    name: string,
    profile: CommandProfile,
    files: SnapshotFile[],
    emit: (text: string) => void,
    signal: AbortSignal,
  ): Promise<ContainerResult>;
  remove(name: string): Promise<void>;
}
export function containerArguments(name: string, image: string): string[] {
  if (
    !/^omnidesk-[a-f0-9-]{36}$/.test(name) ||
    !/^sha256:[a-f0-9]{64}$/.test(image)
  )
    throw new AgentError("invalid_request");
  return [
    "create",
    "--interactive",
    "--pull=never",
    "--name",
    name,
    "--label",
    "omnidesk.executor=1",
    "--network=none",
    "--no-healthcheck",
    "--ipc=private",
    "--cgroupns=private",
    "--user=1000:1000",
    "--read-only",
    "--cap-drop=ALL",
    "--security-opt=no-new-privileges:true",
    "--pids-limit=64",
    "--cpus=1",
    "--memory=256m",
    "--memory-swap=256m",
    "--ulimit=nofile=256:256",
    "--log-driver=none",
    "--restart=no",
    "--tmpfs=/work:rw,nosuid,nodev,noexec,size=67108864,mode=1777",
    "--tmpfs=/tmp:rw,nosuid,nodev,noexec,size=16777216,mode=1777",
    "--env=NODE_OPTIONS=",
    "--entrypoint=/usr/local/bin/node",
    image,
    "--no-addons",
    "--disable-proto=throw",
    "-e",
    BOOTSTRAP,
  ];
}
export class DockerExecutor implements Executor {
  readonly image: string;
  constructor(private options: DockerOptions) {
    if (
      !path.isAbsolute(options.executable) ||
      !path.isAbsolute(options.socket) ||
      !/^sha256:[a-f0-9]{64}$/.test(options.image)
    )
      throw new AgentError("invalid_request");
    this.image = options.image;
    fs.mkdirSync(options.configDir, { recursive: true, mode: 0o700 });
    const stat = fs.lstatSync(options.configDir);
    if (
      !stat.isDirectory() ||
      stat.isSymbolicLink() ||
      (stat.mode & 0o777) !== 0o700
    )
      throw new AgentError("forbidden");
    // Empty dedicated config prevents host registry auth/helper/proxy configuration inheritance.
    const config = path.join(options.configDir, "config.json");
    try {
      const existing = fs.lstatSync(config);
      if (
        existing.isSymbolicLink() ||
        !existing.isFile() ||
        existing.nlink !== 1
      )
        throw new AgentError("forbidden");
    } catch (error) {
      if (!(
        error &&
        typeof error === "object" &&
        "code" in error &&
        error.code === "ENOENT"
      ))
        throw error;
    }
    fs.writeFileSync(config, "{}", { mode: 0o600, flag: "w" });
  }
  private args(args: string[]) {
    return [
      "--config",
      this.options.configDir,
      "--host",
      "unix://" + this.options.socket,
      ...args,
    ];
  }
  private call(
    args: string[],
    signal?: AbortSignal,
    limit = 65536,
  ): Promise<string> {
    return new Promise((resolve, reject) => {
      let result = "",
        failure = false;
      const child = spawn(this.options.executable, this.args(args), {
        shell: false,
        env: { PATH: "/usr/local/bin:/usr/bin:/bin" },
        stdio: ["ignore", "pipe", "ignore"],
      });
      const stop = () => {
        failure = true;
        child.kill("SIGKILL");
      };
      const timer = setTimeout(stop, 10000);
      signal?.addEventListener("abort", stop, { once: true });
      if (signal?.aborted) stop();
      child.stdout.on("data", (chunk: Buffer) => {
        result += chunk.toString("utf8");
        if (result.length > limit) stop();
      });
      child.on("error", () => {
        failure = true;
      });
      child.on("close", (code) => {
        clearTimeout(timer);
        signal?.removeEventListener("abort", stop);
        if (failure || code !== 0) reject(new AgentError("unavailable"));
        else resolve(result);
      });
    });
  }
  async ready() {
    try {
      if (!fs.statSync(this.options.socket).isSocket()) throw new Error();
      const info = JSON.parse(
        await this.call(["info", "--format", "{{json .}}"], undefined, 262144),
      );
      if (
        info.OSType !== "linux" ||
        !info.MemoryLimit ||
        !info.PidsLimit ||
        !Array.isArray(info.SecurityOptions) ||
        !info.SecurityOptions.some((s: string) => s.startsWith("name=seccomp"))
      )
        throw new Error();
      const values = JSON.parse(
        await this.call(["image", "inspect", this.image], undefined, 1048576),
      );
      const image = values[0],
        config = image.Config;
      if (
        image.Id !== this.image ||
        image.Os !== "linux" ||
        Object.keys(config.Volumes ?? {}).length
      )
        throw new Error();
      const safe = new Set([
        "PATH",
        "NODE_VERSION",
        "YARN_VERSION",
        "LANG",
        "LC_ALL",
        "NODE_ENV",
        "TZ",
        "PORT",
      ]);
      if (
        (config.Env ?? []).some(
          (v: string) => v.startsWith("PORT=") && !/^PORT=\d{1,5}$/.test(v),
        )
      )
        throw new Error();
      if ((config.Env ?? []).some((v: string) => !safe.has(v.split("=")[0])))
        throw new Error();
    } catch {
      throw new AgentError("unavailable");
    }
  }
  async remove(name: string) {
    if (!/^omnidesk-[a-f0-9-]{36}$/.test(name))
      throw new AgentError("invalid_request");
    // Absence is acceptable; never prune other containers.
    try {
      await this.call(["rm", "--force", name]);
    } catch {
      // Verify daemon responsiveness before treating a missing object as clean.
      try {
        await this.call(["info", "--format", "{{.OSType}}"]);
        await this.call(["container", "inspect", name]);
      } catch {
        // An explicit not-found result must be distinguished from daemon failure.
        try {
          const ids = await this.call([
            "container",
            "ls",
            "--all",
            "--filter",
            "name=^/" + name + "$",
            "--format",
            "{{.Names}}",
          ]);
          if (!ids.trim()) return;
        } catch {}
        const failure = new AgentError("unavailable");
        Object.defineProperty(failure, "cleanupFailed", { value: true });
        throw failure;
      }
      const failure = new AgentError("unavailable");
      Object.defineProperty(failure, "cleanupFailed", { value: true });
      throw failure;
    }
  }
  async execute(
    name: string,
    profile: CommandProfile,
    files: SnapshotFile[],
    emit: (text: string) => void,
    signal: AbortSignal,
  ): Promise<ContainerResult> {
    await this.ready();
    signal.throwIfAborted();
    try {
      await this.call(containerArguments(name, this.image), signal);
      signal.throwIfAborted();
      return await new Promise<ContainerResult>((resolve, reject) => {
        const child = spawn(
          this.options.executable,
          this.args(["start", "--attach", "--interactive", name]),
          {
            shell: false,
            env: { PATH: "/usr/local/bin:/usr/bin:/bin" },
            stdio: ["pipe", "pipe", "ignore"],
          },
        );
        let pending = "",
          total = 0,
          output = 0,
          result: ContainerResult | undefined,
          failure: unknown;
        const stop = (reason: unknown) => {
          if (failure) return;
          failure = reason;
          child.kill("SIGKILL");
          void this.remove(name).catch(() => {});
        };
        const abort = () => stop(new AgentError("unavailable"));
        const timer = setTimeout(
          () => stop(new AgentError("limit_exceeded")),
          EXECUTION_LIMITS.seconds * 1000,
        );
        signal.addEventListener("abort", abort, { once: true });
        if (signal.aborted) abort();
        child.stdin.on("error", () => {});
        child.on("error", () => stop(new AgentError("unavailable")));
        child.stdout.setEncoding("utf8");
        child.stdout.on("data", (chunk: string) => {
          total += Buffer.byteLength(chunk);
          if (total > 2 * 1024 * 1024) {
            stop(new AgentError("limit_exceeded"));
            return;
          }
          pending += chunk;
          let end;
          while ((end = pending.indexOf("\n")) >= 0) {
            const line = pending.slice(0, end);
            pending = pending.slice(end + 1);
            try {
              const frame = JSON.parse(line);
              if (frame.type === "output" && typeof frame.text === "string") {
                output += frame.text.length;
                if (output > EXECUTION_LIMITS.outputCharacters)
                  throw new AgentError("limit_exceeded");
                emit(frame.text);
              } else if (
                frame.type === "result" &&
                !result &&
                Number.isInteger(frame.exitCode) &&
                frame.exitCode >= 0 &&
                frame.exitCode <= 255 &&
                Array.isArray(frame.files) &&
                frame.files.length <= 128 &&
                Number.isSafeInteger(frame.omitted) &&
                frame.omitted >= 0
              ) {
                let bytes = 0;
                for (const file of frame.files) {
                  if (
                    typeof file.path !== "string" ||
                    typeof file.content !== "string" ||
                    Buffer.byteLength(file.content) > 32768
                  )
                    throw new Error();
                  bytes += Buffer.byteLength(file.content);
                }
                if (bytes > EXECUTION_LIMITS.sourceBytes) throw new Error();
                result = {
                  exitCode: frame.exitCode,
                  files: frame.files,
                  omitted: frame.omitted,
                };
              } else
                throw new AgentError(
                  frame.type === "limit" ? "limit_exceeded" : "invalid_request",
                );
            } catch (error) {
              stop(
                error instanceof AgentError
                  ? error
                  : new AgentError("invalid_request"),
              );
              return;
            }
          }
        });
        child.on("close", (code) => {
          clearTimeout(timer);
          signal.removeEventListener("abort", abort);
          if (failure) reject(failure);
          else if (code !== 0 || !result || pending)
            reject(new AgentError("unavailable"));
          else resolve(result);
        });
        child.stdin.end(
          JSON.stringify({
            profile,
            files: files.map(({ path, content }) => ({ path, content })),
          }),
        );
      });
    } finally {
      await this.remove(name);
    }
  }
}
