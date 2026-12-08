"use client";
import { useI18n } from "@/lib/i18n";

import {
  numberLabel,
  requestStatusLabels,
  timestampLabel,
} from "@/lib/observability-utils";
import type { RequestRecord, RequestStatus } from "@/lib/types/observability";

export function RequestStatusBadge({ status }: { status: RequestStatus }) {
  const { t } = useI18n();
  return (
    <span className={`request-status request-status-${status}`}>
      <span aria-hidden="true" />
      {t(requestStatusLabels[status])}
    </span>
  );
}

export function RequestTable({
  records,
  onOpen,
  caption,
}: {
  records: RequestRecord[];
  onOpen: (record: RequestRecord) => void;
  caption: string;
}) {
  const { locale, t } = useI18n();

  return (
    <div
      className="observation-table-scroll"
      role="region"
      aria-label={caption}
      tabIndex={0}
    >
      <table className="observation-table">
        <caption>
          {caption}
          {" "}{t("· زمان UTC، تأخیر به ms و مصرف به توکن")}
        </caption>
        <thead>
          <tr>
            <th scope="col">{t("زمان · UTC")}</th>
            <th scope="col">{t("مدل / کامبو")}</th>
            <th scope="col">{t("ارائه‌دهنده")}</th>
            <th scope="col">{t("وضعیت")}</th>
            <th scope="col">{t("تأخیر · ms")}</th>
            <th scope="col">{t("توکن کل")}</th>
            <th scope="col">{t("شناسهٔ درخواست")}</th>
            <th scope="col">{t("جزئیات")}</th>
          </tr>
        </thead>
        <tbody>
          {records.map((record) => (
            <tr key={record.key}>
              <td>
                <time dateTime={record.timestamp} dir="ltr">
                  {timestampLabel(record.timestamp)}
                </time>
              </td>
              <td>
                {record.target ? (
                  <>
                    <span className="request-target-name" dir="auto">
                      {record.target.name}
                    </span>
                    <small>
                      {record.target.kind === "combo" ? t("کامبو") : t("مدل")}
                    </small>
                  </>
                ) : (
                  <span className="unavailable-value">
                    {t("در دسترس نیست")}
                  </span>
                )}
              </td>
              <td dir="auto">{record.provider?.name ?? t("در دسترس نیست")}</td>
              <td>
                <RequestStatusBadge status={record.status} />
              </td>
              <td>{numberLabel(record.latencyMs, locale)}</td>
              <td>{numberLabel(record.tokens?.total, locale)}</td>
              <td>
                <code dir="ltr">{record.requestId ?? t("در دسترس نیست")}</code>
              </td>
              <td>
                <button
                  type="button"
                  className="catalog-link-button"
                  aria-label={t("جزئیات درخواست {0}", {
                    "0": record.requestId ?? timestampLabel(record.timestamp),
                  })}
                  onClick={() => onOpen(record)}
                >
                  {t("جزئیات")}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
