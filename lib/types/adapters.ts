import type { CatalogModel, CatalogScenario, CatalogSnapshot } from "./catalog";
import type {
  ChatTarget,
  Conversation,
  MockScenario,
  StreamRequest,
} from "./chat";
import type {
  GatewayCheckResult,
  GatewayScenario,
  GatewaySettings,
} from "./gateway";
import type {
  ObservabilityScenario,
  ObservabilitySnapshot,
} from "./observability";
import type {
  ComboRecord,
  ComboPreviewScenario,
  ComboPreviewStep,
} from "./combo";
import type { PromptTemplate } from "./prompt";

/** Application ports, not an OmniRoute wire schema. Demo scenarios stay local. */
export interface WorkspaceAdapters {
  readonly mode: "mock" | "gateway";
  readonly chat: {
    listTargets(signal: AbortSignal): Promise<ChatTarget[]>;
    streamResponse(
      request: Omit<StreamRequest, "scenario">,
      signal: AbortSignal,
      demo?: { scenario: MockScenario },
    ): AsyncIterable<string>;
  };
  readonly catalog: {
    load(
      signal: AbortSignal,
      demo?: { scenario: CatalogScenario },
    ): Promise<CatalogSnapshot>;
  };
  readonly gateway: {
    checkConnection(
      settings: GatewaySettings,
      signal: AbortSignal,
      demo?: { scenario: GatewayScenario },
    ): Promise<GatewayCheckResult>;
  };
  readonly observability: {
    load(
      signal: AbortSignal,
      demo?: { scenario: ObservabilityScenario },
    ): Promise<ObservabilitySnapshot>;
  };
}

/** Deliberately separate from remote ports: none of these operations writes to a gateway. */
export interface PrototypeWorkspace {
  readonly source: "mock";
  readonly defaultTargetId: string;
  seedConversations(): Conversation[];
  seedPrompts(): PromptTemplate[];
  listBaseCombos(): ComboRecord[];
  listModels(): CatalogModel[];
  previewRoute(
    combo: ComboRecord,
    scenario: ComboPreviewScenario,
    signal: AbortSignal,
  ): Promise<ComboPreviewStep[]>;
}
