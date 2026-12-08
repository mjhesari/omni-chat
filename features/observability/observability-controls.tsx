"use client";
import { useI18n } from "@/lib/i18n";

import { Database, RefreshCw, Search } from "lucide-react";
import { missingGroup, requestStatusLabels } from "@/lib/observability-utils";
import type {
  ObservabilityScenario,
  ObservabilitySnapshot,
  RequestFilters,
} from "@/lib/types/observability";

export function ObservabilityControls({
  scenario,
  loading,
  onReload,
}: {
  scenario: ObservabilityScenario;
  loading: boolean;
  onReload: (scenario: ObservabilityScenario) => void;
}) {
  const { t } = useI18n();

  return (
    <div className="catalog-demo-controls">
      <label>
        {t("حالت گزارش")}
        <select
          aria-label={t("حالت نمایشی پایش")}
          value={scenario}
          onChange={(event) =>
            onReload(event.target.value as ObservabilityScenario)
          }
        >
          <option value="normal">{t("دادهٔ نمونه")}</option>
          <option value="empty">{t("بدون داده")}</option>
          <option value="unavailable">{t("در دسترس نیست")}</option>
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

export function RequestFilterBar({
  filters,
  snapshot,
  error,
  onChange,
  onReset,
}: {
  filters: RequestFilters;
  snapshot: ObservabilitySnapshot;
  error: string;
  onChange: (filters: RequestFilters) => void;
  onReset: () => void;
}) {
  const { t } = useI18n();

  const targets = [
    ...new Map(
      snapshot.records.flatMap((record) =>
        record.target ? [[record.target.id, record.target] as const] : [],
      ),
    ).values(),
  ];
  const providers = [
    ...new Map(
      snapshot.records.flatMap((record) =>
        record.provider ? [[record.provider.id, record.provider] as const] : [],
      ),
    ).values(),
  ];
  function update<K extends keyof RequestFilters>(
    key: K,
    value: RequestFilters[K],
  ) {
    onChange({ ...filters, [key]: value });
  }
  return (
    <section className="observation-filters" aria-label={t("فیلترهای پایش")}>
      <div className="observation-filter-row">
        <label className="catalog-select-label">
          {t("بازهٔ زمانی")}
          <select
            aria-label={t("بازهٔ زمانی")}
            value={filters.range}
            onChange={(event) =>
              update("range", event.target.value as RequestFilters["range"])
            }
          >
            <option value="24h">{t("۲۴ ساعت")}</option>
            <option value="7d">{t("۷ روز")}</option>
            <option value="30d">{t("۳۰ روز")}</option>
            <option value="custom">{t("بازهٔ دلخواه")}</option>
          </select>
        </label>
        <label className="catalog-select-label">
          {t("وضعیت درخواست")}
          <select
            aria-label={t("فیلتر وضعیت درخواست")}
            value={filters.status}
            onChange={(event) =>
              update("status", event.target.value as RequestFilters["status"])
            }
          >
            <option value="all">{t("همهٔ وضعیت‌ها")}</option>
            {Object.entries(requestStatusLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {t(label)}
              </option>
            ))}
          </select>
        </label>
        <label className="catalog-select-label">
          {t("مدل / کامبو")}
          <select
            aria-label={t("فیلتر هدف درخواست")}
            value={filters.target}
            onChange={(event) => update("target", event.target.value)}
          >
            <option value="all">{t("همهٔ هدف‌ها")}</option>
            {targets.map((target) => (
              <option key={target.id} value={target.id}>
                {target.name} ·{" "}
                {target.kind === "combo" ? t("کامبو") : t("مدل")}
              </option>
            ))}
            <option value={missingGroup}>{t("هدف ثبت نشده")}</option>
          </select>
        </label>
        <label className="catalog-select-label">
          {t("ارائه‌دهندهٔ ثبت‌شده")}
          <select
            aria-label={t("فیلتر ارائه‌دهندهٔ درخواست")}
            value={filters.provider}
            onChange={(event) => update("provider", event.target.value)}
          >
            <option value="all">{t("همهٔ ارائه‌دهندگان")}</option>
            {providers.map((provider) => (
              <option key={provider.id} value={provider.id}>
                {provider.name}
              </option>
            ))}
            <option value={missingGroup}>{t("ارائه‌دهنده ثبت نشده")}</option>
          </select>
        </label>
      </div>
      {filters.range === "custom" && (
        <div className="observation-dates">
          <label>
            {t("از تاریخ (میلادی، UTC)")}
            <input
              type="date"
              aria-label={t("تاریخ شروع")}
              aria-invalid={!!error}
              aria-describedby={
                error ? "request-date-error" : "request-date-hint"
              }
              value={filters.startDate}
              min={snapshot.coverageStart.slice(0, 10)}
              max={snapshot.asOf.slice(0, 10)}
              onChange={(event) => update("startDate", event.target.value)}
            />
          </label>
          <label>
            {t("تا تاریخ (شامل روز پایان، UTC)")}
            <input
              type="date"
              aria-label={t("تاریخ پایان")}
              aria-invalid={!!error}
              aria-describedby={
                error ? "request-date-error" : "request-date-hint"
              }
              value={filters.endDate}
              min={snapshot.coverageStart.slice(0, 10)}
              max={snapshot.asOf.slice(0, 10)}
              onChange={(event) => update("endDate", event.target.value)}
            />
          </label>
          <p id="request-date-hint">
            {t("روزهای مرزی به زمان شروع پوشش و مرجع نمونه محدود می‌شوند.")}
          </p>
        </div>
      )}
      <div className="observation-search-row">
        <label className="collection-search">
          <Search size={17} aria-hidden="true" />
          <input
            type="search"
            aria-label={t("جستجوی شناسهٔ درخواست")}
            placeholder={t("جستجوی شناسهٔ درخواست…")}
            value={filters.requestId}
            onChange={(event) => update("requestId", event.target.value)}
          />
        </label>
        <button type="button" className="secondary-button" onClick={onReset}>
          {t("پاک کردن فیلترها")}
        </button>
      </div>
      {error && (
        <p className="inline-error" id="request-date-error" role="alert">
          {t(error)}
        </p>
      )}
    </section>
  );
}

export function ObservabilityState({
  state,
  error,
  onRetry,
}: {
  state: "loading" | "error" | "empty" | "unavailable" | "filtered";
  error?: string;
  onRetry?: () => void;
}) {
  const { t } = useI18n();

  const titles = {
    loading: "در حال خواندن گزارش نمونه…",
    error: "گزارش آماده نشد",
    empty: "هنوز درخواستی ثبت نشده",
    unavailable: "دادهٔ پایش در دسترس نیست",
    filtered: "درخواستی با این فیلترها پیدا نشد",
  };
  const descriptions = {
    loading: "گزارش از Mock adapter آماده می‌شود.",
    error,
    empty:
      "گزارش با موفقیت خوانده شد و هیچ رکوردی ندارد؛ این حالت با ارائه‌نشدن داده تفاوت دارد.",
    unavailable: error,
    filtered:
      "بازه، شناسه یا سایر فیلترها را تغییر دهید. آمار فقط رکوردهای فیلترشده را نشان می‌دهد.",
  };
  return (
    <div
      className="collection-empty catalog-state observation-state"
      role={state === "error" ? "alert" : "status"}
    >
      <Database size={28} aria-hidden="true" />
      <h2>{titles[state]}</h2>
      <p>{descriptions[state]}</p>
      {onRetry && (
        <button type="button" className="secondary-button" onClick={onRetry}>
          {state === "filtered"
            ? t("پاک کردن فیلترها")
            : state === "error"
              ? t("تلاش دوباره با دادهٔ نمونه")
              : t("بارگذاری دادهٔ نمونه")}
        </button>
      )}
    </div>
  );
}
