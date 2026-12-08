"use client";
import { useI18n } from "@/lib/i18n";

import Link from "next/link";
import { CircleHelp, Network, RefreshCw } from "lucide-react";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatActivity } from "@/lib/workspace-utils";
import { useGateway } from "./gateway-provider";

export function GatewayResult({
  showSettingsLink = true,
}: {
  showSettingsLink?: boolean;
}) {
  const { locale, t } = useI18n();

  const { connection, settings, checking, ready, testConnection } =
    useGateway();
  const status = connection.connectionStatus;
  const description = !ready
    ? "در حال خواندن تنظیمات محلی…"
    : checking
      ? "در حال آماده‌سازی نتیجهٔ شبیه‌سازی‌شده…"
      : status === "connected"
        ? "سناریوی موفق اجرا شد. این نتیجه به معنی اتصال واقعی به OmniRoute نیست."
        : status === "disconnected"
          ? "آزمایش نمایشی ناموفق بود. برای نتیجهٔ موفق، سناریوی نمایشی را تغییر دهید."
          : connection.lastCheckedAt
            ? "سناریو نتیجهٔ نامشخص برگرداند؛ وضعیت درگاه واقعی همچنان تأیید نشده است."
            : settings.baseUrl
              ? "نشانی ذخیره شده است؛ هنوز آزمایشی اجرا نشده است."
              : "ابتدا نشانی درگاه را در تنظیمات اتصال وارد کنید.";

  return (
    <section
      className={`gateway-result connection-${status}`}
      aria-labelledby="gateway-result-title"
    >
      <div className="gateway-result-heading">
        <span className="gateway-result-icon">
          <Network size={25} strokeWidth={1.6} aria-hidden="true" />
        </span>
        <div>
          <h2 id="gateway-result-title">{connection.safeDisplayName}</h2>
          <span className="gateway-source-label">
            {t("وضعیت نمایشی · Mock")}
          </span>
        </div>
        <StatusBadge
          status={status}
          mock={connection.source === "mock"}
          checked={Boolean(connection.lastCheckedAt)}
        />
      </div>
      <p className="gateway-result-description">{description}</p>
      <dl className="gateway-connection-facts">
        <div>
          <dt>{t("نشانی ذخیره‌شده")}</dt>
          <dd dir={settings.baseUrl ? "ltr" : undefined}>
            {settings.baseUrl || t("تنظیم نشده")}
          </dd>
        </div>
        <div>
          <dt>{t("آخرین بررسی آزمایشی")}</dt>
          <dd>
            {connection.lastCheckedAt ? (
              <time dateTime={connection.lastCheckedAt}>
                {formatActivity(connection.lastCheckedAt, locale)}
              </time>
            ) : (
              t("هنوز انجام نشده")
            )}
          </dd>
        </div>
        <div>
          <dt>{t("نسخهٔ OmniRoute")}</dt>
          <dd>{connection.version ?? t("در دسترس نیست")}</dd>
        </div>
      </dl>
      {connection.error && (
        <div className="gateway-request-error" role="alert">
          <p>{connection.error}</p>
          <button
            type="button"
            className="secondary-button"
            disabled={checking}
            onClick={() => void testConnection()}
          >
            <RefreshCw size={14} aria-hidden="true" />
            {t("تلاش دوباره (Mock)")}
          </button>
        </div>
      )}
      {showSettingsLink && (
        <Link href="/settings/connection" className="gateway-text-link">
          <CircleHelp size={15} aria-hidden="true" />
          {settings.baseUrl ? t("ویرایش تنظیمات اتصال") : t("تنظیم اتصال")}
        </Link>
      )}
    </section>
  );
}
