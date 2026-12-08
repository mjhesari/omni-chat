"use client";

import {
  numberLabel,
  requestStatusLabels,
  timestampLabel,
} from "@/lib/observability-utils";
import type { RequestRecord, RequestStatus } from "@/lib/types/observability";

export function RequestStatusBadge({ status }: { status: RequestStatus }) {
  return (
    <span className={`request-status request-status-${status}`}>
      <span aria-hidden="true" />
      {requestStatusLabels[status]}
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
  return (
    <div
      className="observation-table-scroll"
      role="region"
      aria-label={caption}
      tabIndex={0}
    >
      <table className="observation-table">
        <caption>{caption} · زمان UTC، تأخیر به ms و مصرف به توکن</caption>
        <thead>
          <tr>
            <th scope="col">زمان · UTC</th>
            <th scope="col">مدل / کامبو</th>
            <th scope="col">ارائه‌دهنده</th>
            <th scope="col">وضعیت</th>
            <th scope="col">تأخیر · ms</th>
            <th scope="col">توکن کل</th>
            <th scope="col">شناسهٔ درخواست</th>
            <th scope="col">جزئیات</th>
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
                      {record.target.kind === "combo" ? "کامبو" : "مدل"}
                    </small>
                  </>
                ) : (
                  <span className="unavailable-value">در دسترس نیست</span>
                )}
              </td>
              <td dir="auto">{record.provider?.name ?? "در دسترس نیست"}</td>
              <td>
                <RequestStatusBadge status={record.status} />
              </td>
              <td>{numberLabel(record.latencyMs)}</td>
              <td>{numberLabel(record.tokens?.total)}</td>
              <td>
                <code dir="ltr">{record.requestId ?? "در دسترس نیست"}</code>
              </td>
              <td>
                <button
                  type="button"
                  className="catalog-link-button"
                  aria-label={`جزئیات درخواست ${record.requestId ?? timestampLabel(record.timestamp)}`}
                  onClick={() => onOpen(record)}
                >
                  جزئیات
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
