"use client";

import { useEffect, useState } from "react";
import { mockObservabilityAdapter } from "@/lib/adapters/mock/observability";
import type {
  ObservabilityScenario,
  ObservabilitySnapshot,
} from "@/lib/types/observability";

export function useObservability() {
  const [data, setData] = useState<ObservabilitySnapshot | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [scenario, setScenario] = useState<ObservabilityScenario>("normal");
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    mockObservabilityAdapter
      .load(scenario, controller.signal)
      .then((snapshot) => {
        if (controller.signal.aborted) return;
        setData(snapshot);
        setStatus("ready");
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return;
        setError(reason instanceof Error ? reason.message : "گزارش آماده نشد.");
        setStatus("error");
      });
    return () => controller.abort();
  }, [scenario, attempt]);
  function reload(next: ObservabilityScenario = "normal") {
    setData(null);
    setError("");
    setStatus("loading");
    setScenario(next);
    setAttempt((value) => value + 1);
  }
  return { data, status, scenario, error, reload };
}
