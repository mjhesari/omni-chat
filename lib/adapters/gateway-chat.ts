import type { WorkspaceAdapters } from "@/lib/types/adapters";
import { AdapterError, type AdapterErrorCode } from "./errors";
import { isRecord, sseData } from "@/lib/integration/chat-protocol";
import type { ChatTarget } from "@/lib/types/chat";

const codes: AdapterErrorCode[] = [
  "invalid_request",
  "not_configured",
  "unauthorized",
  "forbidden",
  "rate_limited",
  "network",
  "timeout",
  "invalid_response",
  "unavailable",
  "unsupported",
];
function remoteError(value: unknown) {
  return new AdapterError(
    typeof value === "string" && codes.includes(value as AdapterErrorCode)
      ? (value as AdapterErrorCode)
      : "unavailable",
  );
}
async function localFetch(path: string, signal: AbortSignal, body?: unknown) {
  try {
    const response = await fetch(path, {
      method: body ? "POST" : "GET",
      signal,
      cache: "no-store",
      credentials: "same-origin",
      redirect: "error",
      ...(body
        ? {
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          }
        : {}),
    });
    if (!response.ok) {
      let code: unknown;
      try {
        const value: unknown = await response.json();
        if (isRecord(value) && isRecord(value.error)) code = value.error.code;
      } catch {}
      throw remoteError(code);
    }
    return response;
  } catch (error) {
    if (signal.aborted) throw signal.reason;
    throw error instanceof AdapterError ? error : new AdapterError("network");
  }
}

/** Only same-origin BFF endpoints. There is no gateway URL/key or Mock fallback here. */
export const gatewayChatAdapter: WorkspaceAdapters["chat"] = {
  async listTargets(signal) {
    const response = await localFetch("/api/chat/models", signal);
    let value: unknown;
    try {
      value = await response.json();
    } catch {
      throw new AdapterError("invalid_response");
    }
    if (
      !isRecord(value) ||
      !Array.isArray(value.targets) ||
      !value.targets.every(
        (target) =>
          isRecord(target) &&
          typeof target.id === "string" &&
          typeof target.name === "string" &&
          typeof target.provider === "string" &&
          (target.kind === "model" || target.kind === "combo") &&
          target.status === "available" &&
          Array.isArray(target.capabilities) &&
          typeof target.description === "string",
      )
    )
      throw new AdapterError("invalid_response");
    return value.targets as ChatTarget[];
  },
  async *streamResponse(request, signal) {
    const response = await localFetch("/api/chat", signal, {
      model: request.target.id,
      messages: request.messages
        .filter(
          (message) =>
            message.content &&
            (message.role === "user" || message.status === "complete"),
        )
        .map(({ role, content }) => ({ role, content })),
      parameters: {
        temperature: request.parameters.temperature,
        maxTokens: request.parameters.maxTokens,
        systemPrompt: request.parameters.systemPrompt,
      },
    });
    if (
      !response.headers.get("content-type")?.startsWith("text/event-stream") ||
      !response.body
    )
      throw new AdapterError("invalid_response");
    for await (const data of sseData(response.body)) {
      signal.throwIfAborted();
      let event: unknown;
      try {
        event = JSON.parse(data);
      } catch {
        throw new AdapterError("invalid_response");
      }
      if (!isRecord(event)) throw new AdapterError("invalid_response");
      if (event.type === "done") return;
      if (event.type === "error") throw remoteError(event.code);
      if (event.type !== "text" || typeof event.text !== "string")
        throw new AdapterError("invalid_response");
      yield event.text;
    }
    throw new AdapterError("invalid_response");
  },
};
