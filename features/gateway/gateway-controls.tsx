"use client";

import { LoaderCircle, Play, Square } from "lucide-react";
import { useGateway } from "./gateway-provider";
import type { GatewayScenario } from "@/lib/types/gateway";

export function GatewayControls({ disabled = false }: { disabled?: boolean }) {
  const {
    ready,
    checking,
    settings,
    scenario,
    setScenario,
    testConnection,
    cancelCheck,
  } = useGateway();
  return (
    <div className="gateway-test-controls">
      <label className="simulation-field">
        سناریوی نمایشی
        <select
          aria-label="سناریوی نمایشی"
          value={scenario}
          disabled={checking}
          onChange={(event) =>
            setScenario(event.target.value as GatewayScenario)
          }
        >
          <option value="connected">موفق با دادهٔ نمونه</option>
          <option value="failed">شکست آزمایشی</option>
          <option value="unknown">نتیجهٔ نامشخص</option>
          <option value="empty">موفق بدون داده</option>
        </select>
      </label>
      {checking ? (
        <button
          type="button"
          className="secondary-button"
          onClick={cancelCheck}
        >
          <Square size={14} aria-hidden="true" />
          لغو آزمایش
        </button>
      ) : (
        <button
          type="button"
          className="primary-button"
          disabled={!ready || !settings.baseUrl || disabled}
          onClick={() => void testConnection()}
        >
          <Play size={15} aria-hidden="true" />
          اجرای آزمایش Mock
        </button>
      )}
      {checking && (
        <span className="gateway-checking-text" role="status">
          <LoaderCircle size={15} aria-hidden="true" />
          آزمایش در حال اجراست؛ هیچ اتصال شبکه‌ای انجام نمی‌شود.
        </span>
      )}
    </div>
  );
}
