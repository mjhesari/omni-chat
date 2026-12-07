import type { GatewayConnection, GatewaySettings } from "@/lib/types/gateway";

/** Builds an unchecked UI state; never probes or claims real connectivity. */
export function getWorkspaceConnection(
  settings?: GatewaySettings,
): GatewayConnection {
  return {
    connectionStatus: "unknown",
    safeDisplayName: settings?.safeDisplayName ?? "OmniRoute",
    baseUrl: settings?.baseUrl,
    source: settings?.baseUrl ? "mock" : "unconfigured",
  };
}
