"use client";
import { useI18n } from "@/lib/i18n";
import { CircleCheck, CircleHelp, CircleX, LoaderCircle } from "lucide-react";
import type { ConnectionStatus } from "@/lib/types/gateway";

const statuses = {
  unknown: { label: "بررسی‌نشده", icon: CircleHelp },
  checking: { label: "در حال بررسی", icon: LoaderCircle },
  connected: { label: "متصل", icon: CircleCheck },
  disconnected: { label: "قطع اتصال", icon: CircleX },
} satisfies Record<
  ConnectionStatus,
  { label: string; icon: typeof CircleHelp }
>;

export function StatusBadge({
  status,
  mock = false,
  checked = false,
}: {
  status: ConnectionStatus;
  mock?: boolean;
  checked?: boolean;
}) {
  const { t } = useI18n();

  const { label, icon: Icon } = statuses[status];
  return (
    <span className={`status-badge status-${status}`} role="status">
      <Icon size={14} aria-hidden="true" />
      {status === "unknown" && checked ? t("نامشخص") : t(label)}
      {mock && " · Mock"}
    </span>
  );
}
