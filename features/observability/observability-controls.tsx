"use client";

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
  return (
    <div className="catalog-demo-controls">
      <label>
        حالت گزارش
        <select
          aria-label="حالت نمایشی پایش"
          value={scenario}
          onChange={(event) =>
            onReload(event.target.value as ObservabilityScenario)
          }
        >
          <option value="normal">دادهٔ نمونه</option>
          <option value="empty">بدون داده</option>
          <option value="unavailable">در دسترس نیست</option>
          <option value="error">خطای نمونه</option>
        </select>
      </label>
      <button
        type="button"
        className="secondary-button"
        disabled={loading}
        onClick={() => onReload("normal")}
      >
        <RefreshCw size={15} aria-hidden="true" />
        تازه‌سازی Mock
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
    <section className="observation-filters" aria-label="فیلترهای پایش">
      <div className="observation-filter-row">
        <label className="catalog-select-label">
          بازهٔ زمانی
          <select
            aria-label="بازهٔ زمانی"
            value={filters.range}
            onChange={(event) =>
              update("range", event.target.value as RequestFilters["range"])
            }
          >
            <option value="24h">۲۴ ساعت</option>
            <option value="7d">۷ روز</option>
            <option value="30d">۳۰ روز</option>
            <option value="custom">بازهٔ دلخواه</option>
          </select>
        </label>
        <label className="catalog-select-label">
          وضعیت درخواست
          <select
            aria-label="فیلتر وضعیت درخواست"
            value={filters.status}
            onChange={(event) =>
              update("status", event.target.value as RequestFilters["status"])
            }
          >
            <option value="all">همهٔ وضعیت‌ها</option>
            {Object.entries(requestStatusLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="catalog-select-label">
          مدل / کامبو
          <select
            aria-label="فیلتر هدف درخواست"
            value={filters.target}
            onChange={(event) => update("target", event.target.value)}
          >
            <option value="all">همهٔ هدف‌ها</option>
            {targets.map((target) => (
              <option key={target.id} value={target.id}>
                {target.name} · {target.kind === "combo" ? "کامبو" : "مدل"}
              </option>
            ))}
            <option value={missingGroup}>هدف ثبت نشده</option>
          </select>
        </label>
        <label className="catalog-select-label">
          ارائه‌دهندهٔ ثبت‌شده
          <select
            aria-label="فیلتر ارائه‌دهندهٔ درخواست"
            value={filters.provider}
            onChange={(event) => update("provider", event.target.value)}
          >
            <option value="all">همهٔ ارائه‌دهندگان</option>
            {providers.map((provider) => (
              <option key={provider.id} value={provider.id}>
                {provider.name}
              </option>
            ))}
            <option value={missingGroup}>ارائه‌دهنده ثبت نشده</option>
          </select>
        </label>
      </div>
      {filters.range === "custom" && (
        <div className="observation-dates">
          <label>
            از تاریخ (میلادی، UTC)
            <input
              type="date"
              aria-label="تاریخ شروع"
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
            تا تاریخ (شامل روز پایان، UTC)
            <input
              type="date"
              aria-label="تاریخ پایان"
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
            روزهای مرزی به زمان شروع پوشش و مرجع نمونه محدود می‌شوند.
          </p>
        </div>
      )}
      <div className="observation-search-row">
        <label className="collection-search">
          <Search size={17} aria-hidden="true" />
          <input
            type="search"
            aria-label="جستجوی شناسهٔ درخواست"
            placeholder="جستجوی شناسهٔ درخواست…"
            value={filters.requestId}
            onChange={(event) => update("requestId", event.target.value)}
          />
        </label>
        <button type="button" className="secondary-button" onClick={onReset}>
          پاک کردن فیلترها
        </button>
      </div>
      {error && (
        <p className="inline-error" id="request-date-error" role="alert">
          {error}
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
            ? "پاک کردن فیلترها"
            : state === "error"
              ? "تلاش دوباره با دادهٔ نمونه"
              : "بارگذاری دادهٔ نمونه"}
        </button>
      )}
    </div>
  );
}
