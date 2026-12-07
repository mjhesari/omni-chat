import type { ObservabilityAdapter } from "@/lib/types/observability";
import { mockObservabilitySnapshot } from "./observability-data";

export const mockObservabilityAdapter: ObservabilityAdapter = {
  async load(scenario, signal) {
    await new Promise<void>((resolve, reject) => {
      signal.throwIfAborted();
      const timer = setTimeout(() => {
        signal.removeEventListener("abort", abort);
        resolve();
      }, 550);
      function abort() {
        clearTimeout(timer);
        reject(new DOMException("Aborted", "AbortError"));
      }
      signal.addEventListener("abort", abort, { once: true });
    });
    signal.throwIfAborted();
    if (scenario === "error")
      throw new Error(
        "خطای آزمایشی در خواندن گزارش Mock؛ هیچ درخواست شبکه‌ای اجرا نشده است.",
      );
    const snapshot = structuredClone(mockObservabilitySnapshot);
    if (scenario !== "normal") snapshot.records = [];
    if (scenario === "unavailable") {
      snapshot.availability = "unavailable";
      snapshot.reason =
        "این سناریو ارائه‌نشدن دادهٔ پایش توسط درگاه را شبیه‌سازی می‌کند؛ تعداد درخواست‌ها و مصرف نامشخص‌اند.";
    }
    return snapshot;
  },
};
