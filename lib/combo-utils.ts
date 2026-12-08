import type { ChatTarget } from "./types/chat";
import type { ComboRecord } from "./types/combo";

/** Labels for the existing local prototype editor, not the upstream strategy enum. */
export const comboStrategyLabels: Record<string, string> = {
  fallback: "Fallback · نمونه",
  priority: "Priority · نمونه",
  "round-robin": "Round-robin · نمونه",
};
export function comboStrategyLabel(strategy?: string): string {
  return strategy ? (comboStrategyLabels[strategy] ?? strategy) : "نامشخص";
}
export function comboToTarget(combo: ComboRecord): ChatTarget {
  return {
    id: combo.id,
    name: combo.name,
    kind: "combo",
    provider: "کامبوها",
    status: combo.status,
    description: combo.description ?? "اطلاعات این کامبوی نمونه نامشخص است.",
    capabilities: combo.capabilities ?? [],
    strategy: combo.strategy ? comboStrategyLabel(combo.strategy) : undefined,
    modelRefs: combo.modelRefs,
  };
}
