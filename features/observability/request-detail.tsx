"use client";
import { useI18n } from "@/lib/i18n";

import { useEffect, useRef, useState } from "react";
import { Eye, EyeOff, FileText, X } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { CopyButton } from "@/components/ui/copy-button";
import { numberLabel, timestampLabel } from "@/lib/observability-utils";
import type { RequestRecord } from "@/lib/types/observability";
import { RequestStatusBadge } from "./request-table";

function Metadata({ data }: { data: Record<string, string> | undefined }) {
  const { t } = useI18n();

  return data ? (
    <dl className="catalog-facts">
      {Object.entries(data).map(([key, value]) => (
        <div key={key}>
          <dt dir="auto">{key}</dt>
          <dd dir="auto">{value}</dd>
        </div>
      ))}
    </dl>
  ) : (
    <p className="field-hint">
      {t("در دسترس نیست؛ metadata در این رکورد ارائه نشده است.")}
    </p>
  );
}

export function RequestDetail({
  record,
  onClose,
}: {
  record: RequestRecord;
  onClose: () => void;
}) {
  const { locale, t } = useI18n();

  const dialog = useRef<HTMLDialogElement>(null);
  const [showPayload, setShowPayload] = useState(false);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const facts = [
    ["شناسهٔ درخواست", record.requestId ?? "در دسترس نیست"],
    ["زمان · UTC", timestampLabel(record.timestamp)],
    ["شناسهٔ هدف", record.target?.id ?? "در دسترس نیست"],
    [
      "نوع هدف",
      record.target
        ? record.target.kind === "combo"
          ? "کامبو"
          : "مدل"
        : "در دسترس نیست",
    ],
    ["ارائه‌دهندهٔ ثبت‌شده", record.provider?.name ?? "در دسترس نیست"],
    ["شناسهٔ ارائه‌دهنده", record.provider?.id ?? "در دسترس نیست"],
    ["تأخیر · ms", numberLabel(record.latencyMs, locale)],
    ["توکن ورودی", numberLabel(record.tokens?.input, locale)],
    ["توکن خروجی", numberLabel(record.tokens?.output, locale)],
    ["توکن کل ثبت‌شده", numberLabel(record.tokens?.total, locale)],
  ];
  return (
    <Modal
      dialogRef={dialog}
      labelledBy="request-detail-title"
      className="catalog-detail-drawer request-detail-drawer"
      onClose={onClose}
    >
      <div className="catalog-drawer-heading">
        <span className="catalog-detail-icon">
          <FileText size={23} aria-hidden="true" />
        </span>
        <strong>{t("جزئیات درخواست · Mock")}</strong>
        <button
          type="button"
          className="icon-button"
          aria-label={t("بستن جزئیات درخواست")}
          onClick={() => dialog.current?.close()}
        >
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      <div className="catalog-drawer-body">
        <p className="eyebrow">{t("رکورد نمونهٔ مستقل از چت")}</p>
        <h2 id="request-detail-title" dir="auto">
          {record.requestId ?? t("درخواست بدون شناسه")}
        </h2>
        <RequestStatusBadge status={record.status} />
        <p className="catalog-detail-description">
          {t(
            "این داده از fixture پایش آمده است. مکالمه‌ها و Route Preview به این گزارش اضافه نمی‌شوند.",
          )}
        </p>
        <dl className="catalog-facts">
          {facts.map(([label, value]) => (
            <div key={t(label)}>
              <dt>{t(label)}</dt>
              <dd dir="auto">{value}</dd>
            </div>
          ))}
        </dl>
        {record.requestId && (
          <CopyButton text={record.requestId} label={t("کپی شناسهٔ درخواست")} />
        )}
        <section className="catalog-detail-section">
          <h3>Request metadata</h3>
          <Metadata data={record.requestMetadata} />
        </section>
        <section className="catalog-detail-section">
          <h3>Response metadata</h3>
          <Metadata data={record.responseMetadata} />
        </section>
        <section className="catalog-detail-section">
          <h3>{t("جزئیات خطا")}</h3>
          {record.error ? (
            <div className="request-error">
              <code dir="ltr">{record.error.code}</code>
              <p>{record.error.message}</p>
            </div>
          ) : (
            <p className="field-hint">
              {t("جزئیات خطا در رکورد ارائه نشده است.")}
            </p>
          )}
        </section>
        <section className="catalog-detail-section">
          <h3>{t("مسیر ثبت‌شده · Mock log")}</h3>
          {record.trace?.length ? (
            <>
              <p className="field-hint">
                {t(
                  "فقط مراحل نوشته‌شده در همین رکورد نمونه نمایش داده می‌شوند.",
                )}
              </p>
              <ol className="request-trace">
                {record.trace.map((step, index) => (
                  <li key={index}>
                    <strong dir="auto">{step.model}</strong>
                    <span dir="auto">{step.provider}</span>
                    <RequestStatusBadge status={step.outcome} />
                    <span>{numberLabel(step.latencyMs, locale)} ms</span>
                    {step.reason && <code dir="ltr">{step.reason}</code>}
                  </li>
                ))}
              </ol>
            </>
          ) : (
            <p className="field-hint">
              {t(
                "در دسترس نیست؛ مسیر از اعضای کامبو یا نام ارائه‌دهنده حدس زده نمی‌شود.",
              )}
            </p>
          )}
        </section>
        <section className="catalog-detail-section request-payload">
          <h3>{t("محتوای درخواست و پاسخ")}</h3>
          <p className="field-hint">
            {t(
              "محتوا ممکن است حساس باشد. در این نسخه فقط متن نمونه است و به‌صورت پیش‌فرض پنهان می‌ماند.",
            )}
          </p>
          {record.payload ? (
            <>
              <button
                type="button"
                className="secondary-button"
                aria-expanded={showPayload}
                aria-controls="request-payload-content"
                onClick={() => setShowPayload((value) => !value)}
              >
                {showPayload ? (
                  <EyeOff size={16} aria-hidden="true" />
                ) : (
                  <Eye size={16} aria-hidden="true" />
                )}
                {showPayload ? t("پنهان کردن محتوا") : t("نمایش محتوای نمونه")}
              </button>
              <div id="request-payload-content" hidden={!showPayload}>
                {showPayload && (
                  <>
                    <h4>Prompt · Mock</h4>
                    {record.payload.prompt === undefined ? (
                      <p>{t("در دسترس نیست")}</p>
                    ) : (
                      <pre dir="auto">{record.payload.prompt}</pre>
                    )}
                    <h4>Response · Mock</h4>
                    {record.payload.response === undefined ? (
                      <p>{t("در دسترس نیست")}</p>
                    ) : (
                      <pre dir="auto">{record.payload.response}</pre>
                    )}
                  </>
                )}
              </div>
            </>
          ) : (
            <p className="field-hint">
              {t("در دسترس نیست؛ payload در این رکورد وجود ندارد.")}
            </p>
          )}
        </section>
      </div>
    </Modal>
  );
}
