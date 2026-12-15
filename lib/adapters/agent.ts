import {
  AgentError,
  decodeRecovery,
  decodeExecution,
  type ExecutionDecision,
  decodeProposal,
  type ChangeDecision,
  decodeEvent,
  decodeSnapshot,
  id,
  record,
  string,
  type AgentCommand,
  type TaskSnapshot,
  type WorkspaceView,
  type TreeEntry,
  type GatewayView,
  ERROR_STATUS,
} from "@omnidesk/agent-protocol";
import { sseData } from "@/lib/integration/chat-protocol";
import type { ProjectFolderListing } from "@/lib/contracts/project-folders";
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
        Object.hasOwn(ERROR_STATUS, code)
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
  async projectFolders(
    options: { path?: string; query?: string; showHidden?: boolean },
    signal: AbortSignal,
  ): Promise<ProjectFolderListing> {
    const value = record(await (await request("projects/directories", signal, options)).json());
    if (!Array.isArray(value.folders) || value.folders.length > 500 || typeof value.truncated !== "boolean")
      throw new AgentError("unavailable");
    return {
      path: string(value.path, 4096),
      parentPath: value.parentPath === null ? null : string(value.parentPath, 4096),
      rootPath: string(value.rootPath, 4096),
      homePath: string(value.homePath, 4096),
      truncated: value.truncated,
      folders: value.folders.map((item) => {
        const folder = record(item);
        return { name: string(folder.name, 255), path: string(folder.path, 4096) };
      }),
    };
  },
  async recovery(taskId: string, signal: AbortSignal) {
    return decodeRecovery(
      await (
        await request("recovery?" + new URLSearchParams({ taskId }), signal)
      ).json(),
    );
  },
  async executor(signal: AbortSignal) {
    const v = record(await (await request("executor", signal)).json());
    if (typeof v.available !== "boolean") throw new AgentError("unavailable");
    return { available: v.available };
  },
  async executions(taskId: string, signal: AbortSignal) {
    const v = record(
      await (
        await request("executions?" + new URLSearchParams({ taskId }), signal)
      ).json(),
    );
    if (!Array.isArray(v.executions) || v.executions.length > 4)
      throw new AgentError("unavailable");
    const executions = v.executions.map(decodeExecution);
    if (executions.some((e) => e.taskId !== taskId))
      throw new AgentError("forbidden");
    return executions;
  },
  async decideExecution(decision: ExecutionDecision, signal: AbortSignal) {
    return decodeExecution(
      await (await request("executions/decide", signal, decision)).json(),
    );
  },
  async changes(taskId: string, signal: AbortSignal) {
    const value = record(
      await (
        await request("changes?" + new URLSearchParams({ taskId }), signal)
      ).json(),
    );
    if (
      !Array.isArray(value.proposals) ||
      value.proposals.length > 8 ||
      typeof value.applyEnabled !== "boolean"
    )
      throw new AgentError("unavailable");
    const proposals = value.proposals.map(decodeProposal);
    if (proposals.some((p) => p.taskId !== taskId))
      throw new AgentError("forbidden");
    return { proposals, applyEnabled: value.applyEnabled };
  },
  async decideChange(decision: ChangeDecision, signal: AbortSignal) {
    return decodeProposal(
      await (await request("changes/decide", signal, decision)).json(),
    );
  },
  async tasks(workspaceId: string, signal: AbortSignal) {
    const value = record(
      await (
        await request("tasks?" + new URLSearchParams({ workspaceId }), signal)
      ).json(),
    );
    if (!Array.isArray(value.tasks) || value.tasks.length > 50)
      throw new AgentError("unavailable");
    return value.tasks.map((item) => {
      const row = record(item);
      if (row.workspaceId !== workspaceId) throw new AgentError("forbidden");
      return {
        taskId: id(row.taskId),
        mode: string(row.mode),
        status: string(row.status),
      };
    });
  },
  async gateway(signal: AbortSignal): Promise<GatewayView> {
    const v = record(await (await request("gateway", signal)).json());
    if (
      typeof v.configured !== "boolean" ||
      !Array.isArray(v.targets) ||
      v.targets.length > 10000
    )
      throw new AgentError("unavailable");
    if (v.configured) id(v.revision);
    return {
      configured: v.configured,
      revision: v.revision as string | undefined,
      contextCharacters:
        typeof v.contextCharacters === "number"
          ? v.contextCharacters
          : undefined,
      maxOutputTokens:
        typeof v.maxOutputTokens === "number" ? v.maxOutputTokens : undefined,
      targets: v.targets.map((item) => {
        const row = record(item);
        if (
          !["model", "combo"].includes(String(row.kind)) ||
          !["unknown", "verified", "unsupported", "combo_blocked"].includes(
            String(row.status),
          )
        )
          throw new AgentError("unavailable");
        return {
          id: string(row.id, 500),
          provider: string(row.provider, 100),
          kind: row.kind,
          status: row.status,
          ...(row.source === "operator" ? { source: "operator" } : {}),
        } as GatewayView["targets"][number];
      }),
    };
  },
  async adoptGateway(revision: string, signal: AbortSignal) {
    await request("gateway/adopt", signal, { revision });
  },
  async probeModel(
    modelId: string,
    revision: string,
    signal: AbortSignal,
    operatorSelected = false,
  ) {
    await request("gateway/probe", signal, {
      modelId,
      revision,
      consent: true,
      ...(operatorSelected ? { operatorSelected: true } : {}),
    });
  },
  async session(signal: AbortSignal) {
    const v = record(await (await request("session", signal)).json());
    if (typeof v.connected !== "boolean" || typeof v.available !== "boolean")
      throw new AgentError("unavailable");
    csrf = string(v.csrf, 128);
    return { connected: v.connected, available: v.available, managed: v.managed === true };
  },
  async openProject(path: string, signal: AbortSignal) {
    await request("projects/open", signal, { path });
    // Opening rotates both the HttpOnly session cookie and its CSRF secret.
    return this.session(signal);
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
      return { id: id(row.id), name: string(row.name, 255), readOnly: true,
        ...(row.rootPath !== undefined ? { rootPath: string(row.rootPath, 4096) } : {}),
        ...(row.repository !== undefined ? { repository: string(row.repository, 255) } : {}),
        ...(row.branch !== undefined ? { branch: string(row.branch, 255) } : {}),
      };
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
    let expected = afterSeq + 1;
    for await (const data of sseData(response.body)) {
      const event = decodeEvent(JSON.parse(data));
      if (event.taskId !== taskId || event.seq !== expected++)
        throw new AgentError("unavailable");
      yield event;
    }
  },
};
