"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { getWorkspaceConnection } from "@/lib/adapters/workspace";
import {
  defaultGatewaySettings,
  readGatewaySettings,
  saveGatewaySettings,
} from "@/lib/adapters/local-gateway";
import { mockGatewayAdapter } from "@/lib/adapters/mock/gateway";
import type {
  GatewayConnection,
  GatewayOverview,
  GatewayScenario,
  GatewaySettings,
} from "@/lib/types/gateway";

function useGatewayState() {
  const [settings, setSettings] = useState(defaultGatewaySettings);
  const [draft, setDraft] = useState(defaultGatewaySettings);
  const [connection, setConnection] = useState<GatewayConnection>(() =>
    getWorkspaceConnection(),
  );
  const [overview, setOverview] = useState<GatewayOverview | null>(null);
  const [scenario, setScenario] = useState<GatewayScenario>("connected");
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState("");
  const [storageBlocked, setStorageBlocked] = useState(false);
  const running = useRef<AbortController | null>(null);
  const checking = connection.connectionStatus === "checking";

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      try {
        const saved = readGatewaySettings();
        if (saved) {
          setSettings(saved);
          setDraft(saved);
          setConnection(getWorkspaceConnection(saved));
        }
      } catch {
        setStorageBlocked(true);
        setStorageError(
          "تنظیمات اتصال ذخیره‌شده قابل خواندن نیست. تنظیمات جدید فقط در این نشست اعمال می‌شوند و دادهٔ قبلی بازنویسی نمی‌شود.",
        );
      }
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const dirty =
    draft.baseUrl !== settings.baseUrl ||
    draft.safeDisplayName !== settings.safeDisplayName;
  useEffect(() => {
    if (!dirty) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  useEffect(
    () => () => {
      running.current?.abort();
    },
    [],
  );

  function cancelCheck() {
    running.current?.abort();
    running.current = null;
    setConnection(getWorkspaceConnection(settings));
    setOverview(null);
  }

  function configure(next: GatewaySettings): boolean {
    running.current?.abort();
    running.current = null;
    setSettings(next);
    setDraft(next);
    setConnection(getWorkspaceConnection(next));
    setOverview(null);
    if (storageBlocked) return false;
    try {
      saveGatewaySettings(next);
      setStorageError("");
      return true;
    } catch {
      setStorageError(
        "ذخیرهٔ تنظیمات اتصال در مرورگر ممکن نشد؛ تنظیمات فعلاً فقط در همین نشست اعمال شده‌اند.",
      );
      return false;
    }
  }

  async function testConnection() {
    if (running.current || !ready || !settings.baseUrl) return;
    const controller = new AbortController();
    running.current = controller;
    setConnection({
      ...getWorkspaceConnection(settings),
      connectionStatus: "checking",
    });
    setOverview(null);
    try {
      const result = await mockGatewayAdapter.checkConnection(
        settings,
        scenario,
        controller.signal,
      );
      if (running.current !== controller || controller.signal.aborted) return;
      setConnection({
        ...getWorkspaceConnection(settings),
        connectionStatus: result.connectionStatus,
        lastCheckedAt: result.lastCheckedAt,
        error: result.error,
        source: "mock",
      });
      setOverview(result.overview);
    } catch {
      if (running.current !== controller || controller.signal.aborted) return;
      setConnection({
        ...getWorkspaceConnection(settings),
        connectionStatus: "disconnected",
        source: "mock",
        error: "اجرای آزمایش نمایشی ناموفق بود. دوباره تلاش کنید.",
      });
    } finally {
      if (running.current === controller) running.current = null;
    }
  }

  return {
    settings,
    draft,
    setDraft,
    connection,
    overview,
    scenario,
    setScenario,
    ready,
    checking,
    configure,
    testConnection,
    cancelCheck,
    storageError,
    storageBlocked,
  };
}

const GatewayContext = createContext<ReturnType<typeof useGatewayState> | null>(
  null,
);

export function GatewayProvider({ children }: { children: ReactNode }) {
  const gateway = useGatewayState();
  return (
    <GatewayContext.Provider value={gateway}>
      {children}
    </GatewayContext.Provider>
  );
}

export function useGateway() {
  const gateway = useContext(GatewayContext);
  if (!gateway)
    throw new Error("Gateway components must be inside GatewayProvider.");
  return gateway;
}
