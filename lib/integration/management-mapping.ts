import { AdapterError } from "@/lib/adapters/errors";
import { isRecord } from "./chat-protocol";
import type {
  ManagementCatalog,
  ManagedConnection,
  ManagedCombo,
} from "@/lib/types/management";
import type { ChatTarget } from "@/lib/types/chat";
import type { LiveAnalytics } from "@/lib/types/management";
import type { RequestRecord } from "@/lib/types/observability";

export function mapAnalytics(
  value: unknown,
  from: string,
  to: string,
): LiveAnalytics {
  if (!isRecord(value) || !isRecord(value.summary))
    throw new AdapterError("invalid_response");
  const summary = value.summary;
  return {
    from,
    to,
    coverage: "unknown",
    summary: {
      requests: finite(summary.totalRequests),
      tokens: finite(summary.totalTokens),
      averageLatencyMs: finite(summary.avgLatencyMs),
      successRatePercent: finite(summary.successRatePct),
    },
    daily: rows(value, "dailyTrend").map((row) => ({
      date: requiredText(row.date),
      requests: finite(row.requests),
      tokens: finite(row.totalTokens),
    })),
    models: rows(value, "byModel").map((row) => ({
      model: requiredText(row.model),
      requests: finite(row.requests),
      tokens: finite(row.totalTokens),
    })),
    providers: rows(value, "byProvider").map((row) => ({
      provider: requiredText(row.provider),
      requests: finite(row.requests),
      tokens: finite(row.totalTokens),
    })),
  };
}
export function mapLog(row: Record<string, unknown>): RequestRecord {
  const key = requiredText(row.id);
  const timestamp = requiredText(row.timestamp);
  if (!Number.isFinite(Date.parse(timestamp)))
    throw new AdapterError("invalid_response");
  const model =
    safeText(row.comboName) ??
    safeText(row.requestedModel) ??
    safeText(row.model);
  const provider = safeText(row.provider);
  const tokens = isRecord(row.tokens) ? row.tokens : {};
  const status = finite(row.status);
  return {
    key,
    timestamp,
    target: model
      ? { id: model, name: model, kind: row.comboName ? "combo" : "model" }
      : undefined,
    provider: provider
      ? { id: provider, name: safeText(row.providerDisplay) ?? provider }
      : undefined,
    status:
      status !== undefined && status >= 400
        ? "error"
        : status !== undefined && status >= 200 && status < 300
          ? "success"
          : "unknown",
    latencyMs: finite(row.duration),
    tokens: {
      input: finite(tokens.in),
      output: finite(tokens.out),
      total: finite(tokens.total),
    },
    requestMetadata: {
      "شناسهٔ رکورد": key,
      ...(safeText(row.correlationId)
        ? { "شناسهٔ همبستگی": safeText(row.correlationId)! }
        : {}),
      ...(safeText(row.model) ? { "مدل ثبت‌شده": safeText(row.model)! } : {}),
    },
    responseMetadata: {
      ...(status !== undefined ? { "وضعیت HTTP": String(status) } : {}),
    },
  };
}

export function safeText(value: unknown, max = 500): string | undefined {
  if (typeof value !== "string" || value.length > max || !value.trim()) return;
  return value.replace(/\b(?:sk-|oma_)[A-Za-z0-9_-]{8,}\b/g, "[حذف‌شده]");
}
export function finite(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? value
    : undefined;
}
export function requiredText(value: unknown): string {
  if (typeof value !== "string" || !value.trim() || value.length > 500)
    throw new AdapterError("invalid_response");
  return value;
}
export function rows(value: unknown, key: string): Record<string, unknown>[] {
  if (
    !isRecord(value) ||
    !Array.isArray(value[key]) ||
    !value[key].every(isRecord)
  )
    throw new AdapterError("invalid_response");
  return value[key];
}
export function mapConnection(row: Record<string, unknown>): ManagedConnection {
  return {
    id: requiredText(row.id),
    providerId: requiredText(row.provider),
    name: safeText(row.name, 200),
    active: typeof row.isActive === "boolean" ? row.isActive : undefined,
    priority: finite(row.priority),
    testStatus: [
      "active",
      "success",
      "ok",
      "error",
      "failed",
      "unknown",
    ].includes(String(row.testStatus))
      ? String(row.testStatus)
      : undefined,
    updatedAt: safeText(row.updatedAt, 64),
  };
}
export function mapCombo(
  row: Record<string, unknown>,
  targets: ChatTarget[],
): ManagedCombo {
  if (!Array.isArray(row.models)) throw new AdapterError("invalid_response");
  const name = requiredText(row.name);
  return {
    id: requiredText(row.id),
    name,
    description: safeText(row.description, 2000),
    strategy: safeText(row.strategy, 100),
    invocationId: targets.find((t) => t.kind === "combo" && t.id === name)?.id,
    updatedAt: safeText(row.updatedAt, 64),
    steps: row.models.map((step) =>
      typeof step === "string"
        ? { kind: "legacy", model: safeText(step) }
        : isRecord(step)
          ? {
              kind: safeText(step.kind, 100) ?? "unknown",
              model: safeText(step.model),
              comboName: safeText(step.comboName),
              providerId: safeText(step.providerId),
              weight: finite(step.weight),
            }
          : { kind: "unknown" },
    ),
  };
}
export function mapCatalog(
  connections: Record<string, unknown>[],
  models: unknown,
  combos: Record<string, unknown>[],
  targets: ChatTarget[],
): ManagementCatalog {
  return {
    checkedAt: new Date().toISOString(),
    targets,
    connections: connections.map(mapConnection),
    combos: combos.map((row) => mapCombo(row, targets)),
    models: rows(models, "models").map((row) => {
      const id = requiredText(row.fullModel);
      return {
        id,
        providerId: requiredText(row.provider),
        displayName: safeText(row.name),
        alias: safeText(row.alias),
        contextWindow: finite(row.contextWindow),
        status:
          row.available === true
            ? "available"
            : row.available === false
              ? "unavailable"
              : "unknown",
        capabilities: row.supportsVision === true ? ["تصویر"] : undefined,
        invocationId: targets.find((t) => t.kind === "model" && t.id === id)
          ?.id,
      };
    }),
  };
}
