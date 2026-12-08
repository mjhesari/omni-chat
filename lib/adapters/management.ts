import { AdapterError, type AdapterErrorCode } from "./errors";
import { isRecord } from "@/lib/integration/chat-protocol";
import type {
  ManagementCatalog,
  LiveAnalytics,
  LiveLogPage,
  LiveTrace,
} from "@/lib/types/management";

const codes: AdapterErrorCode[] = [
  "not_recorded",
  "conflict",
  "not_configured",
  "unauthorized",
  "forbidden",
  "rate_limited",
  "network",
  "timeout",
  "invalid_response",
  "unavailable",
  "unsupported",
  "invalid_request",
];
async function request<T>(
  path: string,
  signal: AbortSignal,
  method = "GET",
  body?: unknown,
): Promise<T> {
  try {
    const response = await fetch("/api/management/" + path, {
      method,
      signal,
      cache: "no-store",
      redirect: "error",
      credentials: "same-origin",
      ...(body === undefined
        ? {}
        : {
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          }),
    });
    const value: unknown = await response.json();
    if (!response.ok) {
      const code =
        isRecord(value) &&
        isRecord(value.error) &&
        codes.includes(value.error.code as AdapterErrorCode)
          ? (value.error.code as AdapterErrorCode)
          : "unavailable";
      throw new AdapterError(code);
    }
    return value as T;
  } catch (error) {
    if (signal.aborted) throw signal.reason;
    throw error instanceof AdapterError ? error : new AdapterError("network");
  }
}
export const managementAdapter = {
  catalog: (signal: AbortSignal) =>
    request<ManagementCatalog>("catalog", signal),
  analytics: (query: string, signal: AbortSignal) =>
    request<LiveAnalytics>("analytics?" + query, signal),
  logs: (query: string, signal: AbortSignal) =>
    request<LiveLogPage>("logs?" + query, signal),
  payload: (id: string, signal: AbortSignal) =>
    request<{ recordId: string; prompt?: string; response?: string }>(
      `logs/${encodeURIComponent(id)}/payload`,
      signal,
    ),
  trace: (id: string, signal: AbortSignal) =>
    request<LiveTrace>(`trace/${encodeURIComponent(id)}`, signal),
  action: (value: unknown, signal: AbortSignal) =>
    request<{ ok: true; id: string }>("actions", signal, "POST", value),
};
