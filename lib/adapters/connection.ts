import { AdapterError, type AdapterErrorCode } from "./errors";
export interface ConnectionView {
  revision: string;
  name: string;
  baseUrl: string;
  hasApiKey: boolean;
  hasManagementKey: boolean;
  mode: "mock" | "gateway";
  managementEnabled: boolean;
  source: "app" | "environment" | "empty";
}
export interface ConnectionDraft {
  revision: string;
  name: string;
  baseUrl: string;
  apiKey: string;
  managementKey: string;
  clearManagementKey: boolean;
  mode: "mock" | "gateway";
  managementEnabled: boolean;
}
export interface ConnectionTest {
  chat: { ok: boolean; status: number };
  management: { ok: boolean; status: number } | null;
}
async function request<T>(
  signal: AbortSignal,
  body?: ConnectionDraft,
  test = false,
): Promise<T> {
  try {
    const response = await fetch("/api/connection" + (test ? "?test=1" : ""), {
      method: body ? "POST" : "GET",
      signal,
      credentials: "same-origin",
      cache: "no-store",
      redirect: "error",
      ...(body
        ? {
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          }
        : {}),
    });
    const value = await response.json();
    if (!response.ok)
      throw new AdapterError(
        (
          [
            "not_configured",
            "invalid_request",
            "conflict",
            "forbidden",
          ] as string[]
        ).includes(value.error?.code)
          ? (value.error.code as AdapterErrorCode)
          : "unavailable",
      );
    return value as T;
  } catch (error) {
    if (signal.aborted) throw signal.reason;
    throw error instanceof AdapterError ? error : new AdapterError("network");
  }
}
export const connectionAdapter = {
  read: (signal: AbortSignal) => request<ConnectionView>(signal),
  save: (draft: ConnectionDraft, signal: AbortSignal) =>
    request<ConnectionView>(signal, draft),
  test: (draft: ConnectionDraft, signal: AbortSignal) =>
    request<ConnectionTest>(signal, draft, true),
};
