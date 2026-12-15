import { lookupIndependentModel } from "@omnidesk/omniroute-client/node/operator";
import path from "node:path";
import { randomUUID } from "node:crypto";
import {
  AgentError,
  exact,
  record,
  id,
  string,
  type AgentCommand,
} from "@omnidesk/agent-protocol";
import {
  listModels,
  streamAgentTurn,
  probeToolSupport,
  MODEL_CONTRACT,
  type ModelTarget,
} from "@omnidesk/omniroute-client";
import {
  connection,
  readProfile,
  writeProfile,
  type SharedProfile,
} from "@omnidesk/omniroute-client/node/profile";
import { runTask, type EngineEvent } from "@omnidesk/agent-engine";
import type { Store } from "../storage/sqlite.js";
import type { WorkspaceFiles } from "../workspace/files.js";
import { workspaceTools, workspaceOverview, redactor } from "./tools.js";
export type ProfileConfirmation = {
  kind: "adopt" | "update" | "probe-model";
  modelId?: string;
  destination: string;
  contextCharacters: number;
  maxOutputTokens: number;
};
type ReadStart = Extract<AgentCommand["body"], { mode: "read" }>;
export class GatewayService {
  readonly filename: string;
  private pending = false;
  private probing = false;
  constructor(
    state: string,
    private store: Store,
    private files: WorkspaceFiles,
    private confirm: (action: ProfileConfirmation) => Promise<boolean>,
  ) {
    this.filename = path.join(state, "gateway-profile.json");
  }
  profile(): SharedProfile | undefined {
    try {
      return readProfile(this.filename);
    } catch (error) {
      if (
        error &&
        typeof error === "object" &&
        "code" in error &&
        error.code === "ENOENT"
      )
        return;
      throw error;
    }
  }
  private active() {
    const p = this.profile();
    if (!p?.active || p.connection.chatMode !== "gateway")
      throw new AgentError("model_unverified");
    return p;
  }
  async adopt(raw: unknown, authorize: () => void = () => {}) {
    if (this.pending) throw new AgentError("busy");
    const value = connection(raw);
    if (value.chatMode !== "gateway" || this.profile()?.active)
      throw new AgentError("conflict");
    this.pending = true;
    try {
      if (
        !(await this.confirm({
          kind: "adopt",
          destination: value.baseUrl,
          contextCharacters: 24000,
          maxOutputTokens: 1024,
        }))
      )
        throw new AgentError("forbidden");
      authorize();
      if (this.profile()?.active) throw new AgentError("conflict");
      const p: SharedProfile = {
        format: "omnidesk.gateway-profile/1",
        id: randomUUID(),
        active: false,
        connection: { ...value, revision: randomUUID() },
        contextCharacters: 24000,
        maxOutputTokens: 1024,
      };
      writeProfile(this.filename, p);
      return {
        pointer: {
          version: 2 as const,
          profilePath: this.filename,
          profileId: p.id,
        },
        revision: p.connection.revision,
      };
    } finally {
      this.pending = false;
    }
  }
  commit(raw: unknown) {
    const v = record(raw);
    exact(v, ["profileId", "revision"]);
    const p = this.profile();
    if (
      !p ||
      p.id !== id(v.profileId) ||
      p.connection.revision !== string(v.revision, 64)
    )
      throw new AgentError("conflict");
    writeProfile(this.filename, { ...p, active: true });
    return { configured: true, revision: p.connection.revision };
  }
  async update(raw: unknown, authorize: () => void = () => {}) {
    if (this.pending) throw new AgentError("busy");
    const v = record(raw);
    exact(v, ["revision", "connection"]);
    const original = this.profile(),
      value = connection(v.connection);
    if (!original?.active) throw new AgentError("conflict");
    if (v.revision !== original.connection.revision)
      throw new AgentError("conflict");
    this.pending = true;
    try {
      if (
        !(await this.confirm({
          kind: "update",
          destination: value.baseUrl,
          contextCharacters: original.contextCharacters,
          maxOutputTokens: original.maxOutputTokens,
        }))
      )
        throw new AgentError("forbidden");
      authorize();
      if (this.profile()?.connection.revision !== v.revision)
        throw new AgentError("conflict");
      writeProfile(this.filename, {
        ...original,
        connection: { ...value, revision: randomUUID() },
      });
      return { saved: true };
    } finally {
      this.pending = false;
    }
  }
  private evidence(model: string, revision: string) {
    const row = this.store.db
      .prepare("SELECT value FROM meta WHERE key=?")
      .get("cap:" + revision + ":" + model);
    if (
      row &&
      record(JSON.parse(String(row.value))).contract !== MODEL_CONTRACT
    )
      return undefined;
    return row
      ? (JSON.parse(String(row.value)) as {
          status: "verified" | "unsupported";
          testedAt: string;
          source?: "public" | "operator";
          provider?: string;
          modelId?: string;
        })
      : undefined;
  }
  async targets(signal: AbortSignal) {
    const p = this.profile();
    if (!p?.active || p.connection.chatMode !== "gateway")
      return { configured: false, targets: [] };
    const targets = await listModels(this.inference(p), signal);
    for (const row of this.store.db
      .prepare("SELECT value FROM meta WHERE key LIKE ?")
      .all("cap:" + p.connection.revision + ":%")) {
      const evidence = record(JSON.parse(String(row.value)));
      if (
        evidence.source === "operator" &&
        evidence.contract === MODEL_CONTRACT &&
        evidence.status === "verified" &&
        typeof evidence.modelId === "string" &&
        typeof evidence.provider === "string" &&
        !targets.some((t) => t.id === evidence.modelId)
      )
        targets.push({
          id: evidence.modelId,
          kind: "model",
          provider: evidence.provider,
        });
    }
    return {
      configured: true,
      revision: p.connection.revision,
      contextCharacters: p.contextCharacters,
      maxOutputTokens: p.maxOutputTokens,
      targets: targets.map((t) => ({
        ...t,
        testedAt: this.evidence(t.id, p.connection.revision)?.testedAt,
        source: this.evidence(t.id, p.connection.revision)?.source ?? "public",
        status: this.evidence(t.id, p.connection.revision)?.status ?? "unknown",
      })),
    };
  }
  private inference(p: SharedProfile) {
    return { baseUrl: p.connection.baseUrl, apiKey: p.connection.apiKey };
  }
  assertRevision(revision: string) {
    const p = this.active();
    if (p.connection.revision !== revision) throw new AgentError("conflict");
    return p;
  }
  validate(start: ReadStart) {
    if (this.probing) throw new AgentError("busy");
    const p = this.assertRevision(start.profileRevision);
    if (
      this.evidence(start.modelId, p.connection.revision)?.status !== "verified"
    )
      throw new AgentError("model_unverified");
    return {
      ...start,
      prompt: redactor([p.connection.apiKey, p.connection.managementKey])(
        start.prompt,
      ),
    };
  }
  private async member(
    p: SharedProfile,
    model: string,
    signal: AbortSignal,
  ): Promise<ModelTarget> {
    const target = (await listModels(this.inference(p), signal)).find(
      (t) => t.id === model,
    );
    if (target) return target;
    const evidence = this.evidence(model, p.connection.revision);
    if (evidence?.source === "operator" && evidence.status === "verified")
      return this.directModel(p, model, signal);
    throw new AgentError("model_unverified");
  }
  private async directModel(
    p: SharedProfile,
    model: string,
    signal: AbortSignal,
  ): Promise<ModelTarget> {
    return lookupIndependentModel(p.connection, model, signal);
  }

  async probe(
    raw: unknown,
    signal: AbortSignal,
    authorize: () => void = () => {},
  ) {
    const v = record(raw);
    exact(v, ["modelId", "revision", "consent", "operatorSelected"]);
    if (
      v.operatorSelected !== undefined &&
      typeof v.operatorSelected !== "boolean"
    )
      throw new AgentError("invalid_request");
    if (v.consent !== true) throw new AgentError("forbidden");
    const p = this.assertRevision(id(v.revision)),
      model = string(v.modelId, 500);
    if (this.probing) throw new AgentError("busy");
    this.probing = true;
    let source: "public" | "operator" = "public",
      provider = "",
      attempted = false;
    try {
      const target = (await listModels(this.inference(p), signal)).find(
        (t) => t.id === model,
      );
      if (!target) {
        if (v.operatorSelected !== true)
          throw new AgentError("model_unverified");
        const count = this.store.db
          .prepare("SELECT COUNT(*) AS n FROM meta WHERE key LIKE ?")
          .get("cap:" + p.connection.revision + ":%");
        if (Number(count?.n) > 32) throw new AgentError("limit_exceeded");
        const direct = await this.directModel(p, model, signal);
        source = "operator";
        provider = direct.provider;
        if (this.pending) throw new AgentError("busy");
        if (
          !(await this.confirm({
            kind: "probe-model",
            modelId: model,
            destination: p.connection.baseUrl,
            contextCharacters: p.contextCharacters,
            maxOutputTokens: p.maxOutputTokens,
          }))
        )
          throw new AgentError("forbidden");
      }
      attempted = true;
      await probeToolSupport(this.inference(p), model, signal, () => {
        authorize();
        this.assertRevision(p.connection.revision);
      });
      this.saveEvidence(
        model,
        p.connection.revision,
        "verified",
        source,
        provider,
      );
      return { status: "verified" };
    } catch (error) {
      if (
        attempted &&
        !(
          error instanceof AgentError &&
          ["unauthorized", "forbidden", "conflict"].includes(error.code)
        ) &&
        !signal.aborted &&
        this.profile()?.connection.revision === p.connection.revision
      )
        this.saveEvidence(
          model,
          p.connection.revision,
          "unsupported",
          source,
          provider,
        );
      throw error instanceof AgentError
        ? error
        : new AgentError("invalid_model_response");
    } finally {
      this.probing = false;
    }
  }
  private saveEvidence(
    model: string,
    revision: string,
    status: "verified" | "unsupported",
    source: "public" | "operator" = "public",
    provider = "",
  ) {
    this.store.db.prepare("INSERT OR REPLACE INTO meta VALUES (?,?)").run(
      "cap:" + revision + ":" + model,
      JSON.stringify({
        status,
        contract: MODEL_CONTRACT,
        source,
        provider,
        modelId: model,
        testedAt: new Date().toISOString(),
      }),
    );
  }
  async run(
    start: ReadStart,
    emit: (event: EngineEvent) => void,
    signal: AbortSignal,
    propose?: (
      args: import("@omnidesk/agent-engine").ToolArguments,
      signal: AbortSignal,
    ) => Promise<unknown>,
    command?: (
      args: import("@omnidesk/agent-engine").ToolArguments,
      signal: AbortSignal,
    ) => Promise<unknown>,
    recovery?: {
      context?: string;
      charge: (kind: "request" | "tool") => void;
      checkpoint: (observations: { name: string; result: unknown }[]) => void;
    },
  ) {
    const p = this.assertRevision(start.profileRevision);
    await this.member(p, start.modelId, signal);
    const redact = redactor([p.connection.apiKey, p.connection.managementKey]);
    const context: unknown[] = [];
    context.push(await workspaceOverview(this.files, redact, signal));
    const conversation: unknown[] = [];
    let previousId = start.previousTaskId;
    const conversationWorkspace = previousId ? this.store.snapshot(previousId).workspaceId : undefined;
    let remaining = 8000;
    for (let turn = 0; previousId && turn < 6 && remaining > 0; turn++) {
      const previous = this.store.snapshot(previousId);
      if (previous.workspaceId !== conversationWorkspace || previous.mode !== "read") throw new AgentError("forbidden");
      const fullPrompt = redact(previous.prompt ?? ""), fullAnswer = redact(previous.answer ?? "");
      const prompt = fullPrompt.slice(0, Math.min(1500, remaining));
      remaining -= prompt.length;
      const answer = fullAnswer.slice(0, Math.min(2500, remaining));
      remaining -= answer.length;
      conversation.unshift({ taskId: previous.taskId, status: previous.status, prompt, answer, historical: true, promptTruncated: prompt.length < fullPrompt.length, answerTruncated: answer.length < fullAnswer.length });
      previousId = previous.previousTaskId;
    }
    if (conversation.length) context.push({ untrusted_context: true, previous_conversation: conversation, olderTurnsOmitted: !!previousId, notice: "Historical conversation excerpts only. Read workspace tools to establish current file contents and effects; prior answers are not proof of applied changes." });
    for (const ref of start.contextRefs ?? []) {
      signal.throwIfAborted();
      const observed = await this.files.read(ref.path, signal);
      if (observed.sha256 !== ref.sha256) throw new AgentError("conflict");
      // Same file read supplies both the checked hash and the bounded excerpt.
      const lines = redact(observed.content).split("\n");
      if (ref.startLine > lines.length || ref.endLine > lines.length)
        throw new AgentError("invalid_request");
      const excerpt = lines.slice(ref.startLine - 1, ref.endLine).join("\n");
      const content = excerpt.slice(0, 8000);
      context.push({
        untrusted_context: true,
        source: {
          ...ref,
          endLine: ref.startLine + content.split("\n").length - 1,
        },
        content,
        truncated: excerpt.length > 8000,
      });
    }
    if (recovery?.context)
      context.push({ untrusted_context: true, recovery: recovery.context });
    await runTask(
      {
        model: start.modelId,
        prompt: start.prompt,
        allowChangeProposals: start.allowChangeProposals,
        allowCommandProposals: start.allowCommandProposals,
        contextCharacters: p.contextCharacters,
        maxOutputTokens: p.maxOutputTokens,
        ...(context.length
          ? { untrustedContext: JSON.stringify(context) }
          : {}),
      },
      {
        charge: recovery?.charge,
        checkpoint: recovery?.checkpoint,
        model: {
          streamTurn: (request, s) =>
            streamAgentTurn(
              this.inference(this.assertRevision(start.profileRevision)),
              request,
              s,
            ),
        },
        tools: workspaceTools(
          this.files,
          redact,
          start.allowChangeProposals ? propose : undefined,
          start.allowCommandProposals ? command : undefined,
        ),
        beforeRound: () => {
          this.validate(start);
        },
        emit,
        redact,
      },
      signal,
    );
  }
  redactOutput(value: string) {
    const p = this.profile();
    return redactor(p ? [p.connection.apiKey, p.connection.managementKey] : [])(
      value,
    );
  }
  outputPolicy() {
    const p = this.active(),
      secrets = [p.connection.apiKey, p.connection.managementKey];
    return {
      redact: redactor(secrets),
      hold: Math.max(128, ...secrets.map((s) => s.length + 64)),
    };
  }
}
