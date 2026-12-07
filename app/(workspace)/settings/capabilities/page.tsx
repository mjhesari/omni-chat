import type { Metadata } from "next";
import { PreferencesPage } from "@/features/settings/preferences-page";
export const metadata: Metadata = { title: "نمایش قابلیت‌ها" };
export default function CapabilitiesRoute() {
  return <PreferencesPage section="capabilities" />;
}
