import "server-only";
import { readConnection } from "./connection-settings";
import { AdapterError } from "@/lib/adapters/errors";
import {
  gatewayConfiguration,
  liveTargets,
  readJsonBounded,
} from "./omniroute";
import { errorForStatus, isRecord } from "@/lib/integration/chat-protocol";
import {
  mapCatalog,
  rows,
  finite,
  mapAnalytics,
  mapLog,
  safeText,
} from "@/lib/integration/management-mapping";
import type { LiveLogPage, LiveTrace } from "@/lib/types/management";

/** Called only with fixed application-owned paths, never a browser-supplied URL. */
export async function managementRequest(
  path: string,
  signal: AbortSignal,
  method = "GET",
  body?: unknown,
): Promise<unknown> {
  const { base, key } = gatewayConfiguration("management");
  const deadline = AbortSignal.timeout(15000);
  const combined = AbortSignal.any([signal, deadline]);
  try {
    const response = await fetch(base + path, {
      method,
      headers: {
        Authorization: `Bearer ${key}`,
        Accept: "application/json",
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: combined,
      cache: "no-store",
      redirect: "error",
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw response.status === 404
        ? new AdapterError("not_recorded")
        : response.status === 409
          ? new AdapterError("conflict")
          : errorForStatus(response.status);
    }
    if (
      !response.body ||
      response.headers.get("content-type")?.split(";")[0].trim() !==
        "application/json"
    ) {
      await response.body?.cancel();
      throw new AdapterError("invalid_response");
    }
    try {
      return await readJsonBounded(response.body, 8 * 1024 * 1024, combined);
    } catch (error) {
      if (error instanceof AdapterError && error.code === "invalid_request")
        throw new AdapterError("invalid_response");
      throw error;
    }
  } catch (error) {
    if (deadline.aborted) throw new AdapterError("timeout");
    if (signal.aborted) throw signal.reason;
    throw error instanceof AdapterError ? error : new AdapterError("network");
  }
}
async function collection(path: string, field: string, signal: AbortSignal) {
  const result: Record<string, unknown>[] = [];
  for (let offset = 0; offset < 10000; offset += 100) {
    const page = await managementRequest(
      `${path}?limit=100&offset=${offset}`,
      signal,
    );
    const items = rows(page, field);
    const total = isRecord(page) ? finite(page.total) : undefined;
    if (
      total === undefined ||
      !Number.isInteger(total) ||
      items.length > 100 ||
      (items.length === 0 && offset < total)
    )
      throw new AdapterError("invalid_response");
    result.push(...items);
    if (result.length >= total) return result;
  }
  throw new AdapterError("unsupported");
}
export async function managementCatalog(signal: AbortSignal) {
  const [providers, models, combos, targets] = await Promise.all([
    collection("/api/providers", "connections", signal),
    managementRequest("/api/models?withLimits=1", signal),
    collection("/api/combos", "combos", signal),
    liveTargets(signal),
  ]);
  return mapCatalog(providers, models, combos, targets);
}

function allowedParams(params: URLSearchParams, names: string[]) {
  for (const key of params.keys())
    if (!names.includes(key) || params.getAll(key).length !== 1)
      throw new AdapterError("unsupported");
}
export async function managementAnalytics(
  params: URLSearchParams,
  signal: AbortSignal,
) {
  allowedParams(params, ["range", "from", "to"]);
  const range = params.get("range") ?? "1d";
  if (!["1d", "7d", "30d", "custom"].includes(range))
    throw new AdapterError("invalid_request");
  const now = new Date();
  const to = params.get("to") ?? now.toISOString();
  const from =
    params.get("from") ??
    (range === "custom"
      ? ""
      : new Date(
          now.getTime() - Number.parseInt(range) * 86400000,
        ).toISOString());
  const start = Date.parse(from),
    end = Date.parse(to);
  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    start > end ||
    end - start > 366 * 86400000
  )
    throw new AdapterError("invalid_request");
  const query = new URLSearchParams({
    range: range === "custom" ? "all" : range,
    startDate: new Date(start).toISOString(),
    endDate: new Date(end).toISOString(),
  });
  return mapAnalytics(
    await managementRequest(`/api/usage/analytics?${query}`, signal),
    new Date(start).toISOString(),
    new Date(end).toISOString(),
  );
}
export async function managementLogs(
  params: URLSearchParams,
  signal: AbortSignal,
): Promise<LiveLogPage> {
  allowedParams(params, [
    "offset",
    "limit",
    "status",
    "model",
    "provider",
    "correlationId",
  ]);
  const offset = Number(params.get("offset") ?? "0"),
    limit = Number(params.get("limit") ?? "20");
  if (
    !Number.isInteger(offset) ||
    offset < 0 ||
    offset > 100000 ||
    ![10, 20, 50].includes(limit)
  )
    throw new AdapterError("invalid_request");
  const query = new URLSearchParams({
    limit: String(limit + 1),
    offset: String(offset),
  });
  for (const key of ["status", "model", "provider", "correlationId"]) {
    const value = params.get(key);
    if (!value) continue;
    if (
      value.length > 200 ||
      (key === "status" && !["ok", "error"].includes(value))
    )
      throw new AdapterError("invalid_request");
    query.set(key, value);
  }
  const value = await managementRequest(
    `/api/usage/call-logs?${query}`,
    signal,
  );
  if (!Array.isArray(value) || !value.every(isRecord))
    throw new AdapterError("invalid_response");
  const persisted = value.filter(
    (row) => row.active !== true && row.completed !== true,
  );
  const merged = persisted.length !== value.length;
  return {
    records: persisted.slice(0, limit).map(mapLog),
    offset,
    limit,
    coverage: "window",
    hasMore: persisted.length > limit ? true : merged ? undefined : false,
  };
}
export function validId(value: string) {
  if (!/^[A-Za-z0-9_-]{1,200}$/.test(value))
    throw new AdapterError("invalid_request");
  return value;
}
function redact(value: string) {
  let text = value
    .slice(0, 64000)
    .replace(/\b(?:sk-|oma_)[A-Za-z0-9_-]{8,}\b/g, "[حذف‌شده]")
    .replace(/Bearer\s+[^\s"<>]+/gi, "Bearer [حذف‌شده]");
  for (const key of [readConnection().apiKey, readConnection().managementKey])
    if (key) text = text.replaceAll(key, "[حذف‌شده]");
  return text;
}
export async function managementPayload(id: string, signal: AbortSignal) {
  const value = await managementRequest(
    `/api/usage/call-logs/${encodeURIComponent(validId(id))}`,
    signal,
  );
  if (!isRecord(value) || value.id !== id)
    throw new AdapterError("invalid_response");
  const request =
    isRecord(value.requestBody) && Array.isArray(value.requestBody.messages)
      ? value.requestBody.messages
          .filter(isRecord)
          .filter(
            (row) =>
              ["system", "user", "assistant"].includes(String(row.role)) &&
              typeof row.content === "string",
          )
          .map((row) => `${row.role}: ${row.content}`)
          .join("\n\n")
      : undefined;
  const body = value.responseBody;
  const response =
    isRecord(body) && Array.isArray(body.choices)
      ? body.choices
          .filter(isRecord)
          .map((row) =>
            isRecord(row.message) && typeof row.message.content === "string"
              ? row.message.content
              : "",
          )
          .filter(Boolean)
          .join("\n\n")
      : undefined;
  return {
    recordId: id,
    prompt: request ? redact(request) : undefined,
    response: response ? redact(response) : undefined,
  };
}
export async function managementTrace(
  id: string,
  signal: AbortSignal,
): Promise<LiveTrace> {
  if (!/^combo-[A-Za-z0-9-]{1,190}$/.test(id))
    throw new AdapterError("invalid_request");
  const value = await managementRequest(
    `/api/usage/combo-trace/${encodeURIComponent(id)}`,
    signal,
  );
  if (
    !isRecord(value) ||
    value.invocationId !== id ||
    !Array.isArray(value.decisions) ||
    !value.decisions.every(isRecord)
  )
    throw new AdapterError("invalid_response");
  return {
    id,
    steps: value.decisions.map((row) => ({
      model: safeText(row.target),
      decision: [
        "dispatched",
        "skipped_before_dispatch",
        "not_reached",
      ].includes(String(row.decision))
        ? String(row.decision)
        : "unknown",
      reason: safeText(row.reason, 100),
    })),
  };
}
