import type { CatalogModel } from "./catalog";
import type { ChatTarget } from "./chat";
import type { RequestRecord } from "./observability";

export interface ManagedConnection {
  id: string;
  providerId: string;
  name?: string;
  active?: boolean;
  priority?: number;
  testStatus?: string;
  updatedAt?: string;
}
export interface ManagedCombo {
  id: string;
  name: string;
  description?: string;
  strategy?: string;
  invocationId?: string;
  updatedAt?: string;
  steps: {
    kind: string;
    model?: string;
    comboName?: string;
    providerId?: string;
    weight?: number;
  }[];
}
export interface ManagementCatalog {
  connections: ManagedConnection[];
  models: (CatalogModel & { alias?: string; invocationId?: string })[];
  combos: ManagedCombo[];
  targets: ChatTarget[];
  checkedAt: string;
}
export interface LiveAnalytics {
  from: string;
  to: string;
  coverage: "unknown";
  summary: {
    requests?: number;
    tokens?: number;
    averageLatencyMs?: number;
    successRatePercent?: number;
  };
  daily: { date: string; requests?: number; tokens?: number }[];
  models: { model: string; requests?: number; tokens?: number }[];
  providers: { provider: string; requests?: number; tokens?: number }[];
}
export interface LiveLogPage {
  records: RequestRecord[];
  offset: number;
  limit: number;
  /** DB pagination is merged with active/recent in-memory rows by this gateway version. */
  hasMore?: boolean;
  coverage: "window";
}
export interface LiveLogQuery {
  offset: number;
  limit: number;
  status?: "ok" | "error";
  model?: string;
  provider?: string;
  correlationId?: string;
}
export interface LiveTrace {
  id: string;
  steps: {
    model?: string;
    provider?: string;
    decision?: string;
    reason?: string;
  }[];
}
export type ManagementMode = "mock" | "gateway";
