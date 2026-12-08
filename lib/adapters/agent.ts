import {
  AgentError,
  decodeEvent,
  decodeSnapshot,
  id,
  record,
  string,
  type AgentCommand,
  type TaskSnapshot,
  type WorkspaceView,
  type TreeEntry,
} from "@omnidesk/agent-protocol";
import { sseData } from "@/lib/integration/chat-protocol";
let csrf = "";
async function request(path: string, signal: AbortSignal, body?: unknown) {
  try {
    const response = await fetch("/api/agent/v1/" + path, {
      method: body === undefined ? "GET" : "POST",
      signal,
      cache: "no-store",
      credentials: "same-origin",
      redirect: "error",
      ...(body === undefined
        ? {}
        : {
            headers: {
              "Content-Type": "application/json",
              "X-OmniDesk-Csrf": csrf,
            },
            body: JSON.stringify(body),
          }),
    });
    if (!response.ok) {
      let code = "unavailable";
      try {
        code = string(record(record(await response.json()).error).code);
      } catch {}
      throw new AgentError(
        [
          "unauthorized",
          "forbidden",
          "invalid_request",
          "conflict",
          "busy",
          "limit_exceeded",
        ].includes(code)
          ? (code as AgentError["code"])
          : "unavailable",
      );
    }
    return response;
  } catch (error) {
    if (signal.aborted) throw signal.reason;
    throw error instanceof AgentError ? error : new AgentError("unavailable");
  }
}
export const agentAdapter = {
  async session(signal: AbortSignal) {
    const v = record(await (await request("session", signal)).json());
    if (typeof v.connected !== "boolean" || typeof v.available !== "boolean")
      throw new AgentError("unavailable");
    csrf = string(v.csrf, 128);
    return { connected: v.connected, available: v.available };
  },
  async pair(code: string, signal: AbortSignal) {
    await request("pairing/redeem", signal, { code });
  },
  async disconnect(signal: AbortSignal) {
    await request("disconnect", signal, {});
  },
  async workspaces(signal: AbortSignal): Promise<WorkspaceView[]> {
    const v = record(await (await request("workspaces", signal)).json());
    if (!Array.isArray(v.workspaces)) throw new AgentError("unavailable");
    return v.workspaces.map((item) => {
      const row = record(item);
      if (row.readOnly !== true) throw new AgentError("unavailable");
      return { id: id(row.id), name: string(row.name, 200), readOnly: true };
    });
  },
  async tree(
    workspaceId: string,
    path: string,
    signal: AbortSignal,
  ): Promise<TreeEntry[]> {
    const v = record(
      await (
        await request(
          "tree?" +
            new URLSearchParams({ workspaceId, ...(path ? { path } : {}) }),
          signal,
        )
      ).json(),
    );
    if (!Array.isArray(v.entries)) throw new AgentError("unavailable");
    return v.entries.map((item) => {
      const row = record(item);
      if (row.kind !== "directory" && row.kind !== "file")
        throw new AgentError("unavailable");
      return {
        path: string(row.path, 1000),
        name: string(row.name, 255),
        kind: row.kind,
      };
    });
  },
  async file(workspaceId: string, path: string, signal: AbortSignal) {
    const v = record(
      await (
        await request(
          "file?" + new URLSearchParams({ workspaceId, path }),
          signal,
        )
      ).json(),
    );
    if (typeof v.content !== "string" || v.content.length > 262144)
      throw new AgentError("unavailable");
    return { path: string(v.path, 1000), content: v.content };
  },
  async search(workspaceId: string, query: string, signal: AbortSignal) {
    const v = record(
      await (
        await request(
          "search?" + new URLSearchParams({ workspaceId, query }),
          signal,
        )
      ).json(),
    );
    if (!Array.isArray(v.matches) || typeof v.truncated !== "boolean")
      throw new AgentError("unavailable");
    return {
      matches: v.matches.map((item) => {
        const row = record(item);
        if (!Number.isSafeInteger(row.line) || Number(row.line) < 1)
          throw new AgentError("unavailable");
        return {
          path: string(row.path, 1000),
          line: Number(row.line),
          text: typeof row.text === "string" ? row.text.slice(0, 300) : "",
        };
      }),
      truncated: v.truncated,
    };
  },
  async command(command: AgentCommand, signal: AbortSignal) {
    const v = record(await (await request("commands", signal, command)).json());
    if (v.accepted !== true) throw new AgentError("unavailable");
    return { taskId: id(v.taskId) };
  },
  async task(taskId: string, signal: AbortSignal): Promise<TaskSnapshot> {
    return decodeSnapshot(
      await (
        await request("tasks/" + encodeURIComponent(taskId), signal)
      ).json(),
    );
  },
  async *events(taskId: string, afterSeq: number, signal: AbortSignal) {
    const response = await request(
      `tasks/${encodeURIComponent(taskId)}/events?afterSeq=${afterSeq}`,
      signal,
    );
    if (
      !response.body ||
      !response.headers.get("content-type")?.startsWith("text/event-stream")
    )
      throw new AgentError("unavailable");
    for await (const data of sseData(response.body)) {
      const event = decodeEvent(JSON.parse(data));
      if (event.taskId !== taskId) throw new AgentError("unavailable");
      yield event;
    }
  },
};
