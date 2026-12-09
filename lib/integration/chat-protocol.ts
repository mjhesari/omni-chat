import {
  normalizeModels,
  sseData as portableSseData,
} from "@omnidesk/omniroute-client";
import { AdapterError } from "@/lib/adapters/errors";
import type { ChatTarget } from "@/lib/types/chat";

export function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

/** Preserve exact invocation IDs. Media-only records are not text chat targets. */
export function normalizeTargets(value: unknown): ChatTarget[] {
  try {
    const models = normalizeModels(value);
    if (!isRecord(value) || !Array.isArray(value.data))
      throw new AdapterError("invalid_response");
    const rows = new Map<string, Record<string, unknown>>();
    for (const row of value.data)
      if (isRecord(row) && typeof row.id === "string" && !rows.has(row.id))
        rows.set(row.id, row);
    return models.map((model) => {
      const row = rows.get(model.id)!;
      const modalities = isRecord(row.modalities)
        ? row.modalities.output
        : row.modalities;
      return {
        ...model,
        name: model.id,
        status: "available",
        description:
          "دریافت‌شده از درگاه · پشتیبانی تولید هنگام درخواست بررسی می‌شود",
        capabilities:
          Array.isArray(modalities) && modalities.includes("text")
            ? ["متن"]
            : [],
      };
    });
  } catch {
    throw new AdapterError("invalid_response");
  }
}

/** SSE line framing, including CR/LF split across chunks and split UTF-8. */
export async function* sseData(
  body: ReadableStream<Uint8Array>,
): AsyncGenerator<string> {
  try {
    yield* portableSseData(body);
  } catch {
    throw new AdapterError("invalid_response");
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
