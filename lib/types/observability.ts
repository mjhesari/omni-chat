/** Internal UI contract; not an OmniRoute endpoint/schema. */
export type RequestStatus = "success" | "error" | "cancelled" | "unknown";
export interface RecordedTarget {
  id: string;
  name: string;
  kind: "model" | "combo";
}
export interface RequestRecord {
  /** UI key; never used as a substitute for an absent request ID. */
  key: string;
  requestId?: string;
  timestamp: string;
  target?: RecordedTarget;
  provider?: { id: string; name: string };
  status: RequestStatus;
  latencyMs?: number;
  tokens?: { input?: number; output?: number; total?: number };
  requestMetadata?: Record<string, string>;
  responseMetadata?: Record<string, string>;
  error?: { code: string; message: string };
  /** Authored Mock log data only. Never derive this from combo members. */
  trace?: {
    model: string;
    provider: string;
    outcome: "success" | "error";
    latencyMs?: number;
    reason?: string;
  }[];
  payload?: { prompt?: string; response?: string };
}
export interface ObservabilitySnapshot {
  source: "mock" | "gateway";
  asOf: string;
  coverageStart: string;
  availability: "available" | "unavailable";
  reason?: string;
  records: RequestRecord[];
}
export type ObservabilityScenario =
  "normal" | "empty" | "unavailable" | "error";
export interface ObservabilityAdapter {
  load(
    scenario: ObservabilityScenario,
    signal: AbortSignal,
  ): Promise<ObservabilitySnapshot>;
}
export type TimeRange = "24h" | "7d" | "30d" | "custom";
export interface RequestFilters {
  range: TimeRange;
  startDate: string;
  endDate: string;
  status: "all" | RequestStatus;
  target: string;
  provider: string;
  requestId: string;
}
