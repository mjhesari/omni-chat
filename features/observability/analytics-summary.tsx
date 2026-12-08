"use client";
import { useI18n } from "@/lib/i18n";

import { Activity, Clock3, Coins, TriangleAlert } from "lucide-react";
import {
  numberLabel,
  requestBreakdown,
  requestBuckets,
  summarizeRequests,
  timestampLabel,
} from "@/lib/observability-utils";
import type { RequestRecord } from "@/lib/types/observability";

export function AnalyticsKpis({ records }: { records: RequestRecord[] }) {
  const { locale, t } = useI18n();

  const summary = summarizeRequests(records);
  const cards = [
    {
      label: "درخواست‌ها",
      value: numberLabel(summary.requests, locale),
      unit: "درخواست",
      hint: "همهٔ وضعیت‌های انتخاب‌شده",
      icon: Activity,
    },
    {
      label: "توکن ثبت‌شده",
      value: numberLabel(summary.tokens, locale),
      unit: "توکن",
      hint: t("توکن کل موجود در {0} از {1} رکورد؛ جمع مقادیر موجود", {
        "0": numberLabel(summary.tokenCoverage, locale),
        "1": numberLabel(summary.requests, locale),
      }),
      icon: Coins,
    },
    {
      label: "میانگین تأخیر",
      value: numberLabel(summary.averageLatency, locale),
      unit: "ms",
      hint: t("میانه: {0} ms · پوشش {1} از {2}", {
        "0": numberLabel(summary.medianLatency, locale),
        "1": numberLabel(summary.latencyCoverage, locale),
        "2": numberLabel(summary.requests, locale),
      }),
      icon: Clock3,
    },
    {
      label: "نرخ خطا",
      value: numberLabel(summary.errorRate, locale),
      unit: "%",
      hint: t(
        "{0} خطا از {1} درخواست موفق یا خطادار؛ لغوشده و نامشخص خارج از مخرج",
        {
          "0": numberLabel(summary.errors, locale),
          "1": numberLabel(summary.completed, locale),
        },
      ),
      icon: TriangleAlert,
    },
  ];
  return (
    <section className="observation-kpis" aria-label={t("شاخص‌های مصرف نمونه")}>
      {cards.map(({ label, value, unit, hint, icon: Icon }) => (
        <article
          key={t(label)}
          className="observation-kpi"
          aria-label={t(label)}
        >
          <div>
            <span>{t(label)}</span>
            <Icon size={17} aria-hidden="true" />
          </div>
          <p>
            <strong>{value}</strong>
            {value !== "در دسترس نیست" && <span>{unit}</span>}
          </p>
          <small>{t(hint)}</small>
        </article>
      ))}
    </section>
  );
}

type Bucket = ReturnType<typeof requestBuckets>[number];
type Metric = "requests" | "tokens" | "errorRate";
const metrics = {
  requests: {
    title: "حجم درخواست‌ها",
    unit: "درخواست",
    color: "#b294f4",
    description: "تعداد تمام درخواست‌های فیلترشده در هر بازه.",
  },
  tokens: {
    title: "مصرف در طول زمان",
    unit: "توکن",
    color: "#55b9d7",
    description:
      "جمع توکن کل ثبت‌شده؛ رکوردهای بدون توکن از جمع کنار گذاشته می‌شوند.",
  },
  errorRate: {
    title: "روند نرخ خطا",
    unit: "%",
    color: "#e5b975",
    description:
      "خطا ÷ (موفق + خطا)؛ بدون وضعیت واجد شرایط، مقدار در دسترس نیست.",
  },
};

function UsageChart({
  buckets,
  metric,
}: {
  buckets: Bucket[];
  metric: Metric;
}) {
  const { locale, t } = useI18n();

  const config = metrics[metric];
  const max =
    metric === "errorRate"
      ? 100
      : Math.max(1, ...buckets.map((bucket) => bucket[metric] ?? 0));
  const plotLeft = 65,
    plotWidth = 310,
    plotTop = 15,
    plotHeight = 125,
    bottom = plotTop + plotHeight;
  const slot = plotWidth / buckets.length;
  const labelIndexes = [
    ...new Set([0, Math.floor((buckets.length - 1) / 2), buckets.length - 1]),
  ];
  const hourly = buckets[0].end - buckets[0].start <= 4 * 3_600_000;
  return (
    <figure className="observation-chart">
      <figcaption>
        <h2>{t(config.title)}</h2>
        <span>{config.unit} · Mock</span>
      </figcaption>
      <p>{t(config.description)}</p>
      <div
        className="observation-plot"
        tabIndex={0}
        role="region"
        aria-label={t("ناحیهٔ نمودار {0}", { "0": config.title })}
      >
        <svg
          viewBox="0 0 400 180"
          role="img"
          aria-label={t("نمودار {0} به {1}؛ مقادیر دقیق در جدول زیر", {
            "0": config.title,
            "1": config.unit,
          })}
        >
          {[0, 0.5, 1].map((ratio) => (
            <g key={ratio}>
              <line
                x1={plotLeft}
                x2={plotLeft + plotWidth}
                y1={bottom - ratio * plotHeight}
                y2={bottom - ratio * plotHeight}
                stroke="#263244"
              />
              <text
                x={plotLeft - 8}
                y={bottom - ratio * plotHeight + 4}
                textAnchor="end"
                fill="#94a3b8"
                fontSize="15"
              >
                {numberLabel(max * ratio, locale)}
              </text>
            </g>
          ))}
          {buckets.map((bucket, index) => {
            const value = bucket[metric];
            const x = plotLeft + index * slot + slot / 2;
            const height = ((value ?? 0) / max) * plotHeight;
            return (
              <g key={bucket.start}>
                <title>
                  {timestampLabel(new Date(bucket.start).toISOString())} UTC:{" "}
                  {numberLabel(value, locale)} {config.unit}
                </title>
                {value === undefined ? (
                  <text
                    x={x}
                    y={bottom - 4}
                    textAnchor="middle"
                    fill="#94a3b8"
                    fontSize="12"
                  >
                    —
                  </text>
                ) : value === 0 ? (
                  <circle cx={x} cy={bottom} r="2" fill={config.color} />
                ) : (
                  <rect
                    x={x - Math.min(slot * 0.3, 16)}
                    y={bottom - height}
                    width={Math.min(slot * 0.6, 32)}
                    height={height}
                    rx="2"
                    fill={config.color}
                  />
                )}
              </g>
            );
          })}
          {labelIndexes.map((index) => (
            <text
              key={index}
              x={plotLeft + index * slot + slot / 2}
              y="164"
              textAnchor="middle"
              fill="#94a3b8"
              fontSize="14"
            >
              {timestampLabel(
                new Date(buckets[index].start).toISOString(),
              ).slice(hourly ? 11 : 5, hourly ? 16 : 10)}
            </text>
          ))}
        </svg>
      </div>
      <div className="observation-chart-key">
        <span>{t("زمان شروع بازه · UTC")}</span>
        <span>{t("● صفر ثبت‌شده · — در دسترس نیست")}</span>
      </div>
      <details>
        <summary>{t("جدول مقادیر دقیق")}</summary>
        <div
          className="observation-table-scroll"
          role="region"
          aria-label={t("مقادیر {0}", { "0": config.title })}
          tabIndex={0}
        >
          <table className="observation-table chart-values">
            <caption>
              {t(config.title)}
              {" "}{t("· زمان UTC ·")}
              {config.unit}
            </caption>
            <thead>
              <tr>
                <th scope="col">{t("از")}</th>
                <th scope="col">{t("تا")}</th>
                <th scope="col">{config.unit}</th>
                {metric !== "requests" && <th scope="col">{t("پوشش داده")}</th>}
              </tr>
            </thead>
            <tbody>
              {buckets.map((bucket) => (
                <tr key={bucket.start}>
                  <td dir="ltr">
                    {timestampLabel(new Date(bucket.start).toISOString())}
                  </td>
                  <td dir="ltr">
                    {timestampLabel(new Date(bucket.end).toISOString())}
                  </td>
                  <td>{numberLabel(bucket[metric], locale)}</td>
                  {metric !== "requests" && (
                    <td>
                      {metric === "tokens"
                        ? t("{0} از {1} رکورد", {
                            "0": numberLabel(bucket.tokenCoverage, locale),
                            "1": numberLabel(bucket.requests, locale),
                          })
                        : t("{0} خطا / {1} واجد شرایط", {
                            "0": numberLabel(bucket.errors, locale),
                            "1": numberLabel(bucket.completed, locale),
                          })}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}

export function AnalyticsCharts({
  records,
  window,
}: {
  records: RequestRecord[];
  window: { start: number; end: number };
}) {
  const { locale, t } = useI18n();

  const buckets = requestBuckets(records, window);
  return (
    <>
      <div className="observation-charts">
        {(["requests", "tokens", "errorRate"] as const).map((metric) => (
          <UsageChart key={metric} buckets={buckets} metric={metric} />
        ))}
      </div>
      <p className="observation-chart-note">
        {t(
          "بازه‌های حداکثر یک روز به بخش‌های ۴ ساعته و بازه‌های طولانی‌تر به بخش‌های ۲۴ ساعته تقسیم می‌شوند. مرز پایانی فقط در آخرین بخش شامل می‌شود؛ جدول‌ها زمان دقیق مرزها را نشان می‌دهند.",
        )}
      </p>
      <div className="observation-breakdowns">
        {(["target", "provider"] as const).map((dimension) => {
          const groups = requestBreakdown(records, dimension);
          return (
            <section
              className="observation-panel"
              key={dimension}
              aria-label={
                dimension === "target"
                  ? t("تفکیک مدل و کامبو")
                  : t("تفکیک ارائه‌دهنده")
              }
            >
              <h2>
                {dimension === "target"
                  ? t("به تفکیک مدل و کامبو")
                  : t("به تفکیک ارائه‌دهنده")}
              </h2>
              <p>
                {t(
                  "سهم از تعداد درخواست‌های فیلترشده؛ مصرف، جمع توکن‌های موجود است.",
                )}
              </p>
              <ul className="request-breakdown">
                {groups.map((group) => (
                  <li key={group.key}>
                    <div>
                      <strong dir="auto">{group.name}</strong>
                      {group.kind && (
                        <small>
                          {group.kind === "combo" ? t("کامبو") : t("مدل")}
                        </small>
                      )}
                      <span>
                        {numberLabel(group.requests, locale)}
                        {" "}{t("درخواست ·")}{" "}
                        {numberLabel(
                          (group.requests / records.length) * 100,
                          locale,
                        )}
                        {" "}{t("٪")}
                      </span>
                    </div>
                    <div className="breakdown-track" aria-hidden="true">
                      <span
                        style={{
                          width: `${(group.requests / records.length) * 100}%`,
                        }}
                      />
                    </div>
                    <p>
                      {numberLabel(group.tokens, locale)}
                      {group.tokens !== undefined && " توکن"}
                      {" "}{t("· پوشش")} {numberLabel(group.tokenCoverage, locale)}
                      {" "}{t("از")} {numberLabel(group.requests, locale)}
                      {" "}{t("رکورد")}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}
