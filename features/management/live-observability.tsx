"use client";
import { useI18n } from "@/lib/i18n";

import { useEffect, useMemo, useRef, useState } from "react";
import { managementAdapter } from "@/lib/adapters/management";
import type {
  LiveAnalytics,
  LiveLogPage,
  LiveTrace,
} from "@/lib/types/management";
import type { RequestRecord } from "@/lib/types/observability";
import { LiveFrame } from "./live-frame";
import { RequestTable } from "@/features/observability/request-table";
import { Activity, Coins, Clock3, CircleCheck } from "lucide-react";
import { Modal } from "@/components/ui/modal";

function useLiveRead<T>(kind: "analytics" | "logs", query: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const read =
      kind === "analytics"
        ? managementAdapter.analytics
        : managementAdapter.logs;
    void Promise.resolve().then(() => {
      if (!controller.signal.aborted) {
        setData(null);
        setError("");
        setLoading(true);
      }
    });
    read(query, controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) {
          setData(value as T);
          setLoading(false);
        }
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          setError(
            reason instanceof Error
              ? reason.message
              : "دریافت گزارش ناموفق بود.",
          );
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, [kind, query, attempt]);
  return { data, error, loading, reload: () => setAttempt((n) => n + 1) };
}

export function LiveAnalyticsPage() {
  const { t, number } = useI18n();
  const [range, setRange] = useState("1d"),
    [from, setFrom] = useState(""),
    [to, setTo] = useState("");
  const [query, setQuery] = useState("range=1d"),
    [validation, setValidation] = useState("");
  const report = useLiveRead<LiveAnalytics>("analytics", query);
  const data = report.data;
  const maxDaily = Math.max(
    1,
    ...(data?.daily.map((row) => row.requests ?? 0) ?? []),
  );
  return (
    <LiveFrame
      title={t("تحلیل مصرف")}
      description={t("مصرف، عملکرد و خطاها در یک نگاه.")}
      {...report}
    >
      <form
        className="live-actions live-report-filters"
        onSubmit={(event) => {
          event.preventDefault();
          const params = new URLSearchParams({ range });
          if (range === "custom") {
            if (!from || !to || Date.parse(from + "Z") > Date.parse(to + "Z")) {
              setValidation(t("ابتدا و انتهای بازهٔ UTC را درست وارد کنید."));
              return;
            }
            params.set("from", new Date(from + "Z").toISOString());
            params.set("to", new Date(to + "Z").toISOString());
          }
          setValidation("");
          setQuery(params.toString());
        }}
      >
        <label className="catalog-select-label">
          {t("بازه")}
          <select
            aria-label={t("بازه")}
            value={range}
            onChange={(e) => setRange(e.target.value)}
          >
            <option value="1d">{t("۲۴ ساعت")}</option>
            <option value="7d">{t("۷ روز")}</option>
            <option value="30d">{t("۳۰ روز")}</option>
            <option value="custom">{t("دلخواه · UTC")}</option>
          </select>
        </label>
        {range === "custom" && (
          <>
            <label>
              {t("از · UTC")}
              <input
                type="datetime-local"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                required
              />
            </label>
            <label>
              {t("تا · UTC")}
              <input
                type="datetime-local"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                required
              />
            </label>
          </>
        )}
        <button type="submit" className="secondary-button">
          {t("اعمال بازه")}
        </button>
      </form>
      {validation && <p role="alert">{t(validation)}</p>}
      {data && (
        <>
          <p className="field-hint live-report-range">
            <bdi>{data.from.slice(0, 16).replace("T", " ")}</bdi> —{" "}
            <bdi>{data.to.slice(0, 16).replace("T", " ")}</bdi> UTC
          </p>
          <section className="observation-kpis">
            {[
              [t("درخواست‌ها"), data.summary.requests, Activity],
              [t("توکن کل"), data.summary.tokens, Coins],
              [t("میانگین تأخیر · ms"), data.summary.averageLatencyMs, Clock3],
              [
                t("موفقیت · درصد"),
                data.summary.successRatePercent,
                CircleCheck,
              ],
            ].map(([label, value, Icon]) => {
              const Mark = Icon as typeof Activity;
              return (
                <article className="observation-kpi" key={String(label)}>
                  <div>
                    <span>{String(label)}</span>
                    <Mark size={18} aria-hidden="true" />
                  </div>
                  <p>
                    <strong>{number(value as number | undefined)}</strong>
                  </p>
                  <small>
                    {t("ثبت‌شده روی درگاه", "Recorded by the gateway")}
                  </small>
                </article>
              );
            })}
          </section>
          <section className="observation-panel live-daily-panel">
            <div className="observation-panel-heading">
              <div>
                <h2>{t("روند روزانه")}</h2>
                <p>
                  {t(
                    "تعداد درخواست‌های ثبت‌شده در هر روز",
                    "Recorded requests by day",
                  )}
                </p>
              </div>
              <span className="live-source-badge">UTC</span>
            </div>
            {data.daily.length > 0 && (
              <div className="live-daily-chart" aria-hidden="true">
                {data.daily.map((row) => (
                  <div className="live-daily-column" key={row.date}>
                    <span>{number(row.requests)}</span>
                    <div
                      style={{
                        height:
                          row.requests === undefined
                            ? 0
                            : Math.max(2, (row.requests / maxDaily) * 140),
                      }}
                    />
                    <small>{row.date.slice(5)}</small>
                  </div>
                ))}
              </div>
            )}
            <details className="live-daily-details">
              <summary>{t("جدول مقادیر دقیق")}</summary>
              <div
                className="live-table-scroll"
                role="region"
                tabIndex={0}
                aria-label={t("جدول روند روزانه")}
              >
                <table>
                  <thead>
                    <tr>
                      <th>{t("تاریخ")}</th>
                      <th>{t("درخواست")}</th>
                      <th>{t("توکن")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.daily.map((row) => (
                      <tr key={row.date}>
                        <td>
                          <bdi>{row.date}</bdi>
                        </td>
                        <td>{number(row.requests)}</td>
                        <td>{number(row.tokens)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
            {!data.daily.length && <p>{t("رکورد روزانه‌ای ثبت نشده است.")}</p>}
          </section>
          <div className="live-breakdowns">
            {[
              {
                title: t("مدل‌ها · حداکثر ۵۰ ردیف درگاه"),
                rows: data.models.map((row) => ({
                  id: row.model,
                  requests: row.requests,
                  tokens: row.tokens,
                })),
              },
              {
                title: t("ارائه‌دهندگان"),
                rows: data.providers.map((row) => ({
                  id: row.provider,
                  requests: row.requests,
                  tokens: row.tokens,
                })),
              },
            ].map((group) => (
              <section className="observation-panel" key={group.title}>
                <h2>{group.title}</h2>
                {group.rows.map((row, i) => (
                  <div className="live-breakdown-row" key={row.id}>
                    <span className="live-rank">{number(i + 1)}</span>
                    <div>
                      <div className="live-breakdown-label">
                        <strong dir="auto">{row.id}</strong>
                        <span>
                          {number(row.requests)} {t("درخواست")}
                        </span>
                      </div>
                      <div className="live-breakdown-track" aria-hidden="true">
                        <span
                          style={{
                            width:
                              row.requests !== undefined &&
                              data.summary.requests
                                ? `${Math.min(100, (row.requests / data.summary.requests) * 100)}%`
                                : "0%",
                          }}
                        />
                      </div>
                      <small>
                        {number(row.tokens)} {t("توکن")}
                      </small>
                    </div>
                  </div>
                ))}
              </section>
            ))}
          </div>
          <p className="collection-footnote">
            {t(
              "پوشش و دقت ثبت: نامشخص؛ وابسته به سیاست نگهداری و ثبت درگاه. فیلتر مدل/وضعیت روی این خلاصه پشتیبانی نمی‌شود.",
            )}
          </p>
        </>
      )}
    </LiveFrame>
  );
}

function LiveDetail({
  record,
  onClose,
}: {
  record: RequestRecord;
  onClose: () => void;
}) {
  const { t } = useI18n();

  const dialog = useRef<HTMLDialogElement>(null);
  const controller = useRef<AbortController | null>(null);
  const [payload, setPayload] = useState<{
    prompt?: string;
    response?: string;
  } | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    dialog.current?.showModal();
    return () => controller.current?.abort();
  }, []);
  function reveal() {
    const request = new AbortController();
    controller.current = request;
    setLoading(true);
    setError("");
    managementAdapter
      .payload(record.key, request.signal)
      .then((value) => {
        if (!request.signal.aborted) setPayload(value);
      })
      .catch((reason: unknown) => {
        if (!request.signal.aborted)
          setError(
            reason instanceof Error ? reason.message : "محتوا در دسترس نیست.",
          );
      })
      .finally(() => {
        if (!request.signal.aborted) setLoading(false);
      });
  }
  return (
    <Modal
      dialogRef={dialog}
      labelledBy="live-log-title"
      className="live-dialog"
      onClose={onClose}
    >
      <div className="dialog-heading">
        <h2 id="live-log-title">{t("جزئیات رکورد")}</h2>
        <button
          type="button"
          className="secondary-button"
          onClick={() => dialog.current?.close()}
        >
          {t("بستن جزئیات")}
        </button>
      </div>
      <dl>
        {Object.entries({
          ...record.requestMetadata,
          ...record.responseMetadata,
        }).map(([label, value]) => (
          <div key={t(String(label))}>
            <dt>{t(String(label))}</dt>
            <dd dir="auto">{value}</dd>
          </div>
        ))}
      </dl>
      <p>
        {t(
          "محتوا ابتدا پنهان است؛ فقط متن پیام‌های ثبت‌شده نمایش داده می‌شود.",
        )}
      </p>
      {loading ? (
        <p role="status">{t("در حال دریافت محتوا…")}</p>
      ) : payload ? (
        <>
          <button
            type="button"
            className="secondary-button"
            onClick={() => setPayload(null)}
          >
            {t("پنهان کردن محتوا")}
          </button>
          <h3>{t("درخواست")}</h3>
          <pre
            tabIndex={0}
            role="region"
            aria-label={t("متن درخواست")}
            dir="auto"
          >
            {payload.prompt ?? t("متن ثبت نشده یا قالب آن پشتیبانی نمی‌شود.")}
          </pre>
          <h3>{t("پاسخ")}</h3>
          <pre tabIndex={0} role="region" aria-label={t("متن پاسخ")} dir="auto">
            {payload.response ?? t("متن ثبت نشده یا قالب آن پشتیبانی نمی‌شود.")}
          </pre>
        </>
      ) : (
        <button type="button" className="secondary-button" onClick={reveal}>
          {t("نمایش محتوای متن")}
        </button>
      )}
      {error && <p role="alert">{t(error)}</p>}
    </Modal>
  );
}

function TraceLookup() {
  const { t } = useI18n();

  const [id, setId] = useState("");
  const [data, setData] = useState<LiveTrace | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  return (
    <section className="settings-card">
      <h2>{t("مسیر اجرای ثبت‌شدهٔ کامبو")}</h2>
      <p>
        {t(
          "شناسهٔ واقعی اجرای combo- را وارد کنید. این جستجو مستقل از ردیف‌های لاگ است؛ اعضای کامبو مسیر اجرا محسوب نمی‌شوند. داده ممکن است پس از ۳۰ دقیقه منقضی شود.",
        )}
      </p>
      <form
        className="live-actions"
        onSubmit={(event) => {
          event.preventDefault();
          controller.current?.abort();
          const request = new AbortController();
          controller.current = request;
          setLoading(true);
          setData(null);
          setError("");
          managementAdapter
            .trace(id.trim(), request.signal)
            .then((value) => {
              if (!request.signal.aborted) setData(value);
            })
            .catch((reason: unknown) => {
              if (!request.signal.aborted)
                setError(
                  reason instanceof Error
                    ? reason.message
                    : "مسیر ثبت نشده است.",
                );
            })
            .finally(() => {
              if (!request.signal.aborted) setLoading(false);
            });
        }}
      >
        <label>
          {t("شناسهٔ اجرای کامبو")}
          <input
            dir="ltr"
            value={id}
            onChange={(e) => setId(e.target.value)}
            required
            maxLength={196}
            pattern="combo-[A-Za-z0-9-]+"
          />
        </label>
        <button type="submit" className="secondary-button" disabled={loading}>
          {t("دریافت مسیر ثبت‌شده")}
        </button>
      </form>
      {loading && <p role="status">{t("دریافت مسیر…")}</p>}
      {error && <p role="alert">{t(error)}</p>}
      {data && (
        <>
          <p dir="ltr">{data.id}</p>
          <ol>
            {data.steps.map((step, i) => (
              <li key={i}>
                <bdi>{step.model ?? t("نامشخص")}</bdi> · {step.decision}{" "}
                {step.reason && `· ${step.reason}`}
              </li>
            ))}
          </ol>
          {!data.steps.length && <p>{t("تصمیمی ثبت نشده است.")}</p>}
        </>
      )}
    </section>
  );
}

export function LiveLogsPage() {
  const { t, number } = useI18n();

  const [filters, setFilters] = useState({
    status: "",
    model: "",
    provider: "",
    correlationId: "",
  });
  const [applied, setApplied] = useState(filters);
  const [offset, setOffset] = useState(0);
  const [limit, setLimit] = useState(20);
  const [selected, setSelected] = useState<RequestRecord | null>(null);
  const query = useMemo(
    () =>
      new URLSearchParams({
        offset: String(offset),
        limit: String(limit),
        ...Object.fromEntries(
          Object.entries(applied).filter(([, value]) => value),
        ),
      }).toString(),
    [applied, offset, limit],
  );
  const report = useLiveRead<LiveLogPage>("logs", query);
  return (
    <LiveFrame
      title={t("گزارش درخواست‌ها")}
      description={t(
        "پنجرهٔ صفحه‌بندی‌شدهٔ رکوردهای ذخیره‌شده؛ تعداد کل از این داده به دست نمی‌آید.",
      )}
      {...report}
    >
      <form
        className="live-actions"
        onSubmit={(event) => {
          event.preventDefault();
          setSelected(null);
          setOffset(0);
          setApplied({ ...filters });
        }}
      >
        <label>
          {t("وضعیت")}
          <select
            aria-label={t("وضعیت")}
            value={filters.status}
            onChange={(e) => setFilters({ ...filters, status: e.target.value })}
          >
            <option value="">{t("همه")}</option>
            <option value="ok">{t("موفق · HTTP 2xx")}</option>
            <option value="error">{t("خطا")}</option>
          </select>
        </label>
        {[
          ["model", "مدل"],
          ["provider", "ارائه‌دهنده"],
          ["correlationId", "شناسهٔ همبستگی"],
        ].map(([key, label]) => (
          <label key={key}>
            {t(String(label))}
            <input
              value={filters[key as keyof typeof filters]}
              onChange={(e) =>
                setFilters({ ...filters, [key]: e.target.value })
              }
              maxLength={200}
            />
          </label>
        ))}
        <button type="submit" className="primary-button">
          {t("اعمال فیلترها")}
        </button>
      </form>
      <p className="field-hint">
        {t(
          "جستجوهای مدل و شناسه در درگاه شامل تطبیق جزئی هستند. فیلتر زمانی روی این endpoint پشتیبانی نمی‌شود. درخواست‌های فعال و رکوردهای موقت از این پنجره کنار گذاشته می‌شوند؛ پایان کل تاریخچه ممکن است نامشخص بماند.",
        )}
      </p>
      {report.data && (
        <>
          <p role="status">
            {number(report.data.records.length)}{" "}
            {t("رکورد در این پنجره · مجموع کل نامشخص")}
          </p>
          <label>
            {t("تعداد در صفحه")}
            <select
              aria-label={t("تعداد در صفحه")}
              value={limit}
              onChange={(e) => {
                setOffset(0);
                setLimit(Number(e.target.value));
              }}
            >
              {[10, 20, 50].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          {report.data.records.length ? (
            <RequestTable
              records={report.data.records}
              onOpen={setSelected}
              caption={t("رکوردهای واقعی درگاه")}
            />
          ) : (
            <p role="status">{t("در این پنجره رکورد ذخیره‌شده‌ای برنگشت.")}</p>
          )}
          <nav className="live-actions" aria-label={t("صفحه‌بندی رکوردها")}>
            <button
              type="button"
              className="secondary-button"
              disabled={offset === 0}
              onClick={() => setOffset(Math.max(0, offset - limit))}
            >
              {t("قبلی")}
            </button>
            <span>
              {t("جابه‌جایی:")}
              {number(offset)} {t("· ادامه:")}{" "}
              {report.data.hasMore === undefined
                ? t("نامشخص")
                : report.data.hasMore
                  ? t("دارد")
                  : t("پایان پنجره")}
            </span>
            <button
              type="button"
              className="secondary-button"
              disabled={
                report.data.hasMore === false ||
                (!report.data.records.length && report.data.hasMore !== true)
              }
              onClick={() => setOffset(offset + limit)}
            >
              {t("بعدی")}
            </button>
          </nav>
        </>
      )}
      <TraceLookup />
      {selected && (
        <LiveDetail
          key={selected.key}
          record={selected}
          onClose={() => setSelected(null)}
        />
      )}
    </LiveFrame>
  );
}
