/** Internal UI types. These are not an OmniRoute API schema. */
export type ConnectionStatus =
  "unknown" | "checking" | "connected" | "disconnected";

export interface GatewaySettings {
  baseUrl: string;
  safeDisplayName: string;
}

export interface GatewayConnection {
  connectionStatus: ConnectionStatus;
  safeDisplayName: string;
  source: "unconfigured" | "mock" | "gateway";
  baseUrl?: string;
  version?: string;
  lastCheckedAt?: string;
  error?: string;
}

export type GatewayScenario = "connected" | "failed" | "unknown" | "empty";
export type ProviderHealth = "ready" | "degraded" | "unavailable";

export interface ProviderSummary {
  id: string;
  name: string;
  status: ProviderHealth;
  modelNames: string[];
  description: string;
}

export interface GatewayActivity {
  id: string;
  title: string;
  description: string;
  severity: "info" | "warning";
  timestamp: string;
}

export interface GatewayOverview {
  providers: ProviderSummary[];
  availableModels: number;
  availableCombos: number;
  requestCount?: number;
  latencyMs?: number;
  errorRate?: number;
  activity: GatewayActivity[];
}

export interface GatewayCheckResult {
  connectionStatus: "unknown" | "connected" | "disconnected";
  lastCheckedAt: string;
  error?: string;
  overview: GatewayOverview | null;
}

export interface GatewayAdapter {
  checkConnection(
    settings: GatewaySettings,
    scenario: GatewayScenario,
    signal: AbortSignal,
  ): Promise<GatewayCheckResult>;
}
