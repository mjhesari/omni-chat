import type { Metadata } from "next";
import { PreferencesPage } from "@/features/settings/preferences-page";
export const metadata: Metadata = { title: "تنظیمات" };
export default function SettingsRoute() {
  return <PreferencesPage section="general" />;
}
