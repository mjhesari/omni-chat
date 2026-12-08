"use client";
import { useI18n } from "@/lib/i18n";
import Link from "next/link";
import { Network } from "lucide-react";

export default function NotFound() {
  const { t } = useI18n();
  return (
    <main className="standalone-state">
      <Network size={32} aria-hidden="true" />
      <p className="eyebrow" dir="ltr">
        404 · OMNIDESK
      </p>
      <h1>{t("این صفحه پیدا نشد", "Page not found")}</h1>
      <p>
        {t(
          "برای ادامه، به محیط کاری برگردید.",
          "Return to your workspace to continue.",
        )}
      </p>
      <Link href="/chat" className="primary-link">
        {t("بازگشت به محیط کاری", "Back to workspace")}
      </Link>
    </main>
  );
}
