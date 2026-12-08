"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CircleHelp,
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
  const pathname = usePathname();
  const Icon = item.icon;
  const active =
    item.href === "/settings"
      ? pathname === "/settings" || pathname.startsWith("/settings/")
      : pathname === item.href;
  const content = (
    <>
      <Icon size={19} strokeWidth={1.7} aria-hidden="true" />
      <span className="nav-label">{item.label}</span>
      {!item.available && <span className="soon-label">به‌زودی</span>}
    </>
  );

  return (
    <div className="nav-tooltip-anchor">
      {item.available ? (
        <Link
          href={item.href}
          className={`nav-item ${active ? "is-active" : ""}`}
          aria-current={active ? "page" : undefined}
          aria-label={collapsed ? item.label : undefined}
          onClick={onNavigate}
        >
          {content}
        </Link>
      ) : (
        <span
          className="nav-item is-unavailable"
          aria-disabled="true"
          aria-label={collapsed ? `${item.label}، به‌زودی` : undefined}
        >
          {content}
        </span>
      )}
      {collapsed && (
        <span className="nav-tooltip" aria-hidden="true">
          {item.label}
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
  const { newConversation, mode, catalogStatus } = useChat();
  const gatewayName =
    mode === "gateway" ? "OmniRoute" : connection.safeDisplayName;
  const { preferences } = usePreferences();
  return (
    <div
      className={`sidebar-content ${collapsed ? "is-collapsed" : ""}`}
      dir="rtl"
    >
      <div className="sidebar-brand">
        <Link
          href="/chat"
          className="brand"
          aria-label="OmniDesk، صفحهٔ چت"
          onClick={onClose}
        >
          <span className="brand-mark">
            <Network size={22} strokeWidth={1.8} aria-hidden="true" />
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
            aria-label="بستن منوی اصلی"
          >
            <X size={19} aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            className="icon-button sidebar-toggle"
            onClick={onToggle}
            aria-label={
              collapsed ? "باز کردن نوار کناری" : "جمع کردن نوار کناری"
            }
            aria-expanded={!collapsed}
            aria-controls="desktop-navigation"
            title={collapsed ? "باز کردن نوار کناری" : "جمع کردن نوار کناری"}
          >
            {collapsed ? (
              <PanelLeftOpen size={18} aria-hidden="true" />
            ) : (
              <PanelLeftClose size={18} aria-hidden="true" />
            )}
          </button>
        )}
      </div>
      <div className="workspace-identity">
        <span className="workspace-initial" aria-hidden="true">
          {preferences.workspaceName.slice(0, 1)}
        </span>
        <div>
          <strong title={preferences.workspaceName}>
            {preferences.workspaceName}
          </strong>
          <span>میز کار اختصاصی</span>
        </div>
        <span className="local-badge">محلی</span>
      </div>
      <nav
        id={mobile ? "mobile-navigation" : "desktop-navigation"}
        aria-label="ناوبری اصلی"
        className="main-navigation"
      >
        {navigationGroups.map((group) => (
          <div className="nav-group" key={group.label}>
            <p className="nav-group-label">{group.label}</p>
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
              {mode === "gateway" ? "چت واقعی" : "وضعیت نمایشی، نمای کلی درگاه"}
            </span>
          )}
          <div className="gateway-card-title">
            <Network size={17} aria-hidden="true" />
            <span dir="ltr">{gatewayName}</span>
          </div>
          {mode === "gateway" ? (
            <span className="status-badge" role="status">
              {catalogStatus === "ready"
                ? "فهرست دریافت شد"
                : catalogStatus === "error"
                  ? "فهرست در دسترس نیست"
                  : "دریافت فهرست…"}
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
              ? "چت واقعی؛ صفحات مدیریت نمونه‌اند."
              : connection.baseUrl
                ? "وضعیت آزمایشی؛ اتصال واقعی تأیید نشده"
                : "اتصال به درگاه هنوز تنظیم نشده است."}
          </p>
          {collapsed && (
            <span className="nav-tooltip" aria-hidden="true">
              {gatewayName} · {mode === "gateway" ? "چت واقعی" : "وضعیت نمایشی"}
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
            aria-label={collapsed ? "دربارهٔ این نسخه" : undefined}
          >
            <CircleHelp size={19} strokeWidth={1.7} aria-hidden="true" />
            <span className="nav-label">دربارهٔ این نسخه</span>
            <span className="version-label" dir="ltr">
              v0.1
            </span>
          </button>
          {collapsed && (
            <span className="nav-tooltip" aria-hidden="true">
              دربارهٔ این نسخه
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
