import type { GatewayAdapter } from "@/lib/types/gateway";
import { createMockOverview } from "./gateway-data";

export const mockGatewayAdapter: GatewayAdapter = {
  async checkConnection(_settings, scenario, signal) {
    // Deliberately no fetch, WebSocket, endpoint guessing, or secret handling.
    await new Promise<void>((resolve, reject) => {
      signal.throwIfAborted();
      const timer = setTimeout(() => {
        signal.removeEventListener("abort", abort);
        resolve();
      }, 1000);
      function abort() {
        clearTimeout(timer);
        reject(new DOMException("Aborted", "AbortError"));
      }
      signal.addEventListener("abort", abort, { once: true });
    });
    signal.throwIfAborted();
    const lastCheckedAt = new Date().toISOString();
    if (scenario === "failed")
      return {
        connectionStatus: "disconnected",
        lastCheckedAt,
        overview: null,
        error:
          "شکست آزمایشی اتصال؛ این نتیجه شبیه‌سازی شده و از دسترسی واقعی به نشانی درگاه به دست نیامده است.",
      };
    if (scenario === "unknown")
      return { connectionStatus: "unknown", lastCheckedAt, overview: null };
    return {
      connectionStatus: "connected",
      lastCheckedAt,
      overview: createMockOverview(lastCheckedAt, scenario === "empty"),
    };
  },
};
