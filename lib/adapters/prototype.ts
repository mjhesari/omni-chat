import type { PrototypeWorkspace } from "@/lib/types/adapters";
import { createInitialConversations, defaultTargetId } from "./mock/chat-data";
import { createInitialPrompts } from "./mock/prompt-data";
import { mockCombos } from "./mock/combo-data";
import { mockModels } from "./mock/catalog-data";
import { previewComboRoute } from "./mock/combo-preview";

/** Explicit mock/local boundary. Prototype IDs must never become real chat targets implicitly. */
export const prototypeWorkspace: PrototypeWorkspace = Object.freeze({
  source: "mock",
  defaultTargetId,
  seedConversations: createInitialConversations,
  seedPrompts: createInitialPrompts,
  listBaseCombos: () => structuredClone(mockCombos),
  listModels: () => structuredClone(mockModels),
  previewRoute: previewComboRoute,
});
