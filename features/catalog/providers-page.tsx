"use client";
import { useI18n } from "@/lib/i18n";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, LockKeyhole, Plug, Search } from "lucide-react";
import type { CatalogProvider } from "@/lib/types/catalog";
import { formatActivity, normalizeSearch } from "@/lib/workspace-utils";
import { useCatalog } from "./use-catalog";
import { CatalogControls, CatalogState, CatalogStatus } from "./catalog-common";
import { ProviderDetail } from "./provider-detail";

export function ProvidersPage() {
  const { locale, t } = useI18n();

  const catalog = useCatalog();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [selected, setSelected] = useState<CatalogProvider | null>(null);
  const router = useRouter();
  const providers = catalog.data?.providers ?? [];
  const models = catalog.data?.models ?? [];
  const filtered = providers.filter(
    (provider) =>
      (status === "all" || provider.status === status) &&
      normalizeSearch(
        `${provider.id} ${provider.name ?? ""} ${provider.description ?? ""}`,
      ).includes(normalizeSearch(query)),
  );
  function reset() {
    setQuery("");
    setStatus("all");
    catalog.reload();
  }

  return (
    <div className="collection-page catalog-page">
      <div className="collection-inner">
        <div className="collection-heading">
          <div>
            <p className="eyebrow" dir="ltr">
              GATEWAY / PROVIDERS
            </p>
            <h1>{t("ارائه‌دهندگان، در یک نگاه")}</h1>
            <p>{t("وضعیت و مدل‌های منتسب را بررسی کنید.")}</p>
          </div>
          <CatalogControls
            scenario={catalog.scenario}
            loading={catalog.status === "loading"}
            onReload={(next) => {
              setSelected(null);
              catalog.reload(next);
            }}
          />
        </div>
        <div className="catalog-notice">
          <LockKeyhole size={18} aria-hidden="true" />
          <p>
            <strong>{t("فقط خواندنی · Mock")}</strong>
            {" "}{t(
              "فهرست نمونه است. افزودن، ویرایش یا حذف Provider تا تأیید API مدیریتی در دسترس نیست.",
            )}
          </p>
        </div>
        <div className="catalog-filter-bar">
          <label className="collection-search">
            <Search size={17} aria-hidden="true" />
            <input
              type="search"
              aria-label={t("جستجوی ارائه‌دهندگان")}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("نام یا شناسهٔ ارائه‌دهنده…")}
            />
          </label>
          <label className="catalog-select-label">
            {t("وضعیت")}
            <select
              aria-label={t("فیلتر وضعیت ارائه‌دهنده")}
              value={status}
              onChange={(event) => setStatus(event.target.value)}
            >
              <option value="all">{t("همهٔ وضعیت‌ها")}</option>
              <option value="ready">{t("آماده")}</option>
              <option value="degraded">{t("افت عملکرد")}</option>
              <option value="unavailable">{t("خارج از دسترس")}</option>
              <option value="unknown">{t("نامشخص")}</option>
            </select>
          </label>
          <span className="catalog-result-count" aria-live="polite">
            {filtered.length.toLocaleString(locale)}
            {" "}{t("ارائه‌دهنده")}
          </span>
        </div>
        {catalog.status !== "ready" ? (
          <CatalogState
            status={catalog.status}
            error={catalog.error}
            onRetry={reset}
          />
        ) : filtered.length === 0 ? (
          <CatalogState
            status="empty"
            emptyTitle={
              providers.length
                ? t("ارائه‌دهنده‌ای با این فیلتر پیدا نشد")
                : t("فهرست ارائه‌دهندگان خالی است")
            }
            onRetry={reset}
          />
        ) : (
          <section
            className="provider-grid"
            aria-label={t("فهرست ارائه‌دهندگان")}
          >
            {filtered.map((provider) => {
              const related = models.filter(
                (model) => model.providerId === provider.id,
              );
              return (
                <article
                  className="provider-card"
                  key={provider.id}
                  aria-label={provider.name ?? provider.id}
                >
                  <div className="provider-card-header">
                    <span className="catalog-provider-mark" aria-hidden="true">
                      {provider.name ? provider.name[0] : <Plug size={22} />}
                    </span>
                    <div>
                      <h2 dir="auto">{provider.name ?? provider.id}</h2>
                      <p dir="ltr">{provider.id}</p>
                    </div>
                    <CatalogStatus status={provider.status} />
                  </div>
                  <p className="provider-card-description">
                    {provider.description ??
                      t(
                        "اطلاعات این ارائه‌دهنده نامشخص است؛ نمایش عمومی بر اساس شناسه.",
                      )}
                  </p>
                  <dl className="provider-card-facts">
                    <div>
                      <dt>{t("مدل‌های منتسب")}</dt>
                      <dd>{related.length.toLocaleString(locale)}</dd>
                    </div>
                    <div>
                      <dt>{t("آخرین بررسی نمونه")}</dt>
                      <dd>
                        {provider.lastCheckedAt
                          ? formatActivity(provider.lastCheckedAt, locale)
                          : t("نامشخص")}
                      </dd>
                    </div>
                  </dl>
                  <div className="provider-card-footer">
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => setSelected(provider)}
                    >
                      <Eye size={15} aria-hidden="true" />
                      {t("جزئیات ارائه‌دهنده")}
                    </button>
                    <button
                      type="button"
                      className="catalog-link-button"
                      onClick={() =>
                        router.push(
                          `/gateway/models?provider=${encodeURIComponent(provider.id)}`,
                        )
                      }
                    >
                      {t("مدل‌های منتسب")}
                    </button>
                  </div>
                </article>
              );
            })}
          </section>
        )}
        <p className="collection-footnote">
          {t(
            "وضعیت‌ها و تاریخ‌ها نمونه‌اند و سلامت واقعی سرویس‌ها یا اتصال حساب‌ها را تأیید نمی‌کنند.",
          )}
        </p>
      </div>
      {selected && (
        <ProviderDetail
          key={selected.id}
          provider={selected}
          models={models}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
}
