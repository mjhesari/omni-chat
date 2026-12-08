import type {
  ObservabilitySnapshot,
  RequestFilters,
  RequestRecord,
} from "@/lib/types/observability";

export const dayMs = 86_400_000;
export const missingGroup = "__missing__";
export const defaultRequestFilters: RequestFilters = {
  range: "7d",
  startDate: "2026-12-01",
  endDate: "2026-12-07",
  status: "all",
  target: "all",
  provider: "all",
  requestId: "",
};
export const requestStatusLabels = {
  success: "موفق",
  error: "خطا",
  cancelled: "لغوشده",
  unknown: "نامشخص",
};
export function numberLabel(value: number | undefined, locale = "fa-IR") {
  return value === undefined
    ? locale === "en-US"
      ? "Unavailable"
      : "در دسترس نیست"
    : value.toLocaleString(locale, { maximumFractionDigits: 1 });
}
export function timestampLabel(value: string) {
  return new Date(value).toISOString().replace("T", " ").slice(0, 16);
}
export function getRequestWindow(
  filters: RequestFilters,
  snapshot: Pick<ObservabilitySnapshot, "asOf" | "coverageStart">,
) {
  const end = Date.parse(snapshot.asOf);
  if (filters.range !== "custom") {
    const days = filters.range === "24h" ? 1 : filters.range === "7d" ? 7 : 30;
    return { start: end - days * dayMs, end, error: "" };
  }
  const start = Date.parse(`${filters.startDate}T00:00:00.000Z`);
  const lastDay = Date.parse(`${filters.endDate}T00:00:00.000Z`);
  const error =
    !Number.isFinite(start) || !Number.isFinite(lastDay)
      ? "تاریخ شروع و پایان را کامل کنید."
      : start > lastDay
        ? "تاریخ پایان باید پس از شروع یا برابر آن باشد."
        : filters.startDate < snapshot.coverageStart.slice(0, 10) ||
            filters.endDate > snapshot.asOf.slice(0, 10)
          ? "بازه را در محدودهٔ پوشش دادهٔ نمونه انتخاب کنید."
          : "";
  return {
    start: Math.max(start, Date.parse(snapshot.coverageStart)),
    end: Math.min(lastDay + dayMs - 1, end),
    error,
  };
}
export function filterRequests(
  records: RequestRecord[],
  filters: RequestFilters,
  window: { start: number; end: number; error: string },
) {
  if (window.error) return [];
  const query = filters.requestId.trim().toLowerCase();
  return records
    .filter((record) => {
      const timestamp = Date.parse(record.timestamp);
      return (
        timestamp >= window.start &&
        timestamp <= window.end &&
        (filters.status === "all" || record.status === filters.status) &&
        (filters.target === "all" ||
          (record.target?.id ?? missingGroup) === filters.target) &&
        (filters.provider === "all" ||
          (record.provider?.id ?? missingGroup) === filters.provider) &&
        (!query || record.requestId?.toLowerCase().includes(query))
      );
    })
    .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
}
export function summarizeRequests(records: RequestRecord[]) {
  const tokenValues = records.flatMap((record) =>
    record.tokens?.total === undefined ? [] : [record.tokens.total],
  );
  const latencies = records
    .flatMap((record) =>
      record.latencyMs === undefined ? [] : [record.latencyMs],
    )
    .sort((a, b) => a - b);
  const completed = records.filter(
    (record) => record.status === "success" || record.status === "error",
  ).length;
  const errors = records.filter((record) => record.status === "error").length;
  const middle = Math.floor(latencies.length / 2);
  return {
    requests: records.length,
    tokens: tokenValues.length
      ? tokenValues.reduce((sum, value) => sum + value, 0)
      : undefined,
    tokenCoverage: tokenValues.length,
    averageLatency: latencies.length
      ? latencies.reduce((sum, value) => sum + value, 0) / latencies.length
      : undefined,
    medianLatency: latencies.length
      ? latencies.length % 2
        ? latencies[middle]
        : (latencies[middle - 1] + latencies[middle]) / 2
      : undefined,
    latencyCoverage: latencies.length,
    errors,
    completed,
    errorRate: completed ? (errors / completed) * 100 : undefined,
  };
}
export function requestBuckets(
  records: RequestRecord[],
  window: { start: number; end: number },
) {
  const step = window.end - window.start <= dayMs ? 4 * 3_600_000 : dayMs;
  const count = Math.max(1, Math.ceil((window.end - window.start) / step));
  return Array.from({ length: count }, (_, index) => {
    const start = window.start + index * step;
    const end = Math.min(start + step, window.end);
    const rows = records.filter((record) => {
      const timestamp = Date.parse(record.timestamp);
      return (
        timestamp >= start &&
        (index === count - 1 ? timestamp <= end : timestamp < end)
      );
    });
    const summary = summarizeRequests(rows);
    return {
      start,
      end,
      ...summary,
      tokens: rows.length === 0 ? 0 : summary.tokens,
    };
  });
}
export function requestBreakdown(
  records: RequestRecord[],
  dimension: "target" | "provider",
) {
  const groups = new Map<
    string,
    {
      key: string;
      name: string;
      kind?: "model" | "combo";
      records: RequestRecord[];
    }
  >();
  for (const record of records) {
    const item = record[dimension];
    const key = item?.id ?? missingGroup;
    const group = groups.get(key) ?? {
      key,
      name: item?.name ?? "در دسترس نیست",
      kind: dimension === "target" ? record.target?.kind : undefined,
      records: [],
    };
    group.records.push(record);
    groups.set(key, group);
  }
  return [...groups.values()]
    .map(({ records: rows, ...group }) => ({
      ...group,
      ...summarizeRequests(rows),
    }))
    .sort((a, b) => b.requests - a.requests);
}
