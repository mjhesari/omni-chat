import "server-only";
import { AdapterError } from "@/lib/adapters/errors";
import {
  AgentError,
  ERROR_STATUS,
  decodeCommand,
  decodeSnapshot,
  exact,
  id,
  record,
  string,
} from "@omnidesk/agent-protocol";
import {
  sessionFor,
  requireAgentSession,
  requireCsrf,
  clearSession,
  rotateSession,
} from "./session";
import { discoverRuntime } from "./discovery";
import {
  nativeJson,
  nativeRequest,
  decodeTokens,
  sessionRequest,
} from "./runtime-client";
import { readJsonBounded } from "@/lib/server/omniroute";
import { adoptGateway } from "./profile";
import { openProject } from "./projects";
import { browseProjectFolders } from "./project-folders";
const json = (value: unknown, cookie?: string) =>
  Response.json(value, {
    headers: {
      "Cache-Control": "no-store",
      ...(cookie ? { "Set-Cookie": cookie } : {}),
    },
  });
async function input(request: Request) {
  if (
    request.headers.get("content-type")?.split(";")[0] !== "application/json" ||
    !request.body
  )
    throw new AgentError("invalid_request");
  return record(await readJsonBounded(request.body, 65536, request.signal));
}
export async function handleAgent(request: Request, segments: string[]) {
  try {
    const path = segments.join("/");
    if (request.method === "GET" && path === "session") {
      const { session, cookie } = sessionFor(request, true);
      let available = false;
      try {
        discoverRuntime(session.runtimeHome);
        available = true;
      } catch {}
      return json(
        { connected: !!session.tokens, csrf: session.csrf, available, managed: !!session.runtimeHome },
        cookie,
      );
    }
    if (request.method === "POST" && path === "projects/directories") {
      const { session } = sessionFor(request);
      requireCsrf(request, session);
      return json(await browseProjectFolders(await input(request), request.signal));
    }
    if (request.method === "POST" && path === "projects/open") {
      const { session } = sessionFor(request);
      requireCsrf(request, session);
      const value = await input(request);
      exact(value, ["path"]);
      if (session.projectOpening) throw new AgentError("busy");
      session.projectOpening = true;
      try {
        // A selection cannot abandon a live task in another tab of this session.
        if (session.tokens) {
          try {
            const current = record(await nativeJson(await sessionRequest(session, "/v1/workspaces")));
            for (const workspace of Array.isArray(current.workspaces) ? current.workspaces : []) {
              const rows = record(await nativeJson(await sessionRequest(session, "/v1/tasks?" + new URLSearchParams({ workspaceId: id(record(workspace).id) }))));
              if (Array.isArray(rows.tasks) && rows.tasks.some((task) => ["queued", "running"].includes(String(record(task).status)))) throw new AgentError("busy");
            }
          } catch (error) {
            if (!(error instanceof AgentError) || !["unauthorized", "unavailable"].includes(error.code)) throw error;
          }
        }
        return json(await openProject(session, string(value.path, 4096)), rotateSession(session));
      } finally { session.projectOpening = false; }
    }
    if (request.method === "POST" && path === "pairing/redeem") {
      const { session } = sessionFor(request);
      requireCsrf(request, session);
      const value = await input(request);
      exact(value, ["code"]);
      const destination = discoverRuntime();
      session.tokens = decodeTokens(
        await nativeJson(
          await nativeRequest(
            destination,
            "/v1/pairing/redeem",
            { code: string(value.code, 128), origin: session.origin },
            undefined,
            AbortSignal.timeout(120000),
          ),
        ),
      );
      session.runtimeId = destination.runtimeId;
      session.runtimeUrl = destination.url;
      session.runtimeHome = undefined;
      session.project = undefined;
      return json({ connected: true }, rotateSession(session));
    }
    const session = requireAgentSession(request);
    if (request.method === "POST") {
      requireCsrf(request, session);
      if (session.projectOpening) throw new AgentError("busy");
      if (path === "gateway/adopt") {
        const value = await input(request);
        exact(value, ["revision"]);
        return json(await adoptGateway(session, string(value.revision, 64)));
      }
      if (path === "gateway/probe") {
        const value = await input(request);
        exact(value, ["modelId", "revision", "consent", "operatorSelected"]);
        return json(
          await nativeJson(
            await sessionRequest(
              session,
              "/v1/gateway/probe",
              value,
              AbortSignal.timeout(100000),
            ),
          ),
        );
      }
      if (path === "disconnect") {
        try {
          await sessionRequest(session, "/v1/revoke", {});
        } finally {
          clearSession(session);
        }
        return json({ connected: false });
      }
      if (path === "executions/decide") {
        const { decodeExecutionDecision } =
          await import("@omnidesk/agent-protocol");
        return json(
          await nativeJson(
            await sessionRequest(
              session,
              "/v1/executions/decide",
              decodeExecutionDecision(await input(request)),
              AbortSignal.timeout(120000),
            ),
          ),
        );
      }
      if (path === "changes/decide") {
        const { decodeDecision } = await import("@omnidesk/agent-protocol");
        return json(
          await nativeJson(
            await sessionRequest(
              session,
              "/v1/changes/decide",
              decodeDecision(await input(request)),
              AbortSignal.timeout(120000),
            ),
          ),
        );
      }
      if (path === "commands") {
        const command = decodeCommand(await input(request));
        return json(
          await nativeJson(
            await sessionRequest(session, "/v1/commands", command),
          ),
        );
      }
      throw new AgentError("invalid_request");
    }
    if (request.method !== "GET") throw new AgentError("invalid_request");
    const query = new URL(request.url).searchParams;
    if (path === "recovery") {
      if (
        [...query.keys()].some((k) => k !== "taskId") ||
        query.getAll("taskId").length !== 1
      )
        throw new AgentError("invalid_request");
      return json(
        await nativeJson(
          await sessionRequest(
            session,
            "/v1/recovery?" +
              new URLSearchParams({ taskId: id(query.get("taskId")) }),
          ),
        ),
      );
    }
    if (path === "executor")
      return json(
        await nativeJson(await sessionRequest(session, "/v1/executor")),
      );
    if (path === "executions") {
      if (
        [...query.keys()].some((k) => k !== "taskId") ||
        query.getAll("taskId").length !== 1
      )
        throw new AgentError("invalid_request");
      return json(
        await nativeJson(
          await sessionRequest(
            session,
            "/v1/executions?" +
              new URLSearchParams({ taskId: id(query.get("taskId")) }),
          ),
        ),
      );
    }
    if (path === "changes") {
      if (
        [...query.keys()].some((key) => key !== "taskId") ||
        query.getAll("taskId").length !== 1
      )
        throw new AgentError("invalid_request");
      return json(
        await nativeJson(
          await sessionRequest(
            session,
            "/v1/changes?" +
              new URLSearchParams({ taskId: id(query.get("taskId")) }),
          ),
        ),
      );
    }
    if (path === "gateway")
      return json(
        await nativeJson(
          await sessionRequest(
            session,
            "/v1/gateway",
            undefined,
            request.signal,
          ),
        ),
      );
    if (path === "tasks") {
      if (
        [...query.keys()].some((key) => key !== "workspaceId") ||
        query.getAll("workspaceId").length !== 1
      )
        throw new AgentError("invalid_request");
      return json(
        await nativeJson(
          await sessionRequest(
            session,
            "/v1/tasks?" +
              new URLSearchParams({
                workspaceId: id(query.get("workspaceId")),
              }),
          ),
        ),
      );
    }
    if (path === "workspaces") {
      const value = record(await nativeJson(await sessionRequest(session, "/v1/workspaces")));
      return json({ ...value, workspaces: Array.isArray(value.workspaces) ? value.workspaces.map((workspace) => ({ ...record(workspace), ...session.project })) : [] });
    }
    if (["tree", "file", "search"].includes(path)) {
      const selected = new URLSearchParams();
      for (const key of query.keys()) {
        if (
          !["workspaceId", "path", "query"].includes(key) ||
          query.getAll(key).length !== 1
        )
          throw new AgentError("invalid_request");
        selected.set(key, string(query.get(key), 1000));
      }
      id(selected.get("workspaceId"));
      return json(
        await nativeJson(
          await sessionRequest(
            session,
            "/v1/" + path + "?" + selected,
            undefined,
            request.signal,
          ),
        ),
      );
    }
    if (segments[0] === "tasks" && segments.length >= 2) {
      const taskId = id(segments[1]);
      if (segments.length === 2)
        return json(
          decodeSnapshot(
            await nativeJson(
              await sessionRequest(session, "/v1/tasks/" + taskId),
            ),
          ),
        );
      if (segments.length === 3 && segments[2] === "events") {
        if (
          [...query.keys()].some((key) => key !== "afterSeq") ||
          query.getAll("afterSeq").length > 1
        )
          throw new AgentError("invalid_request");
        const after = query.get("afterSeq") ?? "0";
        if (!/^\d{1,10}$/.test(after)) throw new AgentError("invalid_request");
        const upstream = await sessionRequest(
          session,
          `/v1/tasks/${taskId}/events?afterSeq=${after}`,
          undefined,
          request.signal,
        );
        if (
          !upstream.headers
            .get("content-type")
            ?.startsWith("text/event-stream") ||
          !upstream.body
        )
          throw new AgentError("unavailable");
        return new Response(upstream.body, {
          headers: {
            "Content-Type": "text/event-stream",
            "Cache-Control": "no-store, no-transform",
            "X-Accel-Buffering": "no",
          },
        });
      }
    }
    throw new AgentError("invalid_request");
  } catch (error) {
    const safe =
      error instanceof AgentError
        ? error
        : error instanceof AdapterError &&
            [
              "forbidden",
              "invalid_request",
              "unauthorized",
              "conflict",
            ].includes(error.code)
          ? new AgentError(
              error.code as
                "forbidden" | "invalid_request" | "unauthorized" | "conflict",
            )
          : new AgentError("unavailable");
    const status = ERROR_STATUS[safe.code];
    return Response.json(
      { error: { code: safe.code } },
      { status, headers: { "Cache-Control": "no-store" } },
    );
  }
}
