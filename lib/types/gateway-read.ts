import type { RequestRecord, RequestStatus } from "./observability";

/** Proposed normalized read contract. No HTTP implementation is enabled yet. */
export type GatewayData<T> =
  | { availability: "available"; source: "gateway"; data: T }
  | {
      availability: "unavailable";
      reason: "unsupported" | "unsupported_filters" | "not_recorded";
      message: string;
    };

export interface GatewayReadQuery {
  from: string;
  to: string;
  targetId?: string;
  providerId?: string;
  status?: RequestStatus;
  requestId?: string;
}

export interface UsageSummary {
  from: string;
  to: string;
  requestCount?: number;
  tokenCount?: number;
  averageLatencyMs?: number;
  medianLatencyMs?: number;
  errorRatePercent?: number;
  /** Completeness is explicit; a page of logs is never a full usage summary. */
  coverage: "complete" | "partial" | "unknown";
}

export interface RequestLogPage {
  records: RequestRecord[];
  offset: number;
  limit: number;
  /** Omit counts/continuation when upstream does not provide sufficient evidence. */
  total?: number;
  hasMore?: boolean;
}

export interface GatewayReadPort {
  getUsageSummary(
    query: GatewayReadQuery,
    signal: AbortSignal,
  ): Promise<GatewayData<UsageSummary>>;
  listRequests(
    query: GatewayReadQuery & { offset: number; limit: number },
    signal: AbortSignal,
  ): Promise<GatewayData<RequestLogPage>>;
  /** Payload requires a separate authorized reveal; list calls must not fetch it. */
  getRequestDetail(
    requestId: string,
    options: { includePayload: boolean },
    signal: AbortSignal,
  ): Promise<GatewayData<RequestRecord>>;
}
