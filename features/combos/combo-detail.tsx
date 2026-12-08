"use client";
import { useI18n } from "@/lib/i18n";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Blocks, MessageSquare, Pencil, X } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { CopyButton } from "@/components/ui/copy-button";
import { CatalogStatus } from "@/features/catalog/catalog-common";
import { useChat } from "@/features/chat/chat-provider";
import { comboStrategyLabel } from "@/lib/combo-utils";
import { formatActivity } from "@/lib/workspace-utils";
import type { CatalogModel, CatalogProvider } from "@/lib/types/catalog";
import type { ComboRecord } from "@/lib/types/combo";
import { ComboMembers } from "./combo-members";
import { RoutePreview } from "./route-preview";

export function ComboDetail({
  combo,
  models,
  providers,
  onClose,
  onEdit,
}: {
  combo: ComboRecord;
  models: CatalogModel[];
  providers: CatalogProvider[];
  onClose: () => void;
  onEdit: () => void;
}) {
  const { locale, t } = useI18n();

  const dialog = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const { streaming, catalogStatus, combosReady, startWithTarget, mode } =
    useChat();
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const canStart =
    mode === "mock" &&
    combo.status === "available" &&
    !streaming &&
    catalogStatus === "ready" &&
    combosReady;
  return (
    <Modal
      dialogRef={dialog}
      labelledBy="combo-detail-title"
      className="catalog-detail-drawer combo-detail-drawer"
      onClose={onClose}
    >
      <div className="catalog-drawer-heading">
        <span className="catalog-detail-icon">
          <Blocks size={24} aria-hidden="true" />
        </span>
        <button
          type="button"
          className="icon-button"
          aria-label={t("بستن جزئیات کامبو")}
          onClick={() => dialog.current?.close()}
        >
          <X size={19} aria-hidden="true" />
        </button>
      </div>
      <div className="catalog-drawer-body">
        <p className="eyebrow">
          {t("کامبو ·")}
          {combo.local ? t("Prototype محلی") : t("نمونهٔ پایه")} · Mock
        </p>
        <h2 id="combo-detail-title" dir="auto">
          {combo.name}
        </h2>
        <CatalogStatus status={combo.status} />
        <p className="catalog-detail-description">
          {combo.description ?? t("توضیح این کامبو نامشخص است.")}
        </p>
        <dl className="catalog-facts">
          <div>
            <dt>{t("شناسهٔ دقیق")}</dt>
            <dd dir="ltr">{combo.id}</dd>
          </div>
          <div>
            <dt>{t("استراتژی ثبت‌شده در نمونه")}</dt>
            <dd>{t(comboStrategyLabel(combo.strategy))}</dd>
          </div>
          <div>
            <dt>{t("تعداد اعضا")}</dt>
            <dd>
              {combo.modelRefs?.length.toLocaleString(locale) ?? t("نامشخص")}
            </dd>
          </div>
          <div>
            <dt>{t("آخرین ویرایش محلی")}</dt>
            <dd>
              {combo.updatedAt
                ? formatActivity(combo.updatedAt, locale)
                : t("در دسترس نیست")}
            </dd>
          </div>
        </dl>
        <CopyButton text={combo.id} label={t("کپی شناسهٔ کامبو")} />
        <section className="catalog-detail-section">
          <h3>{t("مدل‌ها و ارائه‌دهندگان عضو")}</h3>
          <ComboMembers combo={combo} models={models} providers={providers} />
        </section>
        <section className="catalog-detail-section">
          <h3>Metadata</h3>
          {combo.metadata ? (
            <dl className="catalog-facts">
              {Object.entries(combo.metadata).map(([key, value]) => (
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
        <RoutePreview combo={combo} models={models} />
        <p className="catalog-readonly-note">
          {t(
            "انتخاب این کامبو در چت فقط پاسخ آمادهٔ Mock می‌سازد؛ routing یا fallback واقعی اجرا و ثبت نمی‌شود.",
          )}
        </p>
        <div className="model-detail-actions">
          <button
            type="button"
            className="secondary-button"
            disabled={streaming || !combosReady}
            onClick={() => {
              dialog.current?.close();
              onEdit();
            }}
          >
            <Pencil size={16} aria-hidden="true" />
            {t("ویرایش طرح · Mock")}
          </button>
          <button
            type="button"
            className="primary-button"
            disabled={!canStart}
            onClick={() => {
              if (startWithTarget(combo.id)) {
                dialog.current?.close();
                router.push("/chat");
              }
            }}
          >
            <MessageSquare size={16} aria-hidden="true" />
            {mode === "gateway"
              ? t("نمونه؛ از انتخاب‌گر چت استفاده کنید")
              : t("گفتگوی جدید با این کامبو")}
          </button>
        </div>
        {streaming && (
          <p className="field-hint">{t("ابتدا پاسخ جاری را متوقف کنید.")}</p>
        )}
      </div>
    </Modal>
  );
}
