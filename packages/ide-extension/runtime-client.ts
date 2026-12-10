import * as vscode from "vscode";
import {
  discoverRuntime,
  nativeRequest,
  rotateGrant,
  nativeJson,
  decodeTokens,
} from "@omnidesk/agent-client";
import {
  AgentError,
  decodeProposal,
  decodeRecovery,
  decodeExecution,
  type ExecutionDecision,
  type ChangeDecision,
  id,
  record,
  string,
  PROTOCOL,
  decodeSnapshot,
  decodeEvent,
  type AgentCommand,
  type AgentEvent,
  type GatewayView,
  type TaskSnapshot,
  type WorkspaceView,
} from "@omnidesk/agent-protocol";
import { sseData } from "@omnidesk/omniroute-client";
import { workspaceRoot } from "./workspace-context";
type Stored = {
  runtimeId: string;
  root: string;
  tokens: ReturnType<typeof decodeTokens>;
};
export class RuntimeClient {
  private session?: Stored;
  private refresh?: Promise<void>;
  private bound?: WorkspaceView;
  private generation = 0;
  constructor(private secrets: vscode.SecretStorage) {}
  private key(root: string) {
    return "omnidesk.session:" + vscode.Uri.file(root).toString();
  }
  private async destination() {
    const root = workspaceRoot();
    const target = discoverRuntime();
    if (
      !this.session ||
      this.session.root !== root ||
      this.session.runtimeId !== target.runtimeId
    )
      throw new AgentError("unauthorized");
    if (this.session.tokens.expiresAt <= Date.now() + 30000) {
      if (!this.refresh) {
        const session = this.session;
        const generation = this.generation;
        this.refresh = (async () => {
          // Remove spent refresh material before rotation. A crash requires re-pairing.
          await this.secrets.delete(this.key(root));
          await rotateGrant(
            session.tokens,
            () =>
              generation === this.generation ? this.session?.tokens : undefined,
            async (tokens) =>
              decodeTokens(
                await nativeJson(
                  await nativeRequest(target, "/v1/refresh", {
                    refreshToken: tokens.refreshToken,
                  }),
                ),
              ),
            (tokens) => {
              session.tokens = tokens;
            },
            async (tokens) => {
              await nativeRequest(target, "/v1/revoke", {}, tokens.accessToken);
            },
          );
          if (generation !== this.generation || workspaceRoot() !== root)
            throw new AgentError("unauthorized");
          await this.secrets.store(this.key(root), JSON.stringify(session));
          if (generation !== this.generation)
            await this.secrets.delete(this.key(root));
        })()
          .catch(async () => {
            if (generation === this.generation) {
              this.session = undefined;
              this.bound = undefined;
              await this.secrets.delete(this.key(root));
            }
            throw new AgentError("unauthorized");
          })
          .finally(() => {
            this.refresh = undefined;
          });
      }
      await this.refresh;
    }
    if (!this.session) throw new AgentError("unauthorized");
    return { target, tokens: this.session.tokens };
  }
  private async request(route: string, body?: unknown, signal?: AbortSignal) {
    const { target, tokens } = await this.destination();
    try {
      return await nativeRequest(
        target,
        route,
        body,
        tokens.accessToken,
        signal,
      );
    } catch (error) {
      if (
        error instanceof AgentError &&
        error.code === "unauthorized" &&
        this.session?.tokens === tokens
      )
        await this.forget();
      throw error;
    }
  }
  private async json(route: string, body?: unknown) {
    return nativeJson(await this.request(route, body));
  }
  async connect() {
    const root = workspaceRoot();
    const target = discoverRuntime();
    if (
      this.session?.root === root &&
      this.bound &&
      this.session.runtimeId === target.runtimeId
    )
      return this.bind(root);
    const raw = await this.secrets.get(this.key(root));
    if (raw) {
      try {
        const value = record(JSON.parse(raw));
        if (value.runtimeId !== target.runtimeId || value.root !== root)
          throw new AgentError("unauthorized");
        // Expired access tokens may still be refreshable; strict token shape is checked below.
        const t = record(value.tokens);
        if (!Number.isSafeInteger(t.expiresAt))
          throw new AgentError("unauthorized");
        this.session = {
          runtimeId: id(value.runtimeId),
          root,
          tokens: {
            accessToken: string(t.accessToken, 128),
            refreshToken: string(t.refreshToken, 128),
            clientId: id(t.clientId),
            expiresAt: Number(t.expiresAt),
          },
        };
        return await this.bind(root);
      } catch {
        await this.forget();
      }
    }
    if (!target.appOrigin) throw new AgentError("unavailable");
    const code = await vscode.window.showInputBox({
      title: "Pair OmniDesk Local Agent",
      prompt:
        "Enter the one-use code from the Agent terminal, then type APPROVE there. Type PAIR there for a new code.",
      password: true,
      ignoreFocusOut: true,
    });
    if (!code) return;
    if (workspaceRoot() !== root) throw new AgentError("forbidden");
    const tokens = decodeTokens(
      await nativeJson(
        await nativeRequest(
          target,
          "/v1/pairing/redeem",
          { code, origin: target.appOrigin },
          undefined,
          AbortSignal.timeout(120000),
        ),
      ),
    );
    this.session = { runtimeId: target.runtimeId, root, tokens };
    try {
      const workspace = await this.bind(root);
      await this.secrets.store(this.key(root), JSON.stringify(this.session));
      return workspace;
    } catch (error) {
      try {
        await nativeRequest(target, "/v1/revoke", {}, tokens.accessToken);
      } catch {}
      await this.forget();
      throw error;
    }
  }
  private async bind(root: string) {
    if (workspaceRoot() !== root) throw new AgentError("forbidden");
    const result = record(await this.json("/v1/workspace/bind", { root }));
    const v = record(result.workspace);
    if (v.readOnly !== true) throw new AgentError("forbidden");
    this.bound = { id: id(v.id), name: string(v.name, 200), readOnly: true };
    return this.bound;
  }
  workspace() {
    if (!this.session || !this.bound || workspaceRoot() !== this.session.root)
      throw new AgentError("unauthorized");
    return this.bound;
  }
  async referenceHash(path: string) {
    const value = record(
      await this.json(
        "/v1/file?" +
          new URLSearchParams({ workspaceId: this.workspace().id, path }),
      ),
    );
    if (
      value.path !== path ||
      typeof value.sha256 !== "string" ||
      !/^[a-f0-9]{64}$/.test(value.sha256)
    )
      throw new AgentError("unavailable");
    return value.sha256;
  }
  async gateway(): Promise<GatewayView> {
    const v = record(await this.json("/v1/gateway"));
    if (
      typeof v.configured !== "boolean" ||
      !Array.isArray(v.targets) ||
      v.targets.length > 10000
    )
      throw new AgentError("unavailable");
    return {
      configured: v.configured,
      revision: v.configured ? id(v.revision) : undefined,
      contextCharacters:
        typeof v.contextCharacters === "number"
          ? v.contextCharacters
          : undefined,
      maxOutputTokens:
        typeof v.maxOutputTokens === "number" ? v.maxOutputTokens : undefined,
      targets: v.targets.map((item): GatewayView["targets"][number] => {
        const t = record(item);
        return {
          id: string(t.id, 500),
          provider: string(t.provider, 100),
          kind: t.kind === "model" ? "model" : "combo",
          status:
            t.kind === "model" && t.status === "verified"
              ? "verified"
              : "unknown",
        };
      }),
    };
  }
  async recovery(taskId: string) {
    return decodeRecovery(
      await this.json(
        "/v1/recovery?" + new URLSearchParams({ taskId: id(taskId) }),
      ),
    );
  }
  async executions(taskId: string) {
    const v = record(
      await this.json(
        "/v1/executions?" + new URLSearchParams({ taskId: id(taskId) }),
      ),
    );
    if (!Array.isArray(v.executions) || v.executions.length > 4)
      throw new AgentError("unavailable");
    const rows = v.executions.map(decodeExecution);
    if (
      rows.some(
        (e) => e.workspaceId !== this.workspace().id || e.taskId !== taskId,
      )
    )
      throw new AgentError("forbidden");
    return rows;
  }
  async decideExecution(decision: ExecutionDecision) {
    const { target, tokens } = await this.destination();
    return decodeExecution(
      await nativeJson(
        await nativeRequest(
          target,
          "/v1/executions/decide",
          decision,
          tokens.accessToken,
          AbortSignal.timeout(120000),
        ),
      ),
    );
  }
  async reportEditors(dirty: string[]) {
    return this.json("/v1/editor-state", { dirty });
  }
  async changes(taskId: string) {
    const value = record(
      await this.json(
        "/v1/changes?" + new URLSearchParams({ taskId: id(taskId) }),
      ),
    );
    if (
      !Array.isArray(value.proposals) ||
      value.proposals.length > 8 ||
      typeof value.applyEnabled !== "boolean"
    )
      throw new AgentError("unavailable");
    const proposals = value.proposals.map(decodeProposal);
    if (
      proposals.some(
        (p) => p.taskId !== taskId || p.workspaceId !== this.workspace().id,
      )
    )
      throw new AgentError("forbidden");
    return { proposals, applyEnabled: value.applyEnabled };
  }
  async decideChange(decision: ChangeDecision) {
    const { target, tokens } = await this.destination();
    return decodeProposal(
      await nativeJson(
        await nativeRequest(
          target,
          "/v1/changes/decide",
          decision,
          tokens.accessToken,
          AbortSignal.timeout(120000),
        ),
      ),
    );
  }
  async tasks() {
    const workspaceId = this.workspace().id;
    const v = record(
      await this.json("/v1/tasks?" + new URLSearchParams({ workspaceId })),
    );
    if (!Array.isArray(v.tasks) || v.tasks.length > 50)
      throw new AgentError("unavailable");
    return v.tasks.map((item) => {
      const row = record(item);
      if (row.workspaceId !== workspaceId) throw new AgentError("forbidden");
      return {
        taskId: id(row.taskId),
        label: string(row.mode) + " · " + string(row.status),
      };
    });
  }
  async task(taskId: string): Promise<TaskSnapshot> {
    const task = decodeSnapshot(await this.json("/v1/tasks/" + id(taskId)));
    if (task.workspaceId !== this.workspace().id || task.taskId !== taskId)
      throw new AgentError("forbidden");
    return task;
  }
  async command(body: AgentCommand["body"]) {
    const v = record(
      await this.json("/v1/commands", {
        protocol: PROTOCOL,
        commandId: crypto.randomUUID(),
        workspaceId: this.workspace().id,
        body,
      }),
    );
    if (v.accepted !== true) throw new AgentError("unavailable");
    return id(v.taskId);
  }
  async *events(
    taskId: string,
    after: number,
    signal: AbortSignal,
  ): AsyncGenerator<AgentEvent> {
    const response = await this.request(
      `/v1/tasks/${id(taskId)}/events?afterSeq=${after}`,
      undefined,
      signal,
    );
    if (
      !response.body ||
      !response.headers.get("content-type")?.startsWith("text/event-stream")
    )
      throw new AgentError("unavailable");
    for await (const data of sseData(response.body)) {
      const event = decodeEvent(JSON.parse(data));
      if (
        event.taskId !== taskId ||
        event.workspaceId !== this.workspace().id ||
        event.seq !== after + 1
      )
        throw new AgentError("conflict");
      after = event.seq;
      yield event;
    }
  }
  async forget() {
    const old = this.session;
    this.generation++;
    this.session = undefined;
    this.bound = undefined;
    if (old) await this.secrets.delete(this.key(old.root));
  }
  async disconnect() {
    // Revoke only this IDE grant. A failed revoke leaves server expiry/CLI REVOKE available.
    try {
      if (this.session) await this.json("/v1/revoke", {});
    } finally {
      await this.forget();
    }
  }
}
