"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Cpu, MessageSquare, Star, X } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { CopyButton } from "@/components/ui/copy-button";
import { useChat } from "@/features/chat/chat-provider";
import type { CatalogModel, CatalogProvider } from "@/lib/types/catalog";
import { CatalogStatus } from "./catalog-common";

export function ModelDetail({
  model,
  provider,
  onClose,
}: {
  model: CatalogModel;
  provider?: CatalogProvider;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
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
  const router = useRouter();
  const favorite = favoriteIds.includes(model.id);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <Modal
      dialogRef={dialog}
      labelledBy="model-detail-title"
      className="catalog-detail-drawer"
      onClose={onClose}
    >
      <div className="catalog-drawer-heading">
        <span className="catalog-detail-icon">
          <Cpu size={23} aria-hidden="true" />
        </span>
        <button
          type="button"
          className="icon-button"
          aria-label="بستن جزئیات مدل"
          onClick={() => dialog.current?.close()}
        >
          <X size={19} aria-hidden="true" />
        </button>
      </div>
      <div className="catalog-drawer-body">
        <p className="eyebrow">مدل مستقل · Mock</p>
        <h2 id="model-detail-title" dir="ltr">
          {model.displayName ?? model.id}
        </h2>
        <CatalogStatus status={model.status} />
        <p className="catalog-detail-description">
          {model.description ??
            "توضیحات مدل نامشخص است؛ شناسهٔ اصلی بدون تغییر نمایش داده می‌شود."}
        </p>
        <dl className="catalog-facts">
          <div>
            <dt>شناسهٔ دقیق</dt>
            <dd dir="ltr">{model.id}</dd>
          </div>
          <div>
            <dt>نام نمایشی</dt>
            <dd dir={model.displayName ? "ltr" : undefined}>
              {model.displayName ?? "نامشخص"}
            </dd>
          </div>
          <div>
            <dt>ارائه‌دهنده</dt>
            <dd dir="ltr">
              {provider?.name ?? provider?.id ?? model.providerId}
            </dd>
          </div>
          <div>
            <dt>پنجرهٔ زمینه</dt>
            <dd>
              {model.contextWindow === undefined
                ? "نامشخص"
                : `${model.contextWindow.toLocaleString("fa-IR")} توکن · نمونه`}
            </dd>
          </div>
        </dl>
        <CopyButton text={model.id} label="کپی شناسهٔ مدل" />
        <section className="catalog-detail-section">
          <h3>قابلیت‌های نمونه</h3>
          <div className="catalog-capabilities">
            {model.capabilities ? (
              model.capabilities.map((capability) => (
                <span key={capability}>{capability}</span>
              ))
            ) : (
              <span className="unknown-capability">نامشخص</span>
            )}
          </div>
        </section>
        <section className="catalog-detail-section">
          <h3>Metadata</h3>
          {model.metadata ? (
            <dl className="catalog-facts">
              {Object.entries(model.metadata).map(([key, value]) => (
                <div key={key}>
                  <dt>{key}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="field-hint">نامشخص</p>
          )}
        </section>
        <p className="catalog-readonly-note">
          این metadata فقط نمونه است؛ پنجرهٔ زمینه و قابلیت‌های واقعی باید از
          درگاه تأیید شوند.
        </p>
        <div className="model-detail-actions">
          <button
            type="button"
            className={`secondary-button ${favorite ? "model-is-favorite" : ""}`}
            aria-pressed={favorite}
            disabled={!favoritesReady}
            onClick={() => toggleFavorite(model.id)}
          >
            <Star
              size={16}
              fill={favorite ? "currentColor" : "none"}
              aria-hidden="true"
            />
            {favorite ? "حذف از علاقه‌مندی‌ها" : "افزودن به علاقه‌مندی‌ها"}
          </button>
          <button
            type="button"
            className="primary-button"
            disabled={
              mode === "gateway" ||
              model.status !== "available" ||
              streaming ||
              catalogStatus !== "ready"
            }
            onClick={() => {
              if (startWithTarget(model.id)) {
                dialog.current?.close();
                router.push("/chat");
              }
            }}
          >
            <MessageSquare size={16} aria-hidden="true" />
            {mode === "gateway"
              ? "نمونه؛ از انتخاب‌گر چت استفاده کنید"
              : "گفتگوی جدید با این مدل"}
          </button>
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
                تلاش دوباره برای ذخیرهٔ علاقه‌مندی‌ها
              </button>
            )}
          </div>
        )}
        {streaming && (
          <p className="field-hint">ابتدا پاسخ در حال تولید را متوقف کنید.</p>
        )}
      </div>
    </Modal>
  );
}
