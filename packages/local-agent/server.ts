import fs from "node:fs";
import path from "node:path";
import http, { type IncomingMessage, type ServerResponse } from "node:http";
import {
  randomUUID,
  randomBytes,
  createHmac,
  timingSafeEqual,
} from "node:crypto";
import {
  AgentError,
  ERROR_STATUS,
  channelRequestText,
  channelResponseText,
  exact,
  id,
  record,
  string,
} from "@omnidesk/agent-protocol";
import { ChangeService, type ApplyConfirmation } from "./changes/service.js";
import { DockerExecutor, type DockerOptions } from "./execution/container.js";
import {
  ExecutionService,
  type ExecutionConfirmation,
} from "./execution/service.js";
import { Store } from "./storage/sqlite.js";
import { acquireStateLock } from "./storage/lock.js";
import { Grants, hash } from "./auth/grants.js";
import { WorkspaceFiles, registerRoot } from "./workspace/files.js";
import { InspectionRuntime } from "./runtime.js";
import { GatewayService, type ProfileConfirmation } from "./model/gateway.js";
export interface RuntimeOptions {
  stateDir: string;
  workspace: string;
  origin: string;
  confirmPairing: () => Promise<boolean>;
  confirmProfile?: (action: ProfileConfirmation) => Promise<boolean>;
  now?: () => number;
  allowFileChanges?: boolean;
  executor?: Omit<DockerOptions, "configDir">;
  confirmExecution?: (subject: ExecutionConfirmation) => Promise<boolean>;
  confirmApply?: (subject: ApplyConfirmation) => Promise<boolean>;
}
async function body(req: IncomingMessage) {
  if (req.headers["content-type"]?.split(";")[0] !== "application/json")
    throw new AgentError("invalid_request");
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 65536) throw new AgentError("limit_exceeded");
    chunks.push(chunk);
  }
  try {
    return record(
      JSON.parse(
        new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)),
      ),
    );
  } catch {
    throw new AgentError("invalid_request");
  }
}
export async function createLocalRuntime(options: RuntimeOptions) {
  const [major, minor, patch] = process.versions.node.split(".").map(Number);
  if (
    !["darwin", "linux"].includes(process.platform) ||
    major !== 26 ||
    minor < 5 ||
    (minor === 5 && patch < 1)
  )
    throw new Error("runtime_requires_node_26_on_macos_or_linux");
  const origin = new URL(options.origin);
  if (
    !["127.0.0.1", "localhost", "[::1]"].includes(origin.hostname) ||
    origin.protocol !== "http:" ||
    origin.origin !== options.origin
  )
    throw new AgentError("invalid_request");
  const state = path.resolve(options.stateDir);
  fs.mkdirSync(state, { recursive: true, mode: 0o700 });
  const st = fs.lstatSync(state);
  if (
    st.isSymbolicLink() ||
    (st.mode & 0o777) !== 0o700 ||
    (process.getuid && st.uid !== process.getuid())
  )
    throw new AgentError("forbidden");
  const lock = path.join(state, "runtime.lock");
  const lockId = randomUUID();
  const heldLock = await acquireStateLock(lock);
  let store: Store | undefined;
  let server: http.Server | undefined;
  let inspection: InspectionRuntime | undefined;
  let leaseTimer: ReturnType<typeof setInterval> | undefined;
  const discovery = path.join(state, "discovery.json");
  const release = async () => {
    try {
      if (JSON.parse(fs.readFileSync(lock, "utf8")).id === lockId) {
        fs.rmSync(discovery, { force: true });
        fs.rmSync(path.join(state, "channel.key"), { force: true });
      }
    } catch {}
    await heldLock.release();
  };
  try {
    fs.writeFileSync(lock, JSON.stringify({ pid: process.pid, id: lockId }), {
      mode: 0o600,
    });
    const root = registerRoot(options.workspace, state);
    store = new Store(path.join(state, "runtime.sqlite"));
    fs.chmodSync(path.join(state, "runtime.sqlite"), 0o600);
    if (store.meta("root", JSON.stringify(root)) !== JSON.stringify(root))
      throw new AgentError("conflict");
    const transportKey = randomBytes(32).toString("hex");
    const channelFile = path.join(state, "channel.key");
    const channelTemp = channelFile + "." + lockId;
    fs.writeFileSync(channelTemp, transportKey, { mode: 0o600, flag: "wx" });
    fs.renameSync(channelTemp, channelFile);
    const sign = (text: string) =>
      createHmac("sha256", transportKey).update(text).digest("hex");
    const nonces = new Map<string, number>();
    const workspaceId = store.meta("workspaceId", randomUUID());
    const runtimeId = store.meta("runtimeId", randomUUID());
    const files = new WorkspaceFiles(root);
    const gateway = new GatewayService(
      state,
      store,
      files,
      options.confirmProfile ?? (async () => false),
    );
    const changes = new ChangeService(
      store,
      files,
      workspaceId,
      (revision) => {
        gateway.assertRevision(revision);
      },
      (text) => gateway.redactOutput(text),
      options.confirmApply,
      options.allowFileChanges === true,
      options.now ?? Date.now,
    );
    const executor = options.executor
      ? new DockerExecutor({
          ...options.executor,
          configDir: path.join(state, "docker-config"),
        })
      : undefined;
    const executions = new ExecutionService(
      store,
      files,
      workspaceId,
      changes,
      (revision) => {
        gateway.assertRevision(revision);
      },
      (text) => gateway.redactOutput(text),
      executor,
      options.confirmExecution,
      options.now ?? Date.now,
    );
    await executions.reconcile();
    inspection = new InspectionRuntime(
      store,
      files,
      workspaceId,
      gateway,
      changes,
      executions,
      options.now ?? Date.now,
    );
    const engine = inspection;
    leaseTimer = setInterval(() => engine.expireLeases(), 1000);
    leaseTimer.unref();
    const db = store;
    const grants = new Grants(
      db,
      options.now ?? Date.now,
      options.origin,
      options.confirmPairing,
    );
    let host = "";
    let closing = false;
    const json = (res: ServerResponse, value: unknown, status = 200) => {
      res.writeHead(status, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
        "X-OmniDesk-Runtime": runtimeId,
      });
      res.end(JSON.stringify(value));
    };
    server = http.createServer(async (req, res) => {
      const nonce = String(req.headers["x-omnidesk-nonce"] ?? "");
      const prove = (status: number) =>
        res.setHeader(
          "X-OmniDesk-Proof",
          sign(
            channelResponseText(
              nonce,
              req.method ?? "GET",
              req.url ?? "/",
              status,
            ),
          ),
        );
      const controller = new AbortController();
      res.on("close", () => controller.abort());
      try {
        if (closing) throw new AgentError("unavailable");
        if (
          req.headers.host !== host ||
          req.headers.origin ||
          req.headers["sec-fetch-site"]
        )
          throw new AgentError("forbidden");
        if (req.method === "GET" && req.url === "/health") {
          prove(200);
          json(res, { protocol: "omnidesk.agent/1", runtimeId });
          return;
        }
        if (req.headers["x-omnidesk-runtime"] !== runtimeId)
          throw new AgentError("forbidden");
        const payload = req.method === "POST" ? await body(req) : undefined;
        for (const [key, time] of nonces)
          if (Date.now() - time > 30000) nonces.delete(key);
        const timestamp = Number(nonce.split(".")[0]);
        const proof = String(req.headers["x-omnidesk-proof"] ?? "");
        const expected = sign(
          channelRequestText(
            nonce,
            req.method ?? "GET",
            req.url ?? "/",
            req.headers.authorization ?? "",
            hash(payload === undefined ? "" : JSON.stringify(payload)),
          ),
        );
        if (
          !/^\d{13}\.[a-f0-9]{32}$/.test(nonce) ||
          Math.abs(Date.now() - timestamp) > 30000 ||
          nonces.has(nonce) ||
          nonces.size >= 10000 ||
          !/^[a-f0-9]{64}$/.test(proof) ||
          !timingSafeEqual(
            Buffer.from(proof, "hex"),
            Buffer.from(expected, "hex"),
          )
        )
          throw new AgentError("unauthorized");
        nonces.set(nonce, Date.now());
        prove(200);
        const url = new URL(req.url ?? "/", `http://${host}`);
        if (req.method === "POST" && url.pathname === "/v1/pairing/redeem") {
          const value = payload!;
          exact(value, ["code", "origin"]);
          json(
            res,
            await grants.redeem(
              string(value.code, 128),
              string(value.origin, 200),
            ),
          );
          return;
        }
        if (req.method === "POST" && url.pathname === "/v1/refresh") {
          const value = payload!;
          exact(value, ["refreshToken"]);
          const token = grants.refresh(string(value.refreshToken, 128));
          if (!token.accessToken) {
            grants.revoke(token.clientId);
            engine.abortOwner(token.clientId);
            throw new AgentError("unauthorized");
          }
          json(res, token);
          return;
        }
        const bearer = req.headers.authorization;
        if (!bearer?.startsWith("Bearer "))
          throw new AgentError("unauthorized");
        const access = bearer.slice(7);
        const actor = grants.authenticate(access);
        engine.expireLeases();
        if (req.method === "GET" && url.pathname === "/v1/recovery") {
          if (
            [...url.searchParams.keys()].some((k) => k !== "taskId") ||
            url.searchParams.getAll("taskId").length !== 1
          )
            throw new AgentError("invalid_request");
          json(res, engine.recovery.view(id(url.searchParams.get("taskId"))));
          return;
        }
        if (req.method === "GET" && url.pathname === "/v1/executor") {
          json(res, await executions.capability());
          return;
        }
        if (req.method === "GET" && url.pathname === "/v1/executions") {
          if (
            [...url.searchParams.keys()].some((k) => k !== "taskId") ||
            url.searchParams.getAll("taskId").length !== 1
          )
            throw new AgentError("invalid_request");
          json(res, {
            executions: executions.list(id(url.searchParams.get("taskId"))),
          });
          return;
        }
        if (req.method === "POST" && url.pathname === "/v1/executions/decide") {
          json(
            res,
            await executions.decide(actor, payload, () => {
              grants.authenticate(access);
            }),
          );
          return;
        }
        if (req.method === "POST" && url.pathname === "/v1/editor-state") {
          json(res, changes.editors.update(actor, payload));
          return;
        }
        if (req.method === "GET" && url.pathname === "/v1/changes") {
          if (
            [...url.searchParams.keys()].some((key) => key !== "taskId") ||
            url.searchParams.getAll("taskId").length !== 1
          )
            throw new AgentError("invalid_request");
          json(res, {
            proposals: changes.list(id(url.searchParams.get("taskId"))),
            applyEnabled: options.allowFileChanges === true,
          });
          return;
        }
        if (req.method === "POST" && url.pathname === "/v1/changes/decide") {
          json(
            res,
            await changes.decide(actor, payload, () => {
              grants.authenticate(access);
            }),
          );
          return;
        }
        if (req.method === "POST" && url.pathname === "/v1/workspace/bind") {
          exact(payload!, ["root"]);
          const candidate = fs.realpathSync(string(payload!.root, 4096));
          const info = fs.statSync(candidate, { bigint: true });
          if (
            candidate !== root.path ||
            String(info.dev) !== root.dev ||
            String(info.ino) !== root.ino
          )
            throw new AgentError("forbidden");
          json(res, {
            workspace: {
              id: workspaceId,
              name: path.basename(root.path),
              readOnly: true,
            },
          });
          return;
        }
        if (req.method === "GET" && url.pathname === "/v1/tasks") {
          if (
            [...url.searchParams.keys()].some((key) => key !== "workspaceId") ||
            url.searchParams.getAll("workspaceId").length !== 1
          )
            throw new AgentError("invalid_request");
          engine.authorizeWorkspace(id(url.searchParams.get("workspaceId")));
          const tasks = db.db
            .prepare(
              "SELECT id FROM tasks WHERE workspace=? ORDER BY rowid DESC LIMIT 50",
            )
            .all(workspaceId);
          json(res, {
            tasks: tasks.map((row) => {
              const task = engine.task(String(row.id), actor);
              return {
                taskId: task.taskId,
                workspaceId,
                mode: task.mode,
                status: task.status,
              };
            }),
          });
          return;
        }
        if (req.method === "GET" && url.pathname === "/v1/gateway") {
          json(
            res,
            await gateway.targets(
              AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
            ),
          );
          return;
        }
        if (req.method === "POST" && url.pathname === "/v1/gateway/adopt") {
          exact(payload!, ["connection"]);
          json(
            res,
            await gateway.adopt(payload!.connection, () => {
              grants.authenticate(access);
            }),
          );
          return;
        }
        if (req.method === "POST" && url.pathname === "/v1/gateway/commit") {
          json(res, gateway.commit(payload));
          return;
        }
        if (req.method === "POST" && url.pathname === "/v1/gateway/profile") {
          json(
            res,
            await gateway.update(payload, () => {
              grants.authenticate(access);
            }),
          );
          return;
        }
        if (req.method === "POST" && url.pathname === "/v1/gateway/probe") {
          if (
            db.db
              .prepare(
                "SELECT id FROM tasks WHERE status IN ('queued','running')",
              )
              .get()
          )
            throw new AgentError("busy");
          json(
            res,
            await gateway.probe(
              payload,
              AbortSignal.any([controller.signal, AbortSignal.timeout(90000)]),
              () => {
                grants.authenticate(access);
              },
            ),
          );
          return;
        }
        if (req.method === "POST" && url.pathname === "/v1/revoke") {
          grants.revoke(actor);
          engine.abortOwner(actor);
          json(res, { ok: true });
          return;
        }
        if (req.method === "GET" && url.pathname === "/v1/workspaces") {
          json(res, {
            workspaces: [
              {
                id: workspaceId,
                name: path.basename(root.path),
                readOnly: true,
              },
            ],
          });
          return;
        }
        if (
          req.method === "GET" &&
          ["/v1/tree", "/v1/file", "/v1/search"].includes(url.pathname)
        ) {
          for (const key of url.searchParams.keys())
            if (
              !["workspaceId", "path", "query"].includes(key) ||
              url.searchParams.getAll(key).length !== 1
            )
              throw new AgentError("invalid_request");
          engine.authorizeWorkspace(
            string(url.searchParams.get("workspaceId")),
          );
          if (url.pathname === "/v1/tree")
            json(res, {
              entries: await files.tree(
                url.searchParams.get("path") ?? "",
                controller.signal,
              ),
            });
          else if (url.pathname === "/v1/file")
            json(
              res,
              await files.read(
                string(url.searchParams.get("path"), 1000),
                controller.signal,
              ),
            );
          else
            json(
              res,
              await files.search(
                string(url.searchParams.get("query"), 120),
                controller.signal,
              ),
            );
          return;
        }
        if (req.method === "POST" && url.pathname === "/v1/commands") {
          json(
            res,
            await engine.command(actor, payload, () => {
              grants.authenticate(access);
            }),
          );
          return;
        }
        const match = /^\/v1\/tasks\/([0-9a-f-]+)(\/events)?$/.exec(
          url.pathname,
        );
        if (req.method === "GET" && match) {
          const taskId = id(match[1]);
          engine.task(taskId);
          if (!match[2]) {
            json(res, engine.task(taskId, actor));
            return;
          }
          if (
            [...url.searchParams.keys()].some((key) => key !== "afterSeq") ||
            url.searchParams.getAll("afterSeq").length > 1
          )
            throw new AgentError("invalid_request");
          let seq = Number(url.searchParams.get("afterSeq") ?? 0);
          if (
            !Number.isSafeInteger(seq) ||
            seq < 0 ||
            seq > engine.task(taskId).latestSeq
          )
            throw new AgentError("invalid_request");
          res.writeHead(200, {
            "Content-Type": "text/event-stream",
            "Cache-Control": "no-store, no-transform",
            "X-OmniDesk-Runtime": runtimeId,
            "X-Accel-Buffering": "no",
          });
          while (!controller.signal.aborted && !closing) {
            grants.authenticate(access);
            for (const event of db.events(taskId, seq)) {
              seq = event.seq;
              res.write(
                `id: ${seq}\nevent: agent\ndata: ${JSON.stringify(event)}\n\n`,
              );
            }
            if (!["queued", "running"].includes(engine.task(taskId).status)) {
              res.end();
              return;
            }
            res.write(": heartbeat\n\n");
            await new Promise((resolve) => setTimeout(resolve, 100));
          }
          res.end();
          return;
        }
        throw new AgentError("invalid_request");
      } catch (error) {
        if (res.headersSent) {
          res.end();
          return;
        }
        const safe =
          error instanceof AgentError ? error : new AgentError("unavailable");
        const status = ERROR_STATUS[safe.code];
        if (!res.headersSent) prove(status);
        json(res, { error: { code: safe.code } }, status);
      }
    });
    server.requestTimeout = 10000;
    server.headersTimeout = 5000;
    await new Promise<void>((resolve, reject) => {
      server!.once("error", reject);
      server!.listen(0, "127.0.0.1", resolve);
    });
    const address = server.address() as import("node:net").AddressInfo;
    host = `127.0.0.1:${address.port}`;
    const temporary = discovery + "." + lockId;
    fs.writeFileSync(
      temporary,
      JSON.stringify({
        runtimeId,
        protocol: "omnidesk.agent/1",
        port: address.port,
        pid: process.pid,
        origin: options.origin,
      }),
      { mode: 0o600, flag: "wx" },
    );
    fs.renameSync(temporary, discovery);
    let closed = false;
    return {
      runtimeId,
      transportKey,
      workspaceId,
      address: address.address,
      url: `http://${host}`,
      issuePairing: () => grants.issue(),
      clearEditorGuards: () => changes.editors.clear(),
      reconcileTask: async (taskId: string) => {
        engine.task(id(taskId));
        await executions.reconcileTask(taskId);
        engine.recovery.reconcile(taskId);
      },
      revokeAll: () => {
        grants.revokeAll();
        for (const row of db.db.prepare("SELECT client FROM grants").all())
          engine.abortOwner(String(row.client));
      },
      async close() {
        if (closed) return;
        closed = true;
        closing = true;
        clearInterval(leaseTimer);
        await engine.stop();
        await new Promise<void>((resolve) => {
          server!.close(() => resolve());
          server!.closeAllConnections();
        });
        db.db.close();
        await release();
      },
    };
  } catch (error) {
    clearInterval(leaseTimer);
    server?.close();
    store?.db.close();
    await release();
    throw error;
  }
}
