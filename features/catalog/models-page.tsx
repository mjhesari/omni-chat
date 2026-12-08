"use client";
import { useI18n } from "@/lib/i18n";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Columns3,
  Cpu,
  Eye,
  MessageSquare,
  Search,
  Star,
  X,
} from "lucide-react";
import { useChat } from "@/features/chat/chat-provider";
import { usePreferences } from "@/features/settings/preferences-provider";
import { normalizeSearch } from "@/lib/workspace-utils";
import type { CatalogModel, CatalogScenario } from "@/lib/types/catalog";
import { useCatalog } from "./use-catalog";
import { CatalogControls, CatalogState, CatalogStatus } from "./catalog-common";
import { ModelDetail } from "./model-detail";
import { ModelComparison } from "./model-comparison";

function ModelsCatalog({ initialProvider }: { initialProvider: string }) {
  const { locale, t } = useI18n();

  const { preferences } = usePreferences();
  const catalog = useCatalog();
  const {
    favoriteIds,
    favoritesReady,
    favoritesError,
    favoritesBlocked,
    retryFavorites,
    toggleFavorite,
    streaming,
    catalogStatus,
    startWithTarget,
    mode,
  } = useChat();
  const [query, setQuery] = useState("");
  const [providerFilter, setProviderFilter] = useState(initialProvider);
  const [capability, setCapability] = useState("all");
  const [status, setStatus] = useState("all");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [detail, setDetail] = useState<CatalogModel | null>(null);
  const [comparing, setComparing] = useState(false);
  const router = useRouter();
  const models = catalog.data?.models ?? [];
  const providers = catalog.data?.providers ?? [];
  const capabilities = [
    ...new Set(models.flatMap((model) => model.capabilities ?? [])),
  ];
  const selectedModels = models.filter((model) =>
    selectedIds.includes(model.id),
  );
  const filtered = models.filter((model) => {
    const provider = providers.find((item) => item.id === model.providerId);
    return (
      (providerFilter === "all" || model.providerId === providerFilter) &&
      (status === "all" || model.status === status) &&
      (!favoritesOnly || favoriteIds.includes(model.id)) &&
      (capability === "all" ||
        (capability === "unknown"
          ? model.capabilities === undefined
          : model.capabilities?.includes(capability))) &&
      normalizeSearch(
        `${model.id} ${model.displayName ?? ""} ${provider?.name ?? model.providerId}`,
      ).includes(normalizeSearch(query))
    );
  });
  function resetFilters() {
    setQuery("");
    setProviderFilter("all");
    setCapability("all");
    setStatus("all");
    setFavoritesOnly(false);
  }
  function reload(scenario: CatalogScenario = "normal") {
    setSelectedIds([]);
    setDetail(null);
    setComparing(false);
    catalog.reload(scenario);
  }
  function toggleSelected(id: string) {
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : current.length < 4
          ? [...current, id]
          : current,
    );
  }

  return (
    <div className="collection-page catalog-page">
      <div className="collection-inner">
        <div className="collection-heading">
          <div>
            <p className="eyebrow" dir="ltr">
              GATEWAY / MODELS
            </p>
            <h1>{t("مدل مناسب کار شما")}</h1>
            <p>{t("قابلیت‌ها را ببینید، مقایسه کنید و یک گفتگو شروع کنید.")}</p>
          </div>
          <CatalogControls
            scenario={catalog.scenario}
            loading={catalog.status === "loading"}
            onReload={reload}
          />
        </div>
        <div className="catalog-notice">
          <Cpu size={18} aria-hidden="true" />
          <p>
            <strong>{t("فهرست مدل‌های مستقل · Mock")}</strong>
            {" "}{t(
              "اطلاعات این صفحه نمونه است؛ پنجرهٔ زمینه یا قابلیت ناموجود حدس زده نمی‌شود. کامبوها در این فهرست قرار ندارند.",
            )}
          </p>
        </div>
        {favoritesError && (
          <div className="catalog-favorites-error" role="alert">
            <p>{favoritesError}</p>
            {!favoritesBlocked && (
              <button
                type="button"
                className="secondary-button"
                onClick={retryFavorites}
              >
                {t("تلاش دوباره برای ذخیرهٔ علاقه‌مندی‌ها")}
              </button>
            )}
          </div>
        )}
        <div className="catalog-filter-bar model-filter-bar">
          <label className="collection-search">
            <Search size={17} aria-hidden="true" />
            <input
              type="search"
              aria-label={t("جستجوی مدل‌ها")}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("نام، شناسه یا ارائه‌دهنده…")}
            />
          </label>
          <label className="catalog-select-label">
            {t("ارائه‌دهنده")}
            <select
              aria-label={t("فیلتر ارائه‌دهندهٔ مدل")}
              value={providerFilter}
              onChange={(event) => setProviderFilter(event.target.value)}
            >
              <option value="all">{t("همهٔ ارائه‌دهندگان")}</option>
              {providerFilter !== "all" &&
                !providers.some(
                  (provider) => provider.id === providerFilter,
                ) && (
                  <option value={providerFilter}>
                    {t("ارائه‌دهندهٔ نامشخص")}
                  </option>
                )}
              {providers.map((provider) => (
                <option key={provider.id} value={provider.id}>
                  {provider.name ?? provider.id}
                </option>
              ))}
            </select>
          </label>
          <label className="catalog-select-label">
            {t("قابلیت")}
            <select
              aria-label={t("فیلتر قابلیت مدل")}
              value={capability}
              onChange={(event) => setCapability(event.target.value)}
            >
              <option value="all">{t("همهٔ قابلیت‌ها")}</option>
              {capabilities.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
              <option value="unknown">{t("نامشخص")}</option>
            </select>
          </label>
          <label className="catalog-select-label">
            {t("وضعیت")}
            <select
              aria-label={t("فیلتر وضعیت مدل")}
              value={status}
              onChange={(event) => setStatus(event.target.value)}
            >
              <option value="all">{t("همهٔ وضعیت‌ها")}</option>
              <option value="available">{t("در دسترس")}</option>
              <option value="unavailable">{t("خارج از دسترس")}</option>
              <option value="unknown">{t("نامشخص")}</option>
            </select>
          </label>
          <button
            type="button"
            className={`secondary-button ${favoritesOnly ? "model-is-favorite" : ""}`}
            aria-pressed={favoritesOnly}
            onClick={() => setFavoritesOnly((current) => !current)}
          >
            <Star size={15} aria-hidden="true" />
            {t("فقط علاقه‌مندی‌ها")}
          </button>
          <button
            type="button"
            className="catalog-link-button"
            onClick={resetFilters}
          >
            {t("پاک کردن فیلترها")}
          </button>
        </div>
        <div className="catalog-model-toolbar">
          <p aria-live="polite">
            {filtered.length.toLocaleString(locale)}
            {" "}{t("مدل مستقل")}
          </p>
          <span>{t("برای مقایسه، ۲ تا ۴ مدل انتخاب کنید.")}</span>
        </div>
        {selectedModels.length > 0 && (
          <div className="model-comparison-bar">
            <span>
              {selectedModels.length.toLocaleString(locale)}
              {" "}{t("مدل برای مقایسه انتخاب شده")}
            </span>
            <div className="comparison-selected-tags">
              {selectedModels.map((model) => (
                <button
                  type="button"
                  key={model.id}
                  aria-label={t("حذف {0} از مقایسه", {
                    "0": model.displayName ?? model.id,
                  })}
                  onClick={() => toggleSelected(model.id)}
                >
                  <span dir="ltr">{model.displayName ?? model.id}</span>
                  <X size={13} aria-hidden="true" />
                </button>
              ))}
            </div>
            <div className="model-comparison-bar-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => setSelectedIds([])}
              >
                {t("پاک کردن انتخاب‌ها")}
              </button>
              <button
                type="button"
                className="primary-button"
                disabled={selectedModels.length < 2}
                onClick={() => setComparing(true)}
              >
                <Columns3 size={16} aria-hidden="true" />
                {t("مقایسهٔ مدل‌ها")}
              </button>
            </div>
          </div>
        )}
        {catalog.status !== "ready" ? (
          <CatalogState
            status={catalog.status}
            error={catalog.error}
            onRetry={() => reload()}
          />
        ) : filtered.length === 0 ? (
          <CatalogState
            status="empty"
            emptyTitle={
              models.length
                ? t("مدلی با این فیلترها پیدا نشد")
                : t("فهرست مدل‌ها خالی است")
            }
            onRetry={() => {
              resetFilters();
              reload();
            }}
          />
        ) : (
          <section
            className="catalog-model-list"
            aria-label={t("فهرست مدل‌های مستقل")}
          >
            {filtered.map((model) => {
              const favorite = favoriteIds.includes(model.id);
              const provider = providers.find(
                (item) => item.id === model.providerId,
              );
              const selected = selectedIds.includes(model.id);
              const canStart =
                model.status === "available" &&
                !streaming &&
                catalogStatus === "ready";
              return (
                <article
                  className={`catalog-model-card ${selected ? "is-compared" : ""}`}
                  key={model.id}
                  aria-label={model.displayName ?? model.id}
                >
                  <div className="model-card-heading">
                    <label className="model-compare-checkbox">
                      <input
                        type="checkbox"
                        aria-label={t("مقایسهٔ {0}", {
                          "0": model.displayName ?? model.id,
                        })}
                        checked={selected}
                        disabled={!selected && selectedIds.length >= 4}
                        onChange={() => toggleSelected(model.id)}
                      />
                    </label>
                    <span className="catalog-model-icon">
                      <Cpu size={20} aria-hidden="true" />
                    </span>
                    <div className="catalog-model-name">
                      <h2 dir="ltr">{model.displayName ?? model.id}</h2>
                      <p dir="ltr">{model.id}</p>
                    </div>
                    <CatalogStatus status={model.status} />
                    <button
                      type="button"
                      className={`icon-button model-favorite-button ${favorite ? "model-is-favorite" : ""}`}
                      aria-label={t("{0} علاقه‌مندی‌ها؛ {1}", {
                        "0": favorite ? t("حذف از") : t("افزودن به"),
                        "1": model.displayName ?? model.id,
                      })}
                      aria-pressed={favorite}
                      disabled={!favoritesReady}
                      title={
                        favorite
                          ? t("حذف از علاقه‌مندی‌ها")
                          : t("افزودن به علاقه‌مندی‌ها")
                      }
                      onClick={() => toggleFavorite(model.id)}
                    >
                      <Star
                        size={18}
                        fill={favorite ? "currentColor" : "none"}
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                  <div className="model-card-main">
                    <dl className="model-card-facts">
                      <div>
                        <dt>{t("ارائه‌دهنده")}</dt>
                        <dd dir="ltr">{provider?.name ?? model.providerId}</dd>
                      </div>
                      <div>
                        <dt>{t("پنجرهٔ زمینه (توکن)")}</dt>
                        <dd>
                          {model.contextWindow?.toLocaleString(locale) ??
                            t("نامشخص")}
                        </dd>
                      </div>
                    </dl>
                    {preferences.showModelCapabilities && (
                      <div
                        className="catalog-capabilities"
                        aria-label={t("قابلیت‌های نمونه")}
                      >
                        {model.capabilities ? (
                          model.capabilities.map((item) => (
                            <span key={item}>{item}</span>
                          ))
                        ) : (
                          <span className="unknown-capability">
                            {t("قابلیت‌ها نامشخص")}
                          </span>
                        )}
                      </div>
                    )}
                    <div className="model-card-actions">
                      <button
                        type="button"
                        className="secondary-button"
                        onClick={() => setDetail(model)}
                      >
                        <Eye size={15} aria-hidden="true" />
                        {t("جزئیات مدل")}
                      </button>
                      <button
                        type="button"
                        className="secondary-button"
                        disabled={mode === "gateway" || !canStart}
                        title={
                          streaming
                            ? t("ابتدا پاسخ جاری را متوقف کنید")
                            : model.status !== "available"
                              ? t("وضعیت مدل برای گفتگو در دسترس نیست")
                              : t("یک گفتگوی تازه؛ پیش‌نویس قبلی حفظ می‌شود")
                        }
                        onClick={() => {
                          if (startWithTarget(model.id)) router.push("/chat");
                        }}
                      >
                        <MessageSquare size={15} aria-hidden="true" />
                        {mode === "gateway"
                          ? t("نمونه؛ چت غیرفعال")
                          : t("استفاده در چت")}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        )}
        <p className="collection-footnote">
          {t(
            "علاقه‌مندی‌ها فقط در همین مرورگر ذخیره می‌شوند. مقایسهٔ نمونه شامل قیمت، سرعت یا رتبه‌بندی مدل‌ها نیست.",
          )}
        </p>
      </div>
      {detail && (
        <ModelDetail
          key={detail.id}
          model={detail}
          provider={providers.find(
            (provider) => provider.id === detail.providerId,
          )}
          onClose={() => setDetail(null)}
        />
      )}
      {comparing && (
        <ModelComparison
          models={selectedModels}
          providers={providers}
          onClose={() => setComparing(false)}
        />
      )}
    </div>
  );
}

export function ModelsPage() {
  const searchParams = useSearchParams();
  const provider = searchParams.get("provider") || "all";
  return <ModelsCatalog key={provider} initialProvider={provider} />;
}
