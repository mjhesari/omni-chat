"use client";
import { useI18n } from "@/lib/i18n";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CircleHelp,
  ChevronDown,
  FolderOpen,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from "lucide-react";
import {
  navigationGroups,
  settingsItem,
  type NavigationItem,
} from "@/lib/navigation";
import type { GatewayConnection } from "@/lib/types/gateway";
import { StatusBadge } from "@/components/ui/status-badge";
import { ConversationList } from "@/features/chat/conversation-list";
import { useChat } from "@/features/chat/chat-provider";
import { usePreferences } from "@/features/settings/preferences-provider";

interface SidebarProps {
  collapsed?: boolean;
  mobile?: boolean;
  connection: GatewayConnection;
  onToggle?: () => void;
  onClose?: () => void;
  onHelp: () => void;
}

function NavItem({
  item,
  collapsed,
  onNavigate,
}: {
  item: NavigationItem;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const { t } = useI18n();

  const pathname = usePathname();
  const Icon = item.icon;
  const active =
    item.href === "/settings"
      ? pathname === "/settings" || pathname.startsWith("/settings/")
      : pathname === item.href;
  const content = (
    <>
      <Icon size={19} strokeWidth={1.7} aria-hidden="true" />
      <span className="nav-label">{t(item.label)}</span>
      {!item.available && <span className="soon-label">{t("به‌زودی")}</span>}
    </>
  );

  return (
    <div className="nav-tooltip-anchor">
      {item.available ? (
        <Link
          href={item.href}
          className={`nav-item ${active ? "is-active" : ""}`}
          aria-current={active ? "page" : undefined}
          aria-label={collapsed ? t(item.label) : undefined}
          onClick={onNavigate}
        >
          {content}
        </Link>
      ) : (
        <span
          className="nav-item is-unavailable"
          aria-disabled="true"
          aria-label={
            collapsed ? t("{0}، به‌زودی", { "0": t(item.label) }) : undefined
          }
        >
          {content}
        </span>
      )}
      {collapsed && (
        <span className="nav-tooltip" aria-hidden="true">
          {t(item.label)}
          {!item.available && " · به‌زودی"}
        </span>
      )}
    </div>
  );
}

export function Sidebar({
  collapsed = false,
  mobile = false,
  connection,
  onToggle,
  onClose,
  onHelp,
}: SidebarProps) {
  const { t, dir } = useI18n();

  const { newConversation, mode, catalogStatus, managementMode } = useChat();
  const gatewayName =
    mode === "gateway" ? "OmniRoute" : connection.safeDisplayName;
  const { preferences } = usePreferences();
  return (
    <div
      className={`sidebar-content ${collapsed ? "is-collapsed" : ""}`}
      dir={dir}
    >
      <div className="window-controls" aria-hidden="true"><span /><span /><span /></div>
      <div className="sidebar-brand">
        <Link
          href="/chat"
          className="brand"
          aria-label={t("OmniDesk، صفحهٔ چت")}
          onClick={onClose}
        >
          <span className="brand-mark">
            <FolderOpen size={21} strokeWidth={1.7} aria-hidden="true" />
          </span>
          <span className="brand-word">
            Omni<span>Desk</span>
          </span>
        </Link>
        {mobile ? (
          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            aria-label={t("بستن منوی اصلی")}
          >
            <X size={19} aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            className="icon-button sidebar-toggle"
            onClick={onToggle}
            aria-label={
              collapsed ? t("باز کردن نوار کناری") : t("جمع کردن نوار کناری")
            }
            aria-expanded={!collapsed}
            aria-controls="desktop-navigation"
            title={
              collapsed ? t("باز کردن نوار کناری") : t("جمع کردن نوار کناری")
            }
          >
            {collapsed ? (
              <PanelLeftOpen size={18} aria-hidden="true" />
            ) : (
              <PanelLeftClose size={18} aria-hidden="true" />
            )}
          </button>
        )}
      </div>
      <Link href="/projects" className="workspace-identity" onClick={onClose} aria-label={collapsed ? t("باز کردن فضای کاری", "Open workspace") : undefined}>
        <span className="workspace-initial" aria-hidden="true">
          <FolderOpen size={16} />
        </span>
        <div>
          <strong
            title={
              preferences.workspaceName === "فضای شخصی"
                ? t("فضای شخصی")
                : preferences.workspaceName
            }
          >
            {preferences.workspaceName === "فضای شخصی"
              ? t("فضای شخصی")
              : preferences.workspaceName}
          </strong>
          <span>{t("میز کار اختصاصی")}</span>
        </div>
        <span className="local-badge">{t("محلی")}</span>
        <ChevronDown className="workspace-chevron" size={14} aria-hidden="true" />
      </Link>
      <nav
        id={mobile ? "mobile-navigation" : "desktop-navigation"}
        aria-label={t("ناوبری اصلی")}
        className="main-navigation"
      >
        {navigationGroups.map((group) => (
          <div className="nav-group" key={t(group.label)}>
            <p className="nav-group-label">{t(group.label)}</p>
            <div className="nav-items">
              {group.items.map((item) => (
                <NavItem
                  key={item.href}
                  item={item}
                  collapsed={collapsed}
                  onNavigate={() => {
                    if (item.href === "/chat") newConversation();
                    onClose?.();
                  }}
                />
              ))}
            </div>
            {group.label === "محیط کاری" && !collapsed && (
              <ConversationList onNavigate={onClose} />
            )}
          </div>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <Link
          href={mode === "gateway" ? "/chat" : "/gateway"}
          className="gateway-card"
          onClick={onClose}
        >
          {collapsed && (
            <span className="sr-only">
              {gatewayName} ·{" "}
              {mode === "gateway"
                ? t("چت واقعی")
                : t("وضعیت نمایشی، نمای کلی درگاه")}
            </span>
          )}
          <div className="gateway-card-title">
            <Network size={17} aria-hidden="true" />
            <span dir="ltr">{gatewayName}</span>
          </div>
          {mode === "gateway" ? (
            <span className="status-badge" role="status">
              {catalogStatus === "ready"
                ? t("فهرست دریافت شد")
                : catalogStatus === "error"
                  ? t("فهرست در دسترس نیست")
                  : t("دریافت فهرست…")}
            </span>
          ) : (
            <StatusBadge
              status={connection.connectionStatus}
              mock={connection.source === "mock"}
              checked={Boolean(connection.lastCheckedAt)}
            />
          )}
          <p>
            {mode === "gateway"
              ? managementMode === "gateway"
                ? t("چت و مدیریت واقعی؛ دسترسی هر بخش جدا بررسی می‌شود.")
                : t("چت واقعی؛ صفحات مدیریت نمونه‌اند.")
              : connection.baseUrl
                ? t("وضعیت آزمایشی؛ اتصال واقعی تأیید نشده")
                : t("اتصال به درگاه هنوز تنظیم نشده است.")}
          </p>
          {collapsed && (
            <span className="nav-tooltip" aria-hidden="true">
              {gatewayName} ·{" "}
              {mode === "gateway" ? t("چت واقعی") : t("وضعیت نمایشی")}
            </span>
          )}
        </Link>
        <NavItem
          item={settingsItem}
          collapsed={collapsed}
          onNavigate={onClose}
        />
        <div className="nav-tooltip-anchor">
          <button
            type="button"
            className="nav-item help-button"
            onClick={onHelp}
            aria-label={collapsed ? t("دربارهٔ این نسخه") : undefined}
          >
            <CircleHelp size={19} strokeWidth={1.7} aria-hidden="true" />
            <span className="nav-label">{t("دربارهٔ این نسخه")}</span>
            <span className="version-label" dir="ltr">
              v0.1
            </span>
          </button>
          {collapsed && (
            <span className="nav-tooltip" aria-hidden="true">
              {t("دربارهٔ این نسخه")}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
