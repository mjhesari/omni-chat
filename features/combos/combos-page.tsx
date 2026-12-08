"use client";
import { useI18n } from "@/lib/i18n";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Blocks, Eye, MessageSquare, Pencil, Plus, Search } from "lucide-react";
import { useChat } from "@/features/chat/chat-provider";
import { useCatalog } from "@/features/catalog/use-catalog";
import {
  CatalogControls,
  CatalogState,
  CatalogStatus,
} from "@/features/catalog/catalog-common";
import { comboStrategyLabel } from "@/lib/combo-utils";
import { normalizeSearch } from "@/lib/workspace-utils";
import { ComboMembers } from "./combo-members";
import { ComboDetail } from "./combo-detail";
import { ComboEditor } from "./combo-editor";

export function CombosPage() {
  const { locale, t } = useI18n();

  const {
    combos,
    combosReady,
    combosStorageError,
    combosStorageBlocked,
    retryCombosStorage,
    streaming,
    catalogStatus,
    startWithTarget,
    mode,
  } = useChat();
  const catalog = useCatalog();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [strategy, setStrategy] = useState("all");
  const [detailId, setDetailId] = useState<string | null>(null);
  const [editor, setEditor] = useState<{ id?: string } | null>(null);
  const [feedback, setFeedback] = useState("");
  const models = catalog.data?.models ?? [];
  const providers = catalog.data?.providers ?? [];
  const records =
    catalog.scenario === "empty" || !catalog.data
      ? []
      : [...combos].sort(
          (a, b) =>
            Number(b.status === "available") -
              Number(a.status === "available") ||
            Number(Boolean(b.local)) - Number(Boolean(a.local)),
        );
  const filtered = records.filter(
    (combo) =>
      (status === "all" || combo.status === status) &&
      (strategy === "all" ||
        (strategy === "unknown"
          ? !combo.strategy
          : combo.strategy === strategy)) &&
      normalizeSearch(
        `${combo.name} ${combo.id} ${combo.description ?? ""} ${
          combo.modelRefs
            ?.map((id) => {
              const model = models.find((item) => item.id === id);
              return `${id} ${model?.displayName ?? ""} ${providers.find((provider) => provider.id === model?.providerId)?.name ?? ""}`;
            })
            .join(" ") ?? ""
        }`,
      ).includes(normalizeSearch(query)),
  );
  const strategies = [
    ...new Set(
      records.flatMap((combo) => (combo.strategy ? [combo.strategy] : [])),
    ),
  ];
  const selected = combos.find((combo) => combo.id === detailId);
  const editing = combos.find((combo) => combo.id === editor?.id);
  const loading = catalog.status === "loading" || !combosReady;
  function resetFilters() {
    setQuery("");
    setStatus("all");
    setStrategy("all");
  }
  function reset() {
    resetFilters();
    catalog.reload();
  }

  return (
    <div className="collection-page catalog-page combos-page">
      <div className="collection-inner">
        <div className="collection-heading">
          <div>
            <p className="eyebrow" dir="ltr">
              GATEWAY / COMBOS
            </p>
            <h1>{t("چند مدل، یک انتخاب")}</h1>
            <p>
              {t(
                "اعضا و استراتژی کامبوها را ببینید و طرح‌های محلی را امتحان کنید.",
              )}
            </p>
          </div>
          <button
            type="button"
            className="primary-button"
            disabled={loading || !models.length || streaming}
            onClick={() => {
              setFeedback("");
              setEditor({});
            }}
          >
            <Plus size={17} aria-hidden="true" />
            {t("کامبوی جدید · Mock")}
          </button>
        </div>
        <div className="catalog-notice">
          <Blocks size={19} aria-hidden="true" />
          <p>
            <strong>{t("کامبو با مدل مستقل فرق دارد · Mock")}</strong>
            {" "}{t(
              "داده‌ها و مسیرها نمونه‌اند. ساخت/ویرایش فقط Prototype محلی است و هیچ endpoint مدیریتی یا مسیر واقعی تأیید نشده است.",
            )}
          </p>
        </div>
        {combosStorageError && (
          <div className="catalog-favorites-error" role="alert">
            <p>{combosStorageError}</p>
            {!combosStorageBlocked && (
              <button
                type="button"
                className="secondary-button"
                onClick={retryCombosStorage}
              >
                {t("تلاش دوباره برای ذخیرهٔ طرح‌ها")}
              </button>
            )}
          </div>
        )}
        {feedback && (
          <p className="combo-save-feedback" role="status">
            {t(feedback)}
          </p>
        )}
        <div className="combo-page-controls">
          <CatalogControls
            scenario={catalog.scenario}
            loading={loading}
            onReload={(next) => {
              setDetailId(null);
              setEditor(null);
              setFeedback("");
              catalog.reload(next);
            }}
          />
          <p className="field-hint">
            {t(
              "حالت فهرست فقط برای آزمون رابط است؛ طرح‌های ذخیره‌شده را حذف نمی‌کند.",
            )}
          </p>
        </div>
        <div className="catalog-filter-bar combo-filter-bar">
          <label className="collection-search">
            <Search size={17} aria-hidden="true" />
            <input
              type="search"
              aria-label={t("جستجوی کامبوها")}
              placeholder={t("نام، شناسه، مدل یا ارائه‌دهندهٔ عضو…")}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <label className="catalog-select-label">
            {t("وضعیت")}
            <select
              aria-label={t("فیلتر وضعیت کامبو")}
              value={status}
              onChange={(event) => setStatus(event.target.value)}
            >
              <option value="all">{t("همهٔ وضعیت‌ها")}</option>
              <option value="available">{t("در دسترس")}</option>
              <option value="unavailable">{t("خارج از دسترس")}</option>
              <option value="unknown">{t("نامشخص")}</option>
            </select>
          </label>
          <label className="catalog-select-label">
            {t("استراتژی")}
            <select
              aria-label={t("فیلتر استراتژی کامبو")}
              value={strategy}
              onChange={(event) => setStrategy(event.target.value)}
            >
              <option value="all">{t("همهٔ استراتژی‌ها")}</option>
              {strategies.map((value) => (
                <option value={value} key={value}>
                  {t(comboStrategyLabel(value))}
                </option>
              ))}
              <option value="unknown">{t("نامشخص")}</option>
            </select>
          </label>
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
            {" "}{t("کامبو")}
          </p>
          <span>
            {combos
              .filter((combo) => combo.local)
              .length.toLocaleString(locale)}{" "}
            {t("طرح محلی · ثبت‌نشده روی Gateway")}
          </span>
        </div>
        {loading ? (
          <CatalogState status="loading" />
        ) : catalog.status === "error" ? (
          <CatalogState status="error" error={catalog.error} onRetry={reset} />
        ) : filtered.length === 0 ? (
          <CatalogState
            status="empty"
            emptyTitle={
              records.length
                ? t("کامبویی با این فیلتر پیدا نشد")
                : t("فهرست کامبوها در این سناریو خالی است")
            }
            onRetry={reset}
          />
        ) : (
          <section className="combo-grid" aria-label={t("فهرست کامبوها")}>
            {filtered.map((combo) => (
              <article
                className="combo-card"
                key={combo.id}
                aria-label={combo.name}
              >
                <div className="combo-card-heading">
                  <span className="catalog-detail-icon">
                    <Blocks size={23} aria-hidden="true" />
                  </span>
                  <div>
                    <h2 dir="auto">{combo.name}</h2>
                    <p dir="ltr">{combo.id}</p>
                  </div>
                  <CatalogStatus status={combo.status} />
                </div>
                <div className="combo-kind-tags">
                  <span>{t("کامبو")}</span>
                  <span>
                    {combo.local
                      ? t("Prototype محلی · Mock")
                      : t("نمونهٔ پایه · Mock")}
                  </span>
                </div>
                <p className="combo-card-description">
                  {combo.description ?? t("توضیح این کامبو نامشخص است.")}
                </p>
                <dl className="combo-card-facts">
                  <div>
                    <dt>{t("استراتژی نمونه")}</dt>
                    <dd>{t(comboStrategyLabel(combo.strategy))}</dd>
                  </div>
                  <div>
                    <dt>{t("تعداد اعضا")}</dt>
                    <dd>
                      {combo.modelRefs?.length.toLocaleString(locale) ??
                        t("نامشخص")}
                    </dd>
                  </div>
                </dl>
                <ComboMembers
                  combo={combo}
                  models={models}
                  providers={providers}
                />
                <div className="combo-card-actions">
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => setDetailId(combo.id)}
                  >
                    <Eye size={15} aria-hidden="true" />
                    {t("جزئیات و مسیر نمونه")}
                  </button>
                  <button
                    type="button"
                    className="secondary-button"
                    disabled={streaming || !combosReady}
                    onClick={() => {
                      setFeedback("");
                      setEditor({ id: combo.id });
                    }}
                  >
                    <Pencil size={15} aria-hidden="true" />
                    {t("ویرایش Mock")}
                  </button>
                  <button
                    type="button"
                    className="primary-button"
                    disabled={
                      mode === "gateway" ||
                      combo.status !== "available" ||
                      streaming ||
                      catalogStatus !== "ready" ||
                      !combosReady
                    }
                    onClick={() => {
                      if (startWithTarget(combo.id)) router.push("/chat");
                    }}
                  >
                    <MessageSquare size={15} aria-hidden="true" />
                    {mode === "gateway"
                      ? t("نمونه؛ چت غیرفعال")
                      : t("استفاده در چت")}
                  </button>
                </div>
              </article>
            ))}
          </section>
        )}
        <p className="collection-footnote">
          {t(
            "مسیر واقعی درخواست، latency، مصرف و نتیجهٔ fallback در این مرحله دریافت یا حدس زده نمی‌شوند.",
          )}
        </p>
      </div>
      {selected && (
        <ComboDetail
          key={`${selected.id}-${selected.updatedAt ?? "sample"}`}
          combo={selected}
          models={models}
          providers={providers}
          onClose={() => setDetailId(null)}
          onEdit={() => {
            setDetailId(null);
            setEditor({ id: selected.id });
          }}
        />
      )}
      {editor && (
        <ComboEditor
          key={editor.id ?? "create"}
          combo={editing}
          models={models}
          providers={providers}
          onClose={() => setEditor(null)}
          onSaved={(message) => {
            resetFilters();
            setFeedback(message);
          }}
        />
      )}
    </div>
  );
}
