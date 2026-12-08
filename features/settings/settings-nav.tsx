"use client";
import { useI18n } from "@/lib/i18n";

import Link from "next/link";
import { usePathname } from "next/navigation";
export function SettingsNav() {
  const { t } = useI18n();

  const pathname = usePathname();
  return (
    <nav className="settings-nav" aria-label={t("بخش‌های تنظیمات")}>
      {[
        ["/settings", "عمومی و پیش‌فرض‌ها"],
        ["/settings/appearance", "ظاهر"],
        ["/settings/capabilities", "قابلیت‌ها"],
        ["/settings/connection", "اتصال"],
      ].map(([href, title]) => (
        <Link
          key={href}
          href={href}
          aria-current={pathname === href ? "page" : undefined}
        >
          {t(title)}
        </Link>
      ))}
    </nav>
  );
}
