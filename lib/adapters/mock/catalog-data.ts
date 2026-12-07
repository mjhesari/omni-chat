import type { CatalogModel, CatalogProvider } from "@/lib/types/catalog";
import { mockTargets } from "./chat-data";

export const mockProviders: CatalogProvider[] = [
  {
    id: "mock-anthropic",
    name: "Anthropic",
    status: "ready",
    description:
      "ارائه‌دهندهٔ نمونه برای گفتگو و نوشتن؛ بدون اتصال به حساب واقعی.",
    lastCheckedAt: "2026-01-01T12:00:00Z",
    metadata: { نوع: "ارائه‌دهندهٔ ابری · نمونه", محیط: "Mock" },
  },
  {
    id: "mock-openai",
    name: "OpenAI",
    status: "ready",
    description: "ارائه‌دهندهٔ نمونه برای پرسش‌های روزمره و کد.",
    lastCheckedAt: "2026-01-01T12:00:00Z",
    metadata: { نوع: "ارائه‌دهندهٔ ابری · نمونه", محیط: "Mock" },
  },
  {
    id: "mock-google",
    name: "Google",
    status: "degraded",
    description: "نمونهٔ ارائه‌دهنده با افت عملکرد برای بررسی حالت هشدار.",
    lastCheckedAt: "2026-01-01T12:00:00Z",
    recentErrors: [
      "هشدار آزمایشی افت عملکرد؛ این خطا از سرویس واقعی دریافت نشده است.",
    ],
    metadata: { محیط: "Mock" },
  },
  {
    id: "mock-local",
    name: "Local",
    status: "unavailable",
    description:
      "نمونهٔ ارائه‌دهندهٔ خارج از دسترس؛ هیچ endpoint محلی فراخوانی نشده است.",
  },
  { id: "mock-unknown", status: "unknown" },
];

const providerIds: Record<string, string> = {
  Anthropic: "mock-anthropic",
  OpenAI: "mock-openai",
  Google: "mock-google",
  Local: "mock-local",
  Unknown: "mock-unknown",
};
const contextWindows: Record<string, number> = {
  "mock/sonnet": 32768,
  "mock/gpt": 65536,
};

/** The chat fixture is the canonical identity/availability source. Extra metadata is explicitly illustrative. */
export const mockModels: CatalogModel[] = mockTargets
  .filter((target) => target.kind === "model")
  .map((target) => ({
    id: target.id,
    displayName: target.id === "mock/community" ? undefined : target.name,
    providerId: providerIds[target.provider] ?? "mock-unknown",
    status: target.status,
    capabilities: target.capabilities.length
      ? [...target.capabilities]
      : undefined,
    contextWindow: contextWindows[target.id],
    description:
      target.id === "mock/community" ? undefined : target.description,
    metadata:
      target.status === "available"
        ? { محیط: "Mock", "نوع ورودی": "متن · نمونه" }
        : undefined,
  }));
