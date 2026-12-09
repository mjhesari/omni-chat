import { AgentError, record, exact, string } from "@omnidesk/agent-protocol";
import { sseData } from "./framing.js";
export interface ModelToolCall {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
}
export type ModelMessage =
  | { role: "system" | "user"; content: string }
  | { role: "assistant"; content: string | null; tool_calls?: ModelToolCall[] }
  | { role: "tool"; tool_call_id: string; content: string };
export interface ToolDefinition {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}
export interface ModelTurnRequest {
  model: string;
  messages: ModelMessage[];
  tools: ToolDefinition[];
  maxOutputTokens: number;
  toolChoice?:
    "auto" | "none" | { type: "function"; function: { name: string } };
}
export type ModelDelta =
  | { type: "text.delta"; text: string }
  | {
      type: "turn.complete";
      message: Extract<ModelMessage, { role: "assistant" }>;
      finish: "stop" | "tool_calls";
    };
const bad = () => new AgentError("invalid_model_response");
/** Assemble a complete round; no fragmented call can cross the execution boundary. */
export async function* parseAgentTurn(
  body: ReadableStream<Uint8Array>,
): AsyncGenerator<ModelDelta> {
  let text = "",
    finish: "stop" | "tool_calls" | undefined,
    total = 0;
  const calls = new Map<number, { id: string; name: string; args: string }>();
  try {
    for await (const data of sseData(body)) {
      total += data.length;
      if (total > 1048576) throw bad();
      if (data.trim() === "[DONE]") {
        if (!finish) throw bad();
        const ids = new Set<string>();
        const result: ModelToolCall[] = [];
        for (let i = 0; i < calls.size; i++) {
          const c = calls.get(i);
          if (!c || !c.id || !c.name || ids.has(c.id) || c.args.length > 16000)
            throw bad();
          ids.add(c.id);
          record(JSON.parse(c.args));
          result.push({
            id: c.id,
            type: "function",
            function: { name: c.name, arguments: c.args },
          });
        }
        if (
          (finish === "tool_calls") !== !!result.length ||
          (finish === "stop" && !text.trim())
        )
          throw bad();
        yield {
          type: "turn.complete",
          message: {
            role: "assistant",
            content: text || null,
            ...(result.length ? { tool_calls: result } : {}),
          },
          finish,
        };
        return;
      }
      const event = record(JSON.parse(data));
      if (
        event.error ||
        !Array.isArray(event.choices) ||
        event.choices.length > 1
      )
        throw bad();
      for (const raw of event.choices) {
        const choice = record(raw);
        if (choice.index !== 0 || finish) throw bad();
        const delta = record(choice.delta);
        if (
          delta.function_call ||
          delta.reasoning_details ||
          delta.signature ||
          delta.thinking
        )
          throw bad();
        // Plain reasoning_content is not displayed or persisted; opaque replay formats are unsupported.
        if (delta.content != null) {
          if (typeof delta.content !== "string") throw bad();
          text += delta.content;
          if (text.length > 64000) throw bad();
          if (delta.content) yield { type: "text.delta", text: delta.content };
        }
        if (delta.tool_calls !== undefined) {
          if (!Array.isArray(delta.tool_calls) || delta.tool_calls.length > 4)
            throw bad();
          for (const item of delta.tool_calls) {
            const c = record(item);
            exact(c, ["index", "id", "type", "function"]);
            if (
              !Number.isSafeInteger(c.index) ||
              Number(c.index) < 0 ||
              Number(c.index) > 3 ||
              (c.type !== undefined && c.type !== "function")
            )
              throw bad();
            const index = Number(c.index),
              old = calls.get(index) ?? { id: "", name: "", args: "" };
            if (c.id !== undefined) {
              const next = string(c.id, 128);
              if (old.id && old.id !== next) throw bad();
              old.id = next;
            }
            const fn = record(c.function);
            exact(fn, ["name", "arguments"]);
            if (fn.name !== undefined) {
              const name = string(fn.name, 80);
              if (old.name && old.name !== name) throw bad();
              old.name = name;
            }
            if (fn.arguments !== undefined) {
              if (typeof fn.arguments !== "string") throw bad();
              old.args += fn.arguments;
              if (old.args.length > 16000) throw bad();
            }
            calls.set(index, old);
          }
        }
        if (choice.finish_reason != null) {
          if (!["stop", "tool_calls"].includes(String(choice.finish_reason)))
            throw bad();
          finish = choice.finish_reason as "stop" | "tool_calls";
        }
      }
    }
    throw bad();
  } catch {
    throw bad();
  }
}
