"use client";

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
      {label}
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
  return (
    <div className="catalog-demo-controls">
      <label>
        حالت فهرست{" "}
        <select
          aria-label="حالت نمایشی فهرست"
          value={scenario}
          onChange={(event) => onReload(event.target.value as CatalogScenario)}
        >
          <option value="normal">دادهٔ نمونه</option>
          <option value="empty">بدون داده</option>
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
          ? "در حال خواندن فهرست نمونه…"
          : status === "error"
            ? "فهرست آماده نشد"
            : (emptyTitle ?? "موردی برای نمایش نیست")}
      </h2>
      <p>
        {status === "loading"
          ? "اطلاعات فقط از Mock adapter آماده می‌شوند."
          : status === "error"
            ? error
            : "جستجو یا فیلترها را تغییر دهید؛ برای فهرست خالی می‌توانید دادهٔ نمونه را بارگذاری کنید."}
      </p>
      {onRetry && status !== "loading" && (
        <button type="button" className="secondary-button" onClick={onRetry}>
          {status === "error"
            ? "تلاش دوباره"
            : "پاک کردن فیلترها و بارگذاری نمونه"}
        </button>
      )}
    </div>
  );
}
