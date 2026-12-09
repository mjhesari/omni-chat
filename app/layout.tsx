import type { Metadata, Viewport } from "next";
import "@fontsource-variable/vazirmatn";
import "./globals.css";
import "@/components/layout/workbench.css";
import { cookies } from "next/headers";
import { I18nProvider } from "@/lib/i18n";

export const metadata: Metadata = {
  title: {
    default: "OmniDesk | میز کار هوش مصنوعی",
    template: "%s | OmniDesk",
  },
  description: "فضای کاری اختصاصی برای گفتگو با مدل‌ها و Comboهای OmniRoute.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#111218" };

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const language =
    (await cookies()).get("omnidesk-language")?.value === "en" ? "en" : "fa";
  return (
    <html lang={language} dir={language === "fa" ? "rtl" : "ltr"}>
      <body>
        <I18nProvider initialLanguage={language}>{children}</I18nProvider>
      </body>
    </html>
  );
}
