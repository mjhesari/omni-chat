"use client";

import Link from "next/link";
import {
  Activity,
  Blocks,
  ChevronDown,
  CircleAlert,
  CircleCheck,
  Cpu,
  Database,
  MessageSquare,
  Network,
  Plug,
  Settings2,
} from "lucide-react";
import { formatActivity } from "@/lib/workspace-utils";
import { useGateway } from "./gateway-provider";
import { GatewayControls } from "./gateway-controls";
import { GatewayResult } from "./gateway-result";

export function GatewayOverviewPage() {
  const { overview, checking, settings, ready, storageError } = useGateway();
  const stats = [
    {
      label: "ارائه‌دهندگان فعال",
      icon: Plug,
      value: overview?.providers.filter(
        (provider) => provider.status !== "unavailable",
      ).length,
      hint: "ارائه‌دهندگان نمونه",
    },
    {
      label: "مدل‌های در دسترس",
      icon: Cpu,
      value: overview?.availableModels,
      hint: "مدل‌های فهرست Mock",
    },
    {
      label: "کامبوهای در دسترس",
      icon: Blocks,
      value: overview?.availableCombos,
      hint: "نمونه‌های پایه؛ بدون طرح محلی",
    },
    {
      label: "درخواست‌ها",
      icon: Activity,
      value: overview?.requestCount,
      hint: "دادهٔ مصرف ارائه نشده",
    },
  ];
  return (
    <div className="collection-page gateway-page">
      <div className="collection-inner">
        <div className="collection-heading">
          <div>
            <p className="eyebrow" dir="ltr">
              GATEWAY / OVERVIEW
            </p>
            <h1>یک نگاه به درگاه شما</h1>
            <p>وضعیت اتصال و ارائه‌دهندگان، در یک نمای روشن.</p>
          </div>
          <Link href="/settings/connection" className="secondary-button">
            <Settings2 size={17} aria-hidden="true" />
            تنظیم اتصال
          </Link>
        </div>
        <div className="gateway-mock-notice">
          <Network size={18} aria-hidden="true" />
          <p>
            <strong>محیط آزمایشی · Mock</strong> همهٔ وضعیت‌ها و اطلاعات
            ارائه‌دهندگان در این صفحه شبیه‌سازی شده‌اند. هیچ درخواست واقعی به
            درگاه ارسال نمی‌شود.
          </p>
        </div>
        {storageError && (
          <p className="gateway-storage-error" role="alert">
            {storageError}
          </p>
        )}
        <div className="gateway-top-grid">
          <GatewayResult />
          <section
            className="gateway-test-card"
            aria-labelledby="gateway-test-title"
          >
            <span className="section-eyebrow">آزمایش تجربهٔ اتصال</span>
            <h2 id="gateway-test-title">وضعیت‌های مختلف را امتحان کنید</h2>
            <p>
              یک سناریو انتخاب کنید و رفتار رابط را در حالت موفق، خطا، نامشخص یا
              بدون داده ببینید.
            </p>
            <GatewayControls />
            {!settings.baseUrl && (
              <p className="field-hint">
                برای فعال شدن آزمایش، ابتدا نشانی نمونه را ذخیره کنید.
              </p>
            )}
            <Link href="/chat" className="gateway-text-link">
              <MessageSquare size={15} aria-hidden="true" />
              رفتن به چت آزمایشی
            </Link>
          </section>
        </div>
        <section
          className="gateway-stats"
          aria-label="خلاصهٔ داده‌های نمونه"
          aria-busy={checking || !ready}
        >
          {stats.map(({ label, icon: Icon, value, hint }) => (
            <article className="gateway-stat-card" key={label}>
              <div>
                <span>{label}</span>
                <Icon size={18} aria-hidden="true" />
              </div>
              {checking || !ready ? (
                <span
                  className="gateway-value-skeleton"
                  aria-label="در حال بارگذاری"
                />
              ) : (
                <strong>
                  {value === undefined ? "—" : value.toLocaleString("fa-IR")}
                </strong>
              )}
              <p>{value === undefined ? "در دسترس نیست" : hint}</p>
            </article>
          ))}
        </section>
        <div className="gateway-data-grid">
          <section
            className="gateway-data-card"
            aria-labelledby="provider-summary-title"
          >
            <div className="gateway-section-heading">
              <h2 id="provider-summary-title">ارائه‌دهندگان</h2>
              <span className="sample-tag">خلاصهٔ Mock</span>
            </div>
            {checking || !ready ? (
              <div className="gateway-section-state" role="status">
                در حال آماده‌سازی فهرست نمونه…
              </div>
            ) : overview?.providers.length ? (
              <div className="provider-summaries">
                {overview.providers.map((provider) => (
                  <details className="provider-summary" key={provider.id}>
                    <summary>
                      <span className="provider-initial" aria-hidden="true">
                        {provider.name[0]}
                      </span>
                      <span className="provider-summary-name" dir="ltr">
                        {provider.name}
                      </span>
                      <span
                        className={`provider-health health-${provider.status}`}
                      >
                        {provider.status === "ready" ? (
                          <CircleCheck size={13} aria-hidden="true" />
                        ) : (
                          <CircleAlert size={13} aria-hidden="true" />
                        )}
                        {provider.status === "ready"
                          ? "آماده"
                          : provider.status === "degraded"
                            ? "افت عملکرد"
                            : "خارج از دسترس"}
                      </span>
                      <ChevronDown
                        size={15}
                        aria-hidden="true"
                        className="provider-chevron"
                      />
                    </summary>
                    <div className="provider-summary-details">
                      <p>{provider.description}</p>
                      <p className="field-hint">مدل‌های نمونه:</p>
                      <div className="provider-model-tags">
                        {provider.modelNames.map((name) => (
                          <span key={name} dir="ltr">
                            {name}
                          </span>
                        ))}
                      </div>
                    </div>
                  </details>
                ))}
              </div>
            ) : (
              <div className="gateway-section-state">
                <Plug size={26} aria-hidden="true" />
                <h3>
                  {overview
                    ? "ارائه‌دهنده‌ای در این نمونه نیست"
                    : "فهرست هنوز دریافت نشده"}
                </h3>
                <p>
                  {overview
                    ? "سناریوی بدون داده انتخاب شده است."
                    : "پس از آزمایش موفق، داده‌های نمونه اینجا نمایش داده می‌شوند."}
                </p>
              </div>
            )}
          </section>
          <section
            className="gateway-data-card"
            aria-labelledby="gateway-activity-title"
          >
            <div className="gateway-section-heading">
              <h2 id="gateway-activity-title">فعالیت و هشدارها</h2>
              <span className="sample-tag">Mock</span>
            </div>
            {checking || !ready ? (
              <div className="gateway-section-state" role="status">
                در حال آماده‌سازی رویدادهای نمونه…
              </div>
            ) : overview?.activity.length ? (
              <div className="gateway-activity-list">
                {overview.activity.map((event) => (
                  <article
                    className={`gateway-activity activity-${event.severity}`}
                    key={event.id}
                  >
                    <span className="activity-icon">
                      {event.severity === "warning" ? (
                        <CircleAlert size={17} aria-hidden="true" />
                      ) : (
                        <CircleCheck size={17} aria-hidden="true" />
                      )}
                    </span>
                    <div>
                      <h3>{event.title}</h3>
                      <p>{event.description}</p>
                      <time dateTime={event.timestamp}>
                        {formatActivity(event.timestamp)}
                      </time>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="gateway-section-state">
                <Database size={26} aria-hidden="true" />
                <h3>رویدادی برای نمایش نیست</h3>
                <p>فعالیت واقعی از درگاه دریافت نشده است.</p>
              </div>
            )}
          </section>
        </div>
        <p className="collection-footnote">
          نسخه، latency و نرخ خطای واقعی در دسترس نیستند. گزارش درخواست‌ها و
          تحلیل مصرف فقط دادهٔ نمونهٔ مستقل از این اتصال را نمایش می‌دهند.
        </p>
      </div>
    </div>
  );
}
