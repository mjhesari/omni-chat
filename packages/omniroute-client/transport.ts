import { AgentError } from "@omnidesk/agent-protocol";
import { normalizeModels } from "./targets.js";
import { parseAgentTurn, type ModelTurnRequest } from "./tools.js";

export interface InferenceProfile {
  baseUrl: string;
  apiKey: string;
}
export async function readBoundedJson(
  body: ReadableStream<Uint8Array>,
  limit = 2097152,
): Promise<unknown> {
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > limit) throw new AgentError("limit_exceeded");
      chunks.push(value);
    }
    const bytes = new Uint8Array(total);
    let at = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, at);
      at += chunk.length;
    }
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch (error) {
    throw error instanceof AgentError
      ? error
      : new AgentError("invalid_model_response");
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
async function upstream(
  profile: InferenceProfile,
  path: string,
  signal: AbortSignal,
  body?: unknown,
) {
  let response: Response;
  try {
    response = await fetch(profile.baseUrl + path, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        Authorization: "Bearer " + profile.apiKey,
        Accept: body === undefined ? "application/json" : "text/event-stream",
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      redirect: "error",
      cache: "no-store",
      signal,
    });
  } catch {
    signal.throwIfAborted();
    throw new AgentError("gateway_error");
  }
  if (
    !response.ok ||
    !response.body ||
    response.headers.get("content-type")?.split(";")[0].trim() !==
      (body === undefined ? "application/json" : "text/event-stream")
  ) {
    await response.body?.cancel();
    throw new AgentError("gateway_error");
  }
  return response;
}
export async function listModels(
  profile: InferenceProfile,
  signal: AbortSignal,
) {
  return normalizeModels(
    await readBoundedJson(
      (await upstream(profile, "/v1/models", signal)).body!,
    ),
  );
}
export async function* streamAgentTurn(
  profile: InferenceProfile,
  input: ModelTurnRequest,
  signal: AbortSignal,
) {
  signal.throwIfAborted();
  const response = await upstream(profile, "/v1/chat/completions", signal, {
    model: input.model,
    messages: input.messages,
    tools: input.tools,
    tool_choice: input.toolChoice ?? "auto",
    parallel_tool_calls: false,
    stream: true,
    max_tokens: input.maxOutputTokens,
  });
  yield* parseAgentTurn(response.body!);
  signal.throwIfAborted();
}
