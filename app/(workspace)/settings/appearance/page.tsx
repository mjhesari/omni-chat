import type { Metadata } from "next";
import { PreferencesPage } from "@/features/settings/preferences-page";
export const metadata: Metadata = { title: "ظاهر و دسترس‌پذیری" };
export default function AppearanceRoute() {
  return <PreferencesPage section="appearance" />;
}
