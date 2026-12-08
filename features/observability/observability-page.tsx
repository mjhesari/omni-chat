"use client";
import { useI18n } from "@/lib/i18n";

import Link from "next/link";
import { useState } from "react";
import { ChevronLeft, ChevronRight, FlaskConical } from "lucide-react";
import {
  defaultRequestFilters,
  filterRequests,
  getRequestWindow,
  numberLabel,
  timestampLabel,
} from "@/lib/observability-utils";
import type {
  ObservabilityScenario,
  RequestFilters,
  RequestRecord,
} from "@/lib/types/observability";
import { useObservability } from "./use-observability";
import {
  ObservabilityControls,
  ObservabilityState,
  RequestFilterBar,
} from "./observability-controls";
import { AnalyticsCharts, AnalyticsKpis } from "./analytics-summary";
import { RequestTable } from "./request-table";
import { RequestDetail } from "./request-detail";

export function ObservabilityPage({ mode }: { mode: "analytics" | "logs" }) {
  const { locale, t } = useI18n();

  const { data, status, error, scenario, reload } = useObservability();
  const [filters, setFilters] = useState<RequestFilters>(defaultRequestFilters);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [selected, setSelected] = useState<RequestRecord | null>(null);
  const analytics = mode === "analytics";
  const window = data ? getRequestWindow(filters, data) : null;
  const records =
    data && window ? filterRequests(data.records, filters, window) : [];
  const pages = Math.max(1, Math.ceil(records.length / pageSize));
  const currentPage = Math.min(page, pages);
  const visibleRecords = analytics
    ? records.slice(0, 10)
    : records.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  function changeFilters(next: RequestFilters) {
    setFilters(next);
    setPage(1);
  }
  function reset() {
    changeFilters(defaultRequestFilters);
  }
  function refresh(next: ObservabilityScenario) {
    setSelected(null);
    setPage(1);
    reload(next);
  }
  const ready = status === "ready" && data?.availability === "available";
  return (
    <div className="collection-page catalog-page observation-page">
      <div className="collection-inner">
        <header className="collection-heading">
          <div>
            <p className="eyebrow" dir="ltr">
              OBSERVABILITY / {analytics ? "ANALYTICS" : "REQUEST LOGS"}
            </p>
            <h1>{analytics ? t("تحلیل مصرف") : t("گزارش درخواست‌ها")}</h1>
            <p>
              {analytics
                ? t("مصرف، عملکرد و خطاها در یک نگاه.")
                : t("هر درخواست، با اطلاعاتی که در رکورد آن موجود است.")}
            </p>
          </div>
          <ObservabilityControls
            scenario={scenario}
            loading={status === "loading"}
            onReload={refresh}
          />
        </header>
        <div className="catalog-notice">
          <FlaskConical size={18} aria-hidden="true" />
          <p>
            <strong>{t("دادهٔ نمونه · Mock")}</strong>
            {" "}{t(
              "این گزارش مستقل از گفتگوها و Route Preview است و مصرف واقعی OmniRoute را نشان نمی‌دهد. تمام فیلترها روی همین نمونه اثر می‌کنند.",
            )}
          </p>
        </div>
        <nav className="observation-tabs" aria-label={t("صفحات پایش")}>
          <Link href="/analytics" aria-current={analytics ? "page" : undefined}>
            {t("تحلیل مصرف")}
          </Link>
          <Link href="/logs" aria-current={!analytics ? "page" : undefined}>
            {t("گزارش درخواست‌ها")}
          </Link>
        </nav>
        {data && (
          <p className="observation-reference">
            {t("پوشش نمونه:")}
            {" "}<bdi>{timestampLabel(data.coverageStart)}</bdi>
            {" "}{t("تا")} {" "}<bdi>{timestampLabel(data.asOf)}</bdi>
            {" "}{t("UTC · بازه‌های آماده نسبت به این مرجع ثابت محاسبه می‌شوند.")}
          </p>
        )}
        {status === "loading" ? (
          <ObservabilityState state="loading" />
        ) : status === "error" ? (
          <ObservabilityState
            state="error"
            error={t(error)}
            onRetry={() => refresh("normal")}
          />
        ) : data?.availability === "unavailable" ? (
          <ObservabilityState
            state="unavailable"
            error={data.reason}
            onRetry={() => refresh("normal")}
          />
        ) : null}
        {ready && data && window && (
          <>
            <RequestFilterBar
              filters={filters}
              snapshot={data}
              error={window.error}
              onChange={changeFilters}
              onReset={reset}
            />
            {!window.error && (
              <p className="observation-results" role="status">
                {numberLabel(records.length, locale)}
                {" "}{t("درخواست در بازهٔ")}{" "}
                <bdi>
                  {timestampLabel(new Date(window.start).toISOString())}
                </bdi>{" "}
                {t("تا")}{" "}
                <bdi>{timestampLabel(new Date(window.end).toISOString())}</bdi>{" "}
                UTC
              </p>
            )}
            {data.records.length === 0 ? (
              <ObservabilityState
                state="empty"
                onRetry={() => {
                  reset();
                  refresh("normal");
                }}
              />
            ) : window.error ? (
              <p className="field-hint">
                {t("برای نمایش گزارش، بازهٔ زمانی را اصلاح کنید.")}
              </p>
            ) : records.length === 0 ? (
              <ObservabilityState state="filtered" onRetry={reset} />
            ) : (
              <>
                {analytics && (
                  <>
                    <AnalyticsKpis records={records} />
                    <AnalyticsCharts records={records} window={window} />
                  </>
                )}
                <section
                  className="observation-panel observation-requests"
                  aria-label={t("درخواست‌های فیلترشده")}
                >
                  <div className="observation-panel-heading">
                    <div>
                      <h2>
                        {analytics
                          ? t("آخرین درخواست‌ها")
                          : t("فهرست درخواست‌ها")}
                      </h2>
                      <p>
                        {analytics
                          ? t(
                              "۱۰ رکورد آخر از نتیجهٔ فیلترها؛ برای دیدن همه، گزارش درخواست‌ها را باز کنید.",
                            )
                          : t(
                              "هر فیلتر، کل مجموعه را پیش از صفحه‌بندی محدود می‌کند.",
                            )}
                      </p>
                    </div>
                    {analytics ? (
                      <Link href="/logs" className="secondary-button">
                        {t("همهٔ گزارش‌ها")}
                      </Link>
                    ) : (
                      <label className="catalog-select-label">
                        {t("تعداد در صفحه")}
                        <select
                          aria-label={t("تعداد درخواست در صفحه")}
                          value={pageSize}
                          onChange={(event) => {
                            setPageSize(Number(event.target.value));
                            setPage(1);
                          }}
                        >
                          <option value={10}>{t("۱۰")}</option>
                          <option value={20}>{t("۲۰")}</option>
                          <option value={50}>{t("۵۰")}</option>
                        </select>
                      </label>
                    )}
                  </div>
                  <RequestTable
                    records={visibleRecords}
                    onOpen={setSelected}
                    caption={
                      analytics
                        ? t("آخرین درخواست‌های نمونه")
                        : t("درخواست‌های نمونه")
                    }
                  />
                  {!analytics && (
                    <nav
                      className="request-pagination"
                      aria-label={t("صفحه‌بندی درخواست‌ها")}
                    >
                      <p role="status">
                        {t("صفحهٔ")}
                        {numberLabel(currentPage, locale)}
                        {" "}{t("از")}
                        {numberLabel(pages, locale)} {" "}{t("· رکورد")}
                        {numberLabel(
                          (currentPage - 1) * pageSize + 1,
                          locale,
                        )}{" "}
                        {t("تا")}{" "}
                        {numberLabel(
                          Math.min(currentPage * pageSize, records.length),
                          locale,
                        )}{" "}
                        {t("از")}
                        {numberLabel(records.length, locale)}
                      </p>
                      <div>
                        <button
                          type="button"
                          className="secondary-button"
                          disabled={currentPage === 1}
                          onClick={() => setPage(currentPage - 1)}
                        >
                          <ChevronRight size={16} aria-hidden="true" />
                          {t("قبلی")}
                        </button>
                        <button
                          type="button"
                          className="secondary-button"
                          disabled={currentPage === pages}
                          onClick={() => setPage(currentPage + 1)}
                        >
                          {t("بعدی")}
                          <ChevronLeft size={16} aria-hidden="true" />
                        </button>
                      </div>
                    </nav>
                  )}
                </section>
              </>
            )}
          </>
        )}
        <p className="collection-footnote">
          {t(
            "فیلد ثبت‌نشده با صفر جایگزین نمی‌شود. هزینه، trace و metadata فقط در صورت وجود داده نمایش داده می‌شوند. محتوا در جزئیات به‌صورت پیش‌فرض پنهان است.",
          )}
        </p>
        {selected && (
          <RequestDetail
            key={selected.key}
            record={selected}
            onClose={() => setSelected(null)}
          />
        )}
      </div>
    </div>
  );
}
