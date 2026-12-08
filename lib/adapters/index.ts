import type { WorkspaceAdapters } from "@/lib/types/adapters";
import { mockChatAdapter } from "./mock/chat";
import { mockCatalogAdapter } from "./mock/catalog";
import { mockGatewayAdapter } from "./mock/gateway";
import { mockObservabilityAdapter } from "./mock/observability";
import { AdapterError } from "./errors";
import { gatewayChatAdapter } from "./gateway-chat";

/** Feature-specific activation: management/report ports remain explicitly Mock. */
export function createChatAdapter(
  mode: WorkspaceAdapters["mode"],
): WorkspaceAdapters["chat"] {
  if (mode === "gateway") return gatewayChatAdapter;
  if (mode === "mock") return createWorkspaceAdapters("mock").chat;
  throw new AdapterError("not_configured");
}

/** The only remote-service composition root. A saved browser URL never selects a mode. */
export function createWorkspaceAdapters(
  mode: WorkspaceAdapters["mode"],
): WorkspaceAdapters {
  if (mode !== "mock") throw new AdapterError("not_configured");
  const adapters: WorkspaceAdapters = {
    mode,
    chat: {
      listTargets: (signal) => mockChatAdapter.listTargets(signal),
      streamResponse: (request, signal, demo) =>
        mockChatAdapter.streamResponse(
          { ...request, scenario: demo?.scenario ?? "normal" },
          signal,
        ),
    },
    catalog: {
      load: (signal, demo) =>
        mockCatalogAdapter.load(demo?.scenario ?? "normal", signal),
    },
    gateway: {
      checkConnection: (settings, signal, demo) =>
        mockGatewayAdapter.checkConnection(
          settings,
          demo?.scenario ?? "connected",
          signal,
        ),
    },
    observability: {
      load: (signal, demo) =>
        mockObservabilityAdapter.load(demo?.scenario ?? "normal", signal),
    },
  };
  return Object.freeze(adapters);
}

// Intentional prototype mode. No env switch or automatic fallback to sample data.
export const workspaceAdapters = createWorkspaceAdapters("mock");
