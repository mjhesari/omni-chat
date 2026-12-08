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
  channelRequestText,
  channelResponseText,
  exact,
  id,
  record,
  string,
} from "@omnidesk/agent-protocol";
import { Store } from "./storage/sqlite.js";
import { acquireStateLock } from "./storage/lock.js";
import { Grants, hash } from "./auth/grants.js";
import { WorkspaceFiles, registerRoot } from "./workspace/files.js";
import { InspectionRuntime } from "./runtime.js";
export interface RuntimeOptions {
  stateDir: string;
  workspace: string;
  origin: string;
  confirmPairing: () => Promise<boolean>;
  now?: () => number;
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
    inspection = new InspectionRuntime(store, files, workspaceId);
    const engine = inspection;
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
          json(res, engine.accept(actor, payload));
          return;
        }
        const match = /^\/v1\/tasks\/([0-9a-f-]+)(\/events)?$/.exec(
          url.pathname,
        );
        if (req.method === "GET" && match) {
          const taskId = id(match[1]);
          engine.task(taskId);
          if (!match[2]) {
            json(res, engine.task(taskId));
            return;
          }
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
        const status = {
          invalid_request: 400,
          unauthorized: 401,
          forbidden: 403,
          conflict: 409,
          busy: 409,
          limit_exceeded: 413,
          unavailable: 503,
        }[safe.code];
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
      revokeAll: () => {
        grants.revokeAll();
        for (const row of db.db.prepare("SELECT client FROM grants").all())
          engine.abortOwner(String(row.client));
      },
      async close() {
        if (closed) return;
        closed = true;
        closing = true;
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
    server?.close();
    store?.db.close();
    await release();
    throw error;
  }
}
