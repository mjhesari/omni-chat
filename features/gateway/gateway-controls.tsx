"use client";
import { useI18n } from "@/lib/i18n";

import { LoaderCircle, Play, Square } from "lucide-react";
import { useGateway } from "./gateway-provider";
import type { GatewayScenario } from "@/lib/types/gateway";

export function GatewayControls({ disabled = false }: { disabled?: boolean }) {
  const { t } = useI18n();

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
        {t("سناریوی نمایشی")}
        <select
          aria-label={t("سناریوی نمایشی")}
          value={scenario}
          disabled={checking}
          onChange={(event) =>
            setScenario(event.target.value as GatewayScenario)
          }
        >
          <option value="connected">{t("موفق با دادهٔ نمونه")}</option>
          <option value="failed">{t("شکست آزمایشی")}</option>
          <option value="unknown">{t("نتیجهٔ نامشخص")}</option>
          <option value="empty">{t("موفق بدون داده")}</option>
        </select>
      </label>
      {checking ? (
        <button
          type="button"
          className="secondary-button"
          onClick={cancelCheck}
        >
          <Square size={14} aria-hidden="true" />
          {t("لغو آزمایش")}
        </button>
      ) : (
        <button
          type="button"
          className="primary-button"
          disabled={!ready || !settings.baseUrl || disabled}
          onClick={() => void testConnection()}
        >
          <Play size={15} aria-hidden="true" />
          {t("اجرای آزمایش Mock")}
        </button>
      )}
      {checking && (
        <span className="gateway-checking-text" role="status">
          <LoaderCircle size={15} aria-hidden="true" />
          {t("آزمایش در حال اجراست؛ هیچ اتصال شبکه‌ای انجام نمی‌شود.")}
        </span>
      )}
    </div>
  );
}
