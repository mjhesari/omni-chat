import type { ComboRecord } from "./combo";
/** Prototype catalog types; not an OmniRoute management API schema. */
export interface CatalogProvider {
  id: string;
  name?: string;
  status: "ready" | "degraded" | "unavailable" | "unknown";
  description?: string;
  lastCheckedAt?: string;
  metadata?: Record<string, string>;
  recentErrors?: string[];
}

export interface CatalogModel {
  id: string;
  displayName?: string;
  providerId: string;
  status: "available" | "unavailable" | "unknown";
  capabilities?: string[];
  contextWindow?: number;
  description?: string;
  metadata?: Record<string, string>;
}

export interface CatalogSnapshot {
  providers: CatalogProvider[];
  models: CatalogModel[];
  combos: ComboRecord[];
}
export type CatalogScenario = "normal" | "error" | "empty";
export interface CatalogAdapter {
  load(
    scenario: CatalogScenario,
    signal: AbortSignal,
  ): Promise<CatalogSnapshot>;
}
