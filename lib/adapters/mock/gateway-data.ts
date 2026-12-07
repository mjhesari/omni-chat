import type { GatewayOverview } from "@/lib/types/gateway";
import { mockTargets } from "./chat-data";

export function createMockOverview(
  checkedAt: string,
  empty = false,
): GatewayOverview {
  if (empty)
    return {
      providers: [],
      availableModels: 0,
      availableCombos: 0,
      activity: [],
    };
  const models = mockTargets.filter(
    (target) => target.kind === "model" && target.status === "available",
  );
  return {
    providers: [
      {
        id: "mock-anthropic",
        name: "Anthropic",
        status: "ready",
        modelNames: models
          .filter((model) => model.provider === "Anthropic")
          .map((model) => model.name),
        description:
          "وضعیت آماده برای بررسی رابط؛ هیچ بررسی واقعی ارائه‌دهنده انجام نشده است.",
      },
      {
        id: "mock-openai",
        name: "OpenAI",
        status: "ready",
        modelNames: models
          .filter((model) => model.provider === "OpenAI")
          .map((model) => model.name),
        description:
          "ارائه‌دهندهٔ نمونه در سناریوی موفق. کلید یا حساب واقعی به آن متصل نیست.",
      },
      {
        id: "mock-google",
        name: "Google",
        status: "degraded",
        modelNames: models
          .filter((model) => model.provider === "Google")
          .map((model) => model.name),
        description:
          "افت عملکرد نمایشی برای بررسی هشدارها؛ به سلامت سرویس واقعی اشاره نمی‌کند.",
      },
    ],
    availableModels: models.length,
    availableCombos: mockTargets.filter(
      (target) => target.kind === "combo" && target.status === "available",
    ).length,
    activity: [
      {
        id: "mock-check",
        title: "آزمایش نمایشی تکمیل شد",
        description:
          "نتیجه از Mock adapter آماده شد؛ هیچ درخواست شبکه‌ای به درگاه ارسال نشد.",
        severity: "info",
        timestamp: checkedAt,
      },
      {
        id: "mock-degraded",
        title: "نمونهٔ هشدار ارائه‌دهنده",
        description:
          "افت عملکرد Google در این سناریو ساختگی است و برای نمایش حالت هشدار استفاده می‌شود.",
        severity: "warning",
        timestamp: new Date(
          Date.parse(checkedAt) - 3 * 60 * 1000,
        ).toISOString(),
      },
    ],
  };
}
