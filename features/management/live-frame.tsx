"use client";
import { useI18n } from "@/lib/i18n";

import type { ReactNode } from "react";
import { RefreshCw, ShieldCheck } from "lucide-react";
export function LiveFrame({
  title,
  description,
  loading,
  error,
  reload,
  children,
}: {
  title: string;
  description: string;
  loading: boolean;
  error: string;
  reload: () => void;
  children?: ReactNode;
}) {
  const { t } = useI18n();

  return (
    <div className="collection-page catalog-page live-management">
      <div className="collection-inner">
        <header className="collection-heading">
          <div>
            <p className="eyebrow" dir="ltr">
              OMNIROUTE · LIVE
            </p>
            <h1>{title}</h1>
            <p>{description}</p>
          </div>
          <button
            type="button"
            className="secondary-button"
            disabled={loading}
            onClick={reload}
          >
            <RefreshCw size={16} aria-hidden="true" />
            {t("تازه‌سازی")}
          </button>
        </header>
        <p className="live-data-note">
          <ShieldCheck size={15} aria-hidden="true" />
          {t(
            "داده‌ها از OmniRoute دریافت می‌شوند.",
            "Live data from OmniRoute.",
          )}
        </p>
        {loading && <p role="status">{t("در حال دریافت از OmniRoute…")}</p>}
        {error && (
          <div className="storage-notice" role="alert">
            <p>{t(error)}</p>
            <p>
              {t(
                "برای API مدیریت، کلید باید دسترسی manage داشته باشد. پاسخ نمونه جایگزین نمی‌شود.",
              )}
            </p>
            <button type="button" className="secondary-button" onClick={reload}>
              {t("تلاش دوباره")}
            </button>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
