"use client";

import { useEffect, useState } from "react";
import { mockCatalogAdapter } from "@/lib/adapters/mock/catalog";
import type { CatalogScenario, CatalogSnapshot } from "@/lib/types/catalog";

export function useCatalog() {
  const [data, setData] = useState<CatalogSnapshot | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [scenario, setScenario] = useState<CatalogScenario>("normal");
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    mockCatalogAdapter
      .load(scenario, controller.signal)
      .then((snapshot) => {
        if (controller.signal.aborted) return;
        setData(snapshot);
        setStatus("ready");
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return;
        setError(
          reason instanceof Error
            ? reason.message
            : "خواندن فهرست نمونه ناموفق بود.",
        );
        setStatus("error");
      });
    return () => controller.abort();
  }, [scenario, attempt]);

  function reload(next: CatalogScenario = "normal") {
    setData(null);
    setError("");
    setStatus("loading");
    setScenario(next);
    setAttempt((current) => current + 1);
  }
  return { data, status, error, scenario, reload };
}
