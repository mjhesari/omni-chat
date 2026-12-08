"use client";
import { useI18n } from "@/lib/i18n";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { CircleHelp, Menu, Network, X } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Sidebar } from "./sidebar";
import { useChat } from "@/features/chat/chat-provider";
import { useGateway } from "@/features/gateway/gateway-provider";
import { usePreferences } from "@/features/settings/preferences-provider";

export function AppShell({ children }: { children: React.ReactNode }) {
  const { t, dir } = useI18n();

  const [collapsed, setCollapsed] = useState(false);
  const mobileDialog = useRef<HTMLDialogElement>(null);
  const helpDialog = useRef<HTMLDialogElement>(null);
  const { connection } = useGateway();
  const preferencesState = usePreferences();
  const {
    active,
    storageError,
    storageBlocked,
    retryStorage,
    mode,
    managementMode,
  } = useChat();
  const pathname = usePathname();
  const conversationTitle =
    !active.titleEdited &&
    active.messages.length === 0 &&
    active.title === "چت جدید"
      ? t("چت جدید")
      : active.title;
  const pageTitle =
    pathname === "/projects"
      ? t("پروژه‌های محلی", "Local projects")
      : pathname.startsWith("/agent/")
        ? t("بررسی پروژه", "Project inspection")
        : pathname === "/chats"
          ? "گفتگوها"
          : pathname === "/gateway"
            ? "نمای کلی Gateway"
            : pathname === "/gateway/providers"
              ? "ارائه‌دهندگان"
              : pathname === "/gateway/models"
                ? "مدل‌ها"
                : pathname === "/gateway/combos"
                  ? "کامبوها"
                  : pathname === "/analytics"
                    ? "تحلیل مصرف"
                    : pathname === "/logs"
                      ? "گزارش درخواست‌ها"
                      : pathname === "/settings"
                        ? "تنظیمات"
                        : pathname === "/settings/appearance"
                          ? "ظاهر و دسترس‌پذیری"
                          : pathname === "/settings/capabilities"
                            ? "نمایش قابلیت‌ها"
                            : pathname === "/settings/connection"
                              ? "تنظیم اتصال"
                              : pathname === "/prompts"
                                ? "کتابخانه پرامپت"
                                : conversationTitle;

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 768px)");
    const closeMobileMenu = () => {
      if (desktop.matches) mobileDialog.current?.close();
    };
    desktop.addEventListener("change", closeMobileMenu);
    return () => desktop.removeEventListener("change", closeMobileMenu);
  }, []);

  function openHelp() {
    mobileDialog.current?.close();
    helpDialog.current?.showModal();
  }

  return (
    <div className={`app-shell ${collapsed ? "sidebar-collapsed" : ""}`}>
      <a className="skip-link" href="#main-content">
        {t("رفتن به محتوای اصلی")}
      </a>
      <aside className="desktop-sidebar" aria-label={t("نوار کناری")}>
        <Sidebar
          collapsed={collapsed}
          connection={connection}
          onToggle={() => setCollapsed((value) => !value)}
          onHelp={openHelp}
        />
      </aside>
      <div className="main-column" dir={dir}>
        <header className="topbar">
          <div className="topbar-start">
            <button
              type="button"
              className="icon-button mobile-menu-button"
              aria-label={t("باز کردن منوی اصلی")}
              aria-haspopup="dialog"
              onClick={() => mobileDialog.current?.showModal()}
            >
              <Menu size={21} aria-hidden="true" />
            </button>
            <div className="breadcrumb">
              <span>{t("محیط کاری")}</span>
              <span className="breadcrumb-divider" aria-hidden="true">
                /
              </span>
              <strong
                title={pathname === "/chat" ? conversationTitle : t(pageTitle)}
              >
                {pathname === "/chat" ? conversationTitle : t(pageTitle)}
              </strong>
            </div>
          </div>
          <div className="topbar-end">
            <span className="prototype-badge">
              {mode === "gateway"
                ? managementMode === "gateway"
                  ? t("درگاه واقعی · OmniRoute")
                  : pathname === "/chat"
                    ? t("چت واقعی · OmniRoute")
                    : t("چت واقعی · سایر بخش‌ها Mock")
                : t("نسخهٔ آزمایشی · Mock")}
            </span>
            <span className="topbar-divider" aria-hidden="true" />
            <button
              type="button"
              className="icon-button"
              aria-label={t("دربارهٔ این نسخه")}
              title={t("دربارهٔ این نسخه")}
              aria-haspopup="dialog"
              onClick={openHelp}
            >
              <CircleHelp size={19} aria-hidden="true" />
            </button>
          </div>
        </header>
        {storageError && (
          <div className="storage-notice" role="alert">
            <p>{t(storageError)}</p>
            {!storageBlocked && (
              <button
                type="button"
                className="secondary-button"
                onClick={retryStorage}
              >
                {t("تلاش دوباره برای ذخیره")}
              </button>
            )}
          </div>
        )}
        {preferencesState.storageError && (
          <div className="storage-notice" role="alert">
            <p>{preferencesState.storageError}</p>
            {!preferencesState.storageBlocked && (
              <button
                type="button"
                className="secondary-button"
                onClick={preferencesState.retryStorage}
              >
                {t("تلاش دوباره برای ذخیرهٔ ترجیحات")}
              </button>
            )}
          </div>
        )}
        <main id="main-content" tabIndex={-1}>
          {children}
        </main>
      </div>
      <Modal
        dialogRef={mobileDialog}
        labelledBy="mobile-menu-title"
        className="mobile-drawer"
      >
        <h2 id="mobile-menu-title" className="sr-only">
          {t("منوی اصلی OmniDesk")}
        </h2>
        <Sidebar
          mobile
          connection={connection}
          onClose={() => mobileDialog.current?.close()}
          onHelp={openHelp}
        />
      </Modal>
      <Modal
        dialogRef={helpDialog}
        labelledBy="about-title"
        className="about-dialog"
      >
        <div className="dialog-heading">
          <span className="dialog-logo">
            <Network size={22} aria-hidden="true" />
          </span>
          <button
            type="button"
            className="icon-button"
            aria-label={t("بستن راهنما")}
            onClick={() => helpDialog.current?.close()}
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <p className="eyebrow" dir="ltr">
          OMNIDESK · v0.1
        </p>
        <h2 id="about-title">{t("اولین قدم، یک فضای آشنا")}</h2>
        <p>
          {mode === "gateway"
            ? t(
                "چت متنی به OmniRoute متصل است. با ارسال پیام، تاریخچهٔ متنی همین گفتگو برای تولید پاسخ به درگاه فرستاده می‌شود.",
              )
            : t(
                "این نسخه، محیط چت آزمایشی OmniDesk است. پاسخ‌ها از پیش آماده شده‌اند و توسط مدل واقعی تولید نمی‌شوند.",
              )}
        </p>
        <ul>
          <li>
            {t(
              "ارسال، توقف، ویرایش و تولید مجدد پاسخ را می‌توانید امتحان کنید.",
            )}
          </li>
          <li>
            {t(
              "گفتگوها و پرامپت‌ها فقط در همین مرورگر ذخیره می‌شوند و به حساب یا درگاه همگام نمی‌شوند. پیوست‌ها فقط نام و حجم فایل را نگه می‌دارند.",
            )}
          </li>
          <li>{t("بخش‌های «به‌زودی» هنوز در دسترس نیستند.")}</li>
          <li>
            {managementMode === "gateway"
              ? t(
                  "فهرست‌ها و گزارش‌های واقعی از درگاه دریافت می‌شوند؛ سلامت لحظه‌ای یا پوشش کامل از تعداد رکوردها نتیجه‌گیری نمی‌شود.",
                )
              : t(
                  "آزمایش اتصال و وضعیت‌های Gateway نمایشی هستند و با برچسب Mock نشان داده می‌شوند.",
                )}
          </li>
          <li>
            {mode === "gateway"
              ? t(
                  "چت از درگاه واقعی پاسخ می‌گیرد. بخش‌های دارای برچسب واقعی مستقیماً به API مدیریت و گزارش درگاه متصل‌اند؛ نبود مجوز یا داده به‌صورت خطا یا نامشخص نشان داده می‌شود.",
                )
              : t(
                  "هیچ اتصالی به OmniRoute برقرار نشده است. تحلیل مصرف و گزارش درخواست‌ها فقط دادهٔ نمونهٔ Mock را نمایش می‌دهند.",
                )}
          </li>
        </ul>
        <button
          type="button"
          className="primary-button"
          onClick={() => helpDialog.current?.close()}
        >
          {t("متوجه شدم")}
        </button>
      </Modal>
    </div>
  );
}
