"use client";
import { useI18n } from "@/lib/i18n";
import { Cpu } from "lucide-react";
import type { CatalogModel, CatalogProvider } from "@/lib/types/catalog";
import type { ComboRecord } from "@/lib/types/combo";
import { CatalogStatus } from "@/features/catalog/catalog-common";

export function ComboMembers({
  combo,
  models,
  providers,
}: {
  combo: ComboRecord;
  models: CatalogModel[];
  providers: CatalogProvider[];
}) {
  const { locale, t } = useI18n();

  if (combo.modelRefs === undefined)
    return (
      <p className="field-hint">
        {t("اعضا نامشخص‌اند؛ مدلی از روی نام یا strategy حدس زده نمی‌شود.")}
      </p>
    );
  if (!combo.modelRefs.length)
    return <p className="field-hint">{t("در این نمونه عضوی ثبت نشده است.")}</p>;
  return (
    <ol
      className="combo-member-list"
      aria-label={t("اعضای کامبو به ترتیب ثبت‌شده")}
    >
      {combo.modelRefs.map((id, index) => {
        const model = models.find((item) => item.id === id);
        const provider = providers.find(
          (item) => item.id === model?.providerId,
        );
        return (
          <li key={id}>
            <span className="combo-order-number">
              {(index + 1).toLocaleString(locale)}
            </span>
            <Cpu size={17} aria-hidden="true" />
            <div>
              <strong dir="ltr">{model?.displayName ?? id}</strong>
              <small dir="ltr">
                {provider?.name ?? provider?.id ?? t("نامشخص")}
              </small>
            </div>
            <CatalogStatus status={model?.status ?? "unknown"} />
          </li>
        );
      })}
    </ol>
  );
}
