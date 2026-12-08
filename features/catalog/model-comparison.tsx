"use client";
import { useI18n } from "@/lib/i18n";

import { useEffect, useRef } from "react";
import { Columns3, X } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import type { CatalogModel, CatalogProvider } from "@/lib/types/catalog";
import { CatalogStatus } from "./catalog-common";

export function ModelComparison({
  models,
  providers,
  onClose,
}: {
  models: CatalogModel[];
  providers: CatalogProvider[];
  onClose: () => void;
}) {
  const { locale, t } = useI18n();

  const dialog = useRef<HTMLDialogElement>(null);
  const capabilities = [
    ...new Set(models.flatMap((model) => model.capabilities ?? [])),
  ];
  const metadataKeys = [
    ...new Set(models.flatMap((model) => Object.keys(model.metadata ?? {}))),
  ];
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <Modal
      dialogRef={dialog}
      labelledBy="model-comparison-title"
      className="catalog-comparison-dialog"
      onClose={onClose}
    >
      <div className="catalog-comparison-heading">
        <Columns3 size={23} aria-hidden="true" />
        <div>
          <h2 id="model-comparison-title">{t("مقایسهٔ مدل‌ها")}</h2>
          <p>{t("فقط قابلیت‌ها و metadata نمونه · بدون benchmark")}</p>
        </div>
        <button
          type="button"
          className="icon-button"
          aria-label={t("بستن مقایسه")}
          onClick={() => dialog.current?.close()}
        >
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      <div
        className="comparison-table-scroll"
        role="region"
        aria-label={t("جدول مقایسهٔ مدل‌ها؛ در موبایل به صورت افقی پیمایش کنید")}
        tabIndex={0}
      >
        <table className="comparison-table">
          <caption className="sr-only">
            {t("اطلاعات نمونهٔ مدل‌های انتخاب‌شده")}
          </caption>
          <thead>
            <tr>
              <th scope="col">{t("مشخصه")}</th>
              {models.map((model) => (
                <th scope="col" key={model.id} dir="ltr">
                  {model.displayName ?? model.id}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">{t("شناسه")}</th>
              {models.map((model) => (
                <td key={model.id} dir="ltr">
                  {model.id}
                </td>
              ))}
            </tr>
            <tr>
              <th scope="row">{t("ارائه‌دهنده")}</th>
              {models.map((model) => (
                <td key={model.id} dir="ltr">
                  {providers.find(
                    (provider) => provider.id === model.providerId,
                  )?.name ?? model.providerId}
                </td>
              ))}
            </tr>
            <tr>
              <th scope="row">{t("وضعیت نمونه")}</th>
              {models.map((model) => (
                <td key={model.id}>
                  <CatalogStatus status={model.status} />
                </td>
              ))}
            </tr>
            <tr>
              <th scope="row">{t("پنجرهٔ زمینه (توکن)")}</th>
              {models.map((model) => (
                <td key={model.id}>
                  {model.contextWindow?.toLocaleString(locale) ?? t("نامشخص")}
                </td>
              ))}
            </tr>
            <tr>
              <th scope="row">{t("قابلیت‌های نمونه")}</th>
              {models.map((model) => (
                <td key={model.id}>
                  {model.capabilities?.join("، ") || t("نامشخص")}
                </td>
              ))}
            </tr>
            {capabilities.map((capability) => (
              <tr key={capability}>
                <th scope="row">{capability}</th>
                {models.map((model) => (
                  <td key={model.id}>
                    {model.capabilities === undefined
                      ? t("نامشخص")
                      : model.capabilities.includes(capability)
                        ? t("ذکر شده در نمونه")
                        : t("ذکر نشده در نمونه")}
                  </td>
                ))}
              </tr>
            ))}
            {metadataKeys.length === 0 && (
              <tr>
                <th scope="row">Metadata</th>
                {models.map((model) => (
                  <td key={model.id}>{t("نامشخص")}</td>
                ))}
              </tr>
            )}
            {metadataKeys.map((key) => (
              <tr key={key}>
                <th scope="row">{key}</th>
                {models.map((model) => (
                  <td key={model.id}>{model.metadata?.[key] ?? t("نامشخص")}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="catalog-comparison-note">
        {t(
          "نبود اطلاعات به معنی پشتیبانی‌نکردن نیست. این مقایسه دربارهٔ کیفیت، قیمت یا سرعت مدل‌ها ادعایی ندارد.",
        )}
      </p>
    </Modal>
  );
}
