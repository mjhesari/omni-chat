import type { CatalogAdapter } from "@/lib/types/catalog";
import { mockModels, mockProviders } from "./catalog-data";
import { mockCombos } from "./combo-data";

export const mockCatalogAdapter: CatalogAdapter = {
  async load(scenario, signal) {
    await new Promise<void>((resolve, reject) => {
      signal.throwIfAborted();
      const timer = setTimeout(() => {
        signal.removeEventListener("abort", abort);
        resolve();
      }, 450);
      function abort() {
        clearTimeout(timer);
        reject(new DOMException("Aborted", "AbortError"));
      }
      signal.addEventListener("abort", abort, { once: true });
    });
    signal.throwIfAborted();
    if (scenario === "error")
      throw new Error(
        "خطای آزمایشی در خواندن فهرست Mock؛ هیچ درخواست شبکه‌ای اجرا نشده است.",
      );
    if (scenario === "empty") return { providers: [], models: [], combos: [] };
    return {
      providers: structuredClone(mockProviders),
      models: structuredClone(mockModels),
      combos: structuredClone(mockCombos),
    };
  },
};
