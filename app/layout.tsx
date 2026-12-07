import type { Metadata, Viewport } from "next";
import "@fontsource-variable/vazirmatn";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "OmniDesk | میز کار هوش مصنوعی", template: "%s | OmniDesk" },
  description: "فضای کاری اختصاصی برای گفتگو با مدل‌ها و Comboهای OmniRoute.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#0B0F1A" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fa" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
