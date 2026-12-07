"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
export function SettingsNav() {
  const pathname = usePathname();
  return (
    <nav className="settings-nav" aria-label="بخش‌های تنظیمات">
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
          {title}
        </Link>
      ))}
    </nav>
  );
}
