import { AdapterError } from "@/lib/adapters/errors";
import type { ChatTarget } from "@/lib/types/chat";

export function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

/** Preserve exact invocation IDs. Media-only records are not text chat targets. */
export function normalizeTargets(value: unknown): ChatTarget[] {
  if (
    !isRecord(value) ||
    !Array.isArray(value.data) ||
    value.data.length > 10000
  )
    throw new AdapterError("invalid_response");
  const targets: ChatTarget[] = [];
  const ids = new Set<string>();
  for (const row of value.data) {
    if (
      !isRecord(row) ||
      typeof row.id !== "string" ||
      !row.id.trim() ||
      row.id.length > 500
    )
      throw new AdapterError("invalid_response");
    if (ids.has(row.id)) continue;
    ids.add(row.id);
    const modalities = isRecord(row.modalities)
      ? row.modalities.output
      : row.modalities;
    if (Array.isArray(modalities) && !modalities.includes("text")) continue;
    const capabilities = isRecord(row.capabilities) ? row.capabilities : {};
    if (capabilities.chat === false || capabilities.text === false) continue;
    targets.push({
      id: row.id,
      name: row.id,
      kind: row.owned_by === "combo" ? "combo" : "model",
      provider:
        typeof row.owned_by === "string"
          ? row.owned_by.slice(0, 100)
          : "OmniRoute",
      status: "available",
      description:
        "دریافت‌شده از درگاه · پشتیبانی تولید هنگام درخواست بررسی می‌شود",
      capabilities:
        Array.isArray(modalities) && modalities.includes("text") ? ["متن"] : [],
    });
  }
  return targets;
}

/** SSE line framing, including CR/LF split across chunks and split UTF-8. */
export async function* sseData(
  body: ReadableStream<Uint8Array>,
): AsyncGenerator<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let buffer = "";
  let data: string[] = [];
  let eventSize = 0;
  let skipLF = false;
  function line(value: string): string | undefined {
    if (value === "") {
      const result = data.length ? data.join("\n") : undefined;
      data = [];
      eventSize = 0;
      return result;
    }
    if (value.startsWith("data:")) {
      const part = value.slice(5).replace(/^ /, "");
      eventSize += part.length;
      if (eventSize > 131072) throw new AdapterError("invalid_response");
      data.push(part);
    }
  }
  try {
    while (true) {
      const chunk = await reader.read();
      const decoded = chunk.done
        ? decoder.decode()
        : decoder.decode(chunk.value, { stream: true });
      for (const character of decoded) {
        if (skipLF) {
          skipLF = false;
          if (character === "\n") continue;
        }
        if (character === "\r" || character === "\n") {
          const event = line(buffer);
          buffer = "";
          skipLF = character === "\r";
          if (event !== undefined) yield event;
        } else {
          buffer += character;
          if (buffer.length > 131072)
            throw new AdapterError("invalid_response");
        }
      }
      if (chunk.done) break;
    }
    // An unterminated final event is deliberately not treated as successful completion.
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

export async function* openAIText(
  body: ReadableStream<Uint8Array>,
): AsyncGenerator<string> {
  let size = 0;
  for await (const data of sseData(body)) {
    if (data.trim() === "[DONE]") return;
    let event: unknown;
    try {
      event = JSON.parse(data);
    } catch {
      throw new AdapterError("invalid_response");
    }
    if (!isRecord(event)) throw new AdapterError("invalid_response");
    if (event.error) throw new AdapterError("unavailable");
    if (!Array.isArray(event.choices))
      throw new AdapterError("invalid_response");
    for (const choice of event.choices) {
      if (!isRecord(choice) || !isRecord(choice.delta))
        throw new AdapterError("invalid_response");
      if (choice.index !== undefined && choice.index !== 0)
        throw new AdapterError("unsupported");
      const delta = choice.delta;
      if (
        delta.tool_calls ||
        delta.function_call ||
        choice.finish_reason === "tool_calls" ||
        choice.finish_reason === "function_call"
      )
        throw new AdapterError("unsupported");
      if (choice.finish_reason === "content_filter")
        throw new AdapterError("unavailable");
      if (delta.content == null) continue;
      if (typeof delta.content !== "string")
        throw new AdapterError("invalid_response");
      size += delta.content.length;
      if (size > 64000) throw new AdapterError("invalid_response");
      if (delta.content) yield delta.content;
    }
  }
  throw new AdapterError("invalid_response");
}

export function errorForStatus(status: number): AdapterError {
  return new AdapterError(
    status === 401
      ? "unauthorized"
      : status === 403
        ? "forbidden"
        : status === 429
          ? "rate_limited"
          : status === 400 || status === 404 || status === 422
            ? "unsupported"
            : "unavailable",
  );
}
