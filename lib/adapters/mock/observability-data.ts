import type {
  ObservabilitySnapshot,
  RequestRecord,
  RecordedTarget,
} from "@/lib/types/observability";

// Fixed clock makes filters, cross-page totals and QA reproducible. UI labels it.
const asOf = "2026-12-07T17:00:00.000Z";
const hour = 3_600_000;
const targets: RecordedTarget[] = [
  { id: "mock/sonnet", name: "Sonnet Demo", kind: "model" },
  { id: "mock/gpt", name: "GPT Demo", kind: "model" },
  { id: "mock/combo-balanced", name: "Balanced", kind: "combo" },
  { id: "mock/gemini", name: "Gemini Demo", kind: "model" },
  { id: "mock/combo-code", name: "Code companion", kind: "combo" },
];
const providers = [
  { id: "mock-anthropic", name: "Anthropic" },
  { id: "mock-openai", name: "OpenAI" },
  { id: "mock-google", name: "Google" },
];

const records: RequestRecord[] = Array.from({ length: 150 }, (_, i) => {
  const target = targets[i % targets.length];
  const status =
    i % 17 === 0
      ? "unknown"
      : i % 13 === 0
        ? "cancelled"
        : i % 9 === 0
          ? "error"
          : "success";
  const input = 120 + (i % 19) * 31;
  const output = status === "success" ? 80 + (i % 11) * 47 : 0;
  const providerIndex =
    target.id === "mock/sonnet" ? 0 : target.id === "mock/gemini" ? 2 : 1;
  return {
    key: `mock-log-${i + 1}`,
    requestId:
      i % 17 === 0 ? undefined : `mock-req-${String(i + 1).padStart(4, "0")}`,
    timestamp: new Date(
      Date.parse(asOf) - (i * 4.7 + 0.5) * hour,
    ).toISOString(),
    target: i % 17 === 0 ? undefined : target,
    provider: i % 17 === 0 ? undefined : providers[providerIndex],
    status,
    latencyMs:
      i % 11 === 0
        ? undefined
        : status === "cancelled"
          ? 0
          : 240 + (i % 23) * 73,
    tokens:
      i % 7 === 0
        ? undefined
        : i % 11 === 0
          ? { input }
          : { input, output, total: input + output },
    requestMetadata:
      i % 17 === 0
        ? undefined
        : {
            method: "POST",
            stream: i % 2 ? "true" : "false",
            source: "Authored Mock fixture",
          },
    responseMetadata:
      status === "unknown"
        ? undefined
        : {
            httpStatus:
              status === "error"
                ? "503"
                : status === "cancelled"
                  ? "499"
                  : "200",
          },
    error:
      status === "error"
        ? {
            code: "MOCK_PROVIDER_UNAVAILABLE",
            message:
              "خطای نمونه: ارائه‌دهندهٔ انتخاب‌شده پاسخ نداد. این خطا از درگاه دریافت نشده است.",
          }
        : undefined,
    payload:
      status === "unknown"
        ? undefined
        : {
            prompt: "این متن نمونه را به سه نکتهٔ کوتاه خلاصه کن. [Mock prompt]",
            response:
              status === "success"
                ? "۱. هدف را مشخص کنید.\n۲. داده را بررسی کنید.\n۳. نتیجه را ارزیابی کنید. [Mock response]"
                : undefined,
          },
  };
});

// One explicit fallback trace, independent of the combo preview and chat history.
records[2].trace = [
  {
    model: "Sonnet Demo",
    provider: "Anthropic",
    outcome: "error",
    latencyMs: 170,
    reason: "MOCK_TIMEOUT",
  },
  { model: "GPT Demo", provider: "OpenAI", outcome: "success", latencyMs: 216 },
];
records[2].latencyMs = 386;
records[2].requestMetadata = {
  ...records[2].requestMetadata,
  strategy: "fallback (Mock log)",
};

export const mockObservabilitySnapshot: ObservabilitySnapshot = {
  source: "mock",
  asOf,
  coverageStart: new Date(Date.parse(asOf) - 30 * 24 * hour).toISOString(),
  availability: "available",
  records,
};
