import type { ChatTarget } from "@/lib/types/chat";
import type { ComboRecord } from "@/lib/types/combo";

export const comboStrategyLabels: Record<string, string> = {
  fallback: "Fallback · نمونه",
  priority: "Priority · نمونه",
  "round-robin": "Round-robin · نمونه",
};

export function comboStrategyLabel(strategy?: string): string {
  return strategy ? (comboStrategyLabels[strategy] ?? strategy) : "نامشخص";
}

export const mockCombos: ComboRecord[] = [
  { id: "mock/combo-unknown", name: "Metadata unknown", status: "unknown" },
  {
    id: "mock/combo-offline",
    name: "Offline route",
    description: "نمونهٔ کامبوی خارج از دسترس برای بررسی رابط.",
    status: "unavailable",
    modelRefs: ["mock/offline"],
    strategy: "fallback",
  },
  {
    id: "mock/combo-balanced",
    name: "Balanced",
    description: "کامبوی نمایشی؛ بدون اجرای routing واقعی",
    status: "available",
    modelRefs: ["mock/sonnet", "mock/gpt"],
    strategy: "fallback",
    capabilities: ["متن"],
    metadata: {
      محیط: "Mock",
      توضیح: "ترتیب اعضا فقط برای نمایش فرضی fallback است.",
    },
  },
  {
    id: "mock/combo-code",
    name: "Code companion",
    description: "کامبوی نمایشی برای پرسش‌های برنامه‌نویسی",
    status: "available",
    modelRefs: ["mock/gpt", "mock/sonnet"],
    capabilities: ["متن", "کد"],
    metadata: { محیط: "Mock" },
  },
];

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
