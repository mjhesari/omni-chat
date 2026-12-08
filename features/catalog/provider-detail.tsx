"use client";
import { useI18n } from "@/lib/i18n";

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
  const { locale, t } = useI18n();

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
          aria-label={t("بستن جزئیات ارائه‌دهنده")}
          onClick={() => dialog.current?.close()}
        >
          <X size={19} aria-hidden="true" />
        </button>
      </div>
      <div className="catalog-drawer-body">
        <p className="eyebrow">{t("ارائه‌دهندهٔ نمونه · Mock")}</p>
        <h2 id="provider-detail-title" dir="auto">
          {provider.name ?? provider.id}
        </h2>
        <CatalogStatus status={provider.status} />
        <p className="catalog-detail-description">
          {provider.description ?? t("توضیحات این ارائه‌دهنده نامشخص است.")}
        </p>
        <dl className="catalog-facts">
          <div>
            <dt>{t("شناسه")}</dt>
            <dd dir="ltr">{provider.id}</dd>
          </div>
          <div>
            <dt>{t("آخرین بررسی نمونه")}</dt>
            <dd>
              {provider.lastCheckedAt
                ? formatActivity(provider.lastCheckedAt, locale)
                : t("نامشخص")}
            </dd>
          </div>
          <div>
            <dt>{t("مدل‌های منتسب")}</dt>
            <dd>{related.length.toLocaleString(locale)}</dd>
          </div>
        </dl>
        <CopyButton text={provider.id} label={t("کپی شناسهٔ ارائه‌دهنده")} />
        <section className="catalog-detail-section">
          <h3>{t("مدل‌های این ارائه‌دهنده")}</h3>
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
            <p className="field-hint">
              {t("مدلی در این نمونه منتسب نشده است.")}
            </p>
          )}
          <Link
            href={`/gateway/models?provider=${encodeURIComponent(provider.id)}`}
            className="secondary-button"
            onClick={() => dialog.current?.close()}
          >
            {t("نمایش مدل‌های این ارائه‌دهنده")}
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
            <p className="field-hint">{t("نامشخص")}</p>
          )}
        </section>
        <section className="catalog-detail-section">
          <h3>{t("خطاهای اخیر")}</h3>
          {provider.recentErrors ? (
            <ul className="catalog-error-list">
              {provider.recentErrors.map((error) => (
                <li key={t(error)}>{t(error)}</li>
              ))}
            </ul>
          ) : (
            <p className="field-hint">
              {t("در دسترس نیست؛ لاگ واقعی دریافت نشده است.")}
            </p>
          )}
        </section>
        <p className="catalog-readonly-note">
          {t(
            "این نما فقط خواندنی است. کلید و اطلاعات ورود واقعی در این نمونه وجود ندارند؛ قابلیت مدیریت Provider تأیید نشده است.",
          )}
        </p>
      </div>
    </Modal>
  );
}
