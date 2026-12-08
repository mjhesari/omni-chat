"use client";
import { useCallback, useEffect, useState } from "react";
import { managementAdapter } from "@/lib/adapters/management";
import type { ManagementCatalog } from "@/lib/types/management";

export function useManagementCatalog() {
  const [data, setData] = useState<ManagementCatalog | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const reload = useCallback(() => {
    setLoading(true);
    setError("");
    setData(null);
    setAttempt((n) => n + 1);
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    managementAdapter
      .catalog(controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) {
          setData(value);
          setLoading(false);
        }
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          setError(
            reason instanceof Error
              ? reason.message
              : "دریافت داده ناموفق بود.",
          );
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, [attempt]);
  return { data, loading, error, reload };
}
