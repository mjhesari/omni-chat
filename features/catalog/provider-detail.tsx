"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { Cpu, Plug, X } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { CopyButton } from "@/components/ui/copy-button";
import { formatActivity } from "@/lib/workspace-utils";
import type { CatalogModel, CatalogProvider } from "@/lib/types/catalog";
import { CatalogStatus } from "./catalog-common";

export function ProviderDetail({
  provider,
  models,
  onClose,
}: {
  provider: CatalogProvider;
  models: CatalogModel[];
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const related = models.filter((model) => model.providerId === provider.id);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <Modal
      dialogRef={dialog}
      labelledBy="provider-detail-title"
      className="catalog-detail-drawer"
      onClose={onClose}
    >
      <div className="catalog-drawer-heading">
        <span className="catalog-detail-icon">
          <Plug size={23} aria-hidden="true" />
        </span>
        <button
          type="button"
          className="icon-button"
          aria-label="بستن جزئیات ارائه‌دهنده"
          onClick={() => dialog.current?.close()}
        >
          <X size={19} aria-hidden="true" />
        </button>
      </div>
      <div className="catalog-drawer-body">
        <p className="eyebrow">ارائه‌دهندهٔ نمونه · Mock</p>
        <h2 id="provider-detail-title" dir="auto">
          {provider.name ?? provider.id}
        </h2>
        <CatalogStatus status={provider.status} />
        <p className="catalog-detail-description">
          {provider.description ?? "توضیحات این ارائه‌دهنده نامشخص است."}
        </p>
        <dl className="catalog-facts">
          <div>
            <dt>شناسه</dt>
            <dd dir="ltr">{provider.id}</dd>
          </div>
          <div>
            <dt>آخرین بررسی نمونه</dt>
            <dd>
              {provider.lastCheckedAt
                ? formatActivity(provider.lastCheckedAt)
                : "نامشخص"}
            </dd>
          </div>
          <div>
            <dt>مدل‌های منتسب</dt>
            <dd>{related.length.toLocaleString("fa-IR")}</dd>
          </div>
        </dl>
        <CopyButton text={provider.id} label="کپی شناسهٔ ارائه‌دهنده" />
        <section className="catalog-detail-section">
          <h3>مدل‌های این ارائه‌دهنده</h3>
          {related.length ? (
            <ul className="provider-related-models">
              {related.map((model) => (
                <li key={model.id}>
                  <Cpu size={15} aria-hidden="true" />
                  <span dir="ltr">{model.displayName ?? model.id}</span>
                  <CatalogStatus status={model.status} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="field-hint">مدلی در این نمونه منتسب نشده است.</p>
          )}
          <Link
            href={`/gateway/models?provider=${encodeURIComponent(provider.id)}`}
            className="secondary-button"
            onClick={() => dialog.current?.close()}
          >
            نمایش مدل‌های این ارائه‌دهنده
          </Link>
        </section>
        <section className="catalog-detail-section">
          <h3>Metadata</h3>
          {provider.metadata ? (
            <dl className="catalog-facts">
              {Object.entries(provider.metadata).map(([key, value]) => (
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
        <section className="catalog-detail-section">
          <h3>خطاهای اخیر</h3>
          {provider.recentErrors ? (
            <ul className="catalog-error-list">
              {provider.recentErrors.map((error) => (
                <li key={error}>{error}</li>
              ))}
            </ul>
          ) : (
            <p className="field-hint">
              در دسترس نیست؛ لاگ واقعی دریافت نشده است.
            </p>
          )}
        </section>
        <p className="catalog-readonly-note">
          این نما فقط خواندنی است. کلید و اطلاعات ورود واقعی در این نمونه وجود
          ندارند؛ قابلیت مدیریت Provider تأیید نشده است.
        </p>
      </div>
    </Modal>
  );
}
