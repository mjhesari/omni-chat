import "server-only";
import { AdapterError } from "@/lib/adapters/errors";
import { validGenerationParameters } from "@/lib/generation";
import { readConnection } from "./connection-settings";
import {
  errorForStatus,
  isRecord,
  normalizeTargets,
  openAIText,
} from "@/lib/integration/chat-protocol";

export function chatMode(): "mock" | "gateway" {
  const mode = readConnection().chatMode;
  if (mode !== "gateway" && mode !== "mock")
    throw new AdapterError("not_configured");
  return mode;
}

export function managementMode(): "mock" | "gateway" {
  const mode = readConnection().managementMode;
  if (mode !== "gateway" && mode !== "mock")
    throw new AdapterError("not_configured");
  return mode;
}

export function gatewayConfiguration(
  kind: "inference" | "management" = "inference",
) {
  if ((kind === "management" ? managementMode() : chatMode()) !== "gateway")
    throw new AdapterError("not_configured");
  const settings = readConnection();
  const key =
    (kind === "management" ? settings.managementKey : "") || settings.apiKey;
  let base: URL;
  try {
    base = new URL(settings.baseUrl);
  } catch {
    throw new AdapterError("not_configured");
  }
  if (
    !key ||
    /[\r\n]/.test(key) ||
    !["http:", "https:"].includes(base.protocol) ||
    base.username ||
    base.password ||
    base.search ||
    base.hash ||
    base.pathname !== "/"
  )
    throw new AdapterError("not_configured");
  return { key, base: base.origin };
}

/** This first integration is local-only. No credential-powered public proxy. */
export function authorizeLocal(request: Request) {
  let allowed: URL;
  try {
    allowed = new URL(
      process.env.OMNIDESK_APP_ORIGIN ||
        `http://${request.headers.get("host") ?? new URL(request.url).host}`,
    );
  } catch {
    throw new AdapterError("not_configured");
  }
  // Next can reconstruct request.url with its internal listener hostname.
  // Compare the actual Host against the pinned origin or validated loopback Host.
  const host = request.headers.get("host") ?? new URL(request.url).host;
  if (
    !["localhost", "127.0.0.1", "[::1]"].includes(allowed.hostname) ||
    !["http:", "https:"].includes(allowed.protocol) ||
    allowed.username ||
    allowed.password ||
    allowed.pathname !== "/" ||
    allowed.search ||
    allowed.hash ||
    host !== allowed.host
  )
    throw new AdapterError("forbidden");
  const origin = request.headers.get("origin");
  const site = request.headers.get("sec-fetch-site");
  if (
    (origin && origin !== allowed.origin) ||
    (site && site !== "same-origin" && site !== "none") ||
    (!["GET", "HEAD"].includes(request.method) && origin !== allowed.origin)
  )
    throw new AdapterError("forbidden");
}

async function upstream(path: string, signal: AbortSignal, body?: unknown) {
  const { base, key } = gatewayConfiguration();
  let response: Response;
  try {
    response = await fetch(base + path, {
      method: body ? "POST" : "GET",
      headers: {
        Authorization: `Bearer ${key}`,
        Accept: body ? "text/event-stream" : "application/json",
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      cache: "no-store",
      redirect: "error",
      signal,
    });
  } catch {
    if (signal.aborted) throw signal.reason;
    throw new AdapterError("network");
  }
  if (!response.ok) {
    await response.body?.cancel();
    throw errorForStatus(response.status);
  }
  const mime = response.headers
    .get("content-type")
    ?.split(";")[0]
    .trim()
    .toLowerCase();
  if (
    mime !== (body ? "text/event-stream" : "application/json") ||
    !response.body
  ) {
    await response.body?.cancel();
    throw new AdapterError("invalid_response");
  }
  return response;
}

export async function readJsonBounded(
  stream: ReadableStream<Uint8Array>,
  limit = 524288,
  signal?: AbortSignal,
): Promise<unknown> {
  const reader = stream.getReader();
  const abort = () => {
    void reader.cancel().catch(() => {});
  };
  signal?.addEventListener("abort", abort, { once: true });
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    signal?.throwIfAborted();
    while (true) {
      const { done, value } = await reader.read();
      signal?.throwIfAborted();
      if (done) break;
      size += value.length;
      if (size > limit) throw new AdapterError("invalid_request");
      chunks.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.length;
    }
    try {
      return JSON.parse(
        new TextDecoder("utf-8", { fatal: true }).decode(bytes),
      );
    } catch {
      throw new AdapterError("invalid_request");
    }
  } finally {
    signal?.removeEventListener("abort", abort);
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

export async function liveTargets(signal: AbortSignal) {
  const timeout = AbortSignal.timeout(10000);
  const combined = AbortSignal.any([signal, timeout]);
  try {
    const response = await upstream("/v1/models", combined);
    return normalizeTargets(
      await readJsonBounded(response.body!, 2 * 1024 * 1024, combined),
    );
  } catch (error) {
    if (timeout.aborted) throw new AdapterError("timeout");
    if (error instanceof AdapterError && error.code === "invalid_request")
      throw new AdapterError("invalid_response");
    throw error;
  }
}

/** Validate again on the server and construct a new, allowlisted wire body. */
export function chatBody(value: unknown) {
  if (
    !isRecord(value) ||
    typeof value.model !== "string" ||
    !value.model.trim() ||
    value.model.length > 500 ||
    !validGenerationParameters(value.parameters) ||
    !Array.isArray(value.messages) ||
    !value.messages.length ||
    value.messages.length > 200
  )
    throw new AdapterError("invalid_request");
  let total = 0;
  const messages: { role: "user" | "assistant" | "system"; content: string }[] =
    [];
  if (value.parameters.systemPrompt.trim())
    messages.push({ role: "system", content: value.parameters.systemPrompt });
  for (const item of value.messages) {
    if (
      !isRecord(item) ||
      !["user", "assistant"].includes(String(item.role)) ||
      typeof item.content !== "string" ||
      item.content.length > 64000
    )
      throw new AdapterError("invalid_request");
    total += item.content.length;
    if (total > 250000) throw new AdapterError("invalid_request");
    if (item.content)
      messages.push({
        role: item.role as "user" | "assistant",
        content: item.content,
      });
  }
  if (messages.at(-1)?.role !== "user")
    throw new AdapterError("invalid_request");
  return {
    model: value.model,
    messages,
    temperature: value.parameters.temperature,
    max_tokens: value.parameters.maxTokens,
    stream: true as const,
  };
}

export async function startChat(value: unknown, signal: AbortSignal) {
  const body = chatBody(value);
  const targets = await liveTargets(signal);
  if (!targets.some((target) => target.id === body.model))
    throw new AdapterError("unsupported");
  signal.throwIfAborted();
  const response = await upstream("/v1/chat/completions", signal, body);
  return openAIText(response.body!);
}

export function safeError(error: unknown): AdapterError {
  return error instanceof AdapterError
    ? error
    : new AdapterError("unavailable");
}

export function errorResponse(error: unknown) {
  const safe = safeError(error);
  const status =
    safe.code === "not_recorded"
      ? 404
      : safe.code === "conflict"
        ? 409
        : safe.code === "forbidden"
          ? 403
          : safe.code === "unauthorized"
            ? 401
            : safe.code === "invalid_request"
              ? 400
              : safe.code === "rate_limited"
                ? 429
                : safe.code === "not_configured"
                  ? 503
                  : safe.code === "timeout"
                    ? 504
                    : 502;
  return Response.json(
    { error: { code: safe.code } },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}
