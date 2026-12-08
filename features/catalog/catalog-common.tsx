"use client";
import { useI18n } from "@/lib/i18n";

import {
  CircleAlert,
  CircleCheck,
  CircleHelp,
  CircleX,
  Database,
  RefreshCw,
} from "lucide-react";
import type { CatalogScenario } from "@/lib/types/catalog";

export function CatalogStatus({
  status,
}: {
  status: "available" | "ready" | "degraded" | "unavailable" | "unknown";
}) {
  const { t } = useI18n();

  const label =
    status === "available"
      ? "در دسترس"
      : status === "ready"
        ? "آماده"
        : status === "degraded"
          ? "افت عملکرد"
          : status === "unavailable"
            ? "خارج از دسترس"
            : "نامشخص";
  const Icon =
    status === "available" || status === "ready"
      ? CircleCheck
      : status === "degraded"
        ? CircleAlert
        : status === "unavailable"
          ? CircleX
          : CircleHelp;
  return (
    <span className={`catalog-status catalog-status-${status}`}>
      <Icon size={14} aria-hidden="true" />
      {t(label)}
    </span>
  );
}

export function CatalogControls({
  scenario,
  loading,
  onReload,
}: {
  scenario: CatalogScenario;
  loading: boolean;
  onReload: (scenario: CatalogScenario) => void;
}) {
  const { t } = useI18n();

  return (
    <div className="catalog-demo-controls">
      <label>
        {t("حالت فهرست")}{" "}
        <select
          aria-label={t("حالت نمایشی فهرست")}
          value={scenario}
          onChange={(event) => onReload(event.target.value as CatalogScenario)}
        >
          <option value="normal">{t("دادهٔ نمونه")}</option>
          <option value="empty">{t("بدون داده")}</option>
          <option value="error">{t("خطای نمونه")}</option>
        </select>
      </label>
      <button
        type="button"
        className="secondary-button"
        disabled={loading}
        onClick={() => onReload("normal")}
      >
        <RefreshCw size={15} aria-hidden="true" />
        {t("تازه‌سازی Mock")}
      </button>
    </div>
  );
}

export function CatalogState({
  status,
  error,
  emptyTitle,
  onRetry,
}: {
  status: "loading" | "error" | "empty";
  error?: string;
  emptyTitle?: string;
  onRetry?: () => void;
}) {
  const { t } = useI18n();

  return (
    <div
      className={`collection-empty catalog-state ${status === "loading" ? "catalog-loading" : ""}`}
      role={
        status === "error"
          ? "alert"
          : status === "loading"
            ? "status"
            : undefined
      }
    >
      <Database size={28} aria-hidden="true" />
      <h2>
        {status === "loading"
          ? t("در حال خواندن فهرست نمونه…")
          : status === "error"
            ? t("فهرست آماده نشد")
            : (emptyTitle ?? t("موردی برای نمایش نیست"))}
      </h2>
      <p>
        {status === "loading"
          ? t("اطلاعات فقط از Mock adapter آماده می‌شوند.")
          : status === "error"
            ? t(error)
            : t(
                "جستجو یا فیلترها را تغییر دهید؛ برای فهرست خالی می‌توانید دادهٔ نمونه را بارگذاری کنید.",
              )}
      </p>
      {onRetry && status !== "loading" && (
        <button type="button" className="secondary-button" onClick={onRetry}>
          {status === "error"
            ? t("تلاش دوباره")
            : t("پاک کردن فیلترها و بارگذاری نمونه")}
        </button>
      )}
    </div>
  );
}
