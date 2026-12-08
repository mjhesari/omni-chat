import { managementMode } from "@/lib/server/omniroute";
import { LiveAnalyticsPage } from "@/features/management/live-observability";
import type { Metadata } from "next";
import { ObservabilityPage } from "@/features/observability/observability-page";

export const metadata: Metadata = { title: "تحلیل مصرف" };
export default function AnalyticsRoute() {
  if (managementMode() === "gateway") return <LiveAnalyticsPage />;
  return <ObservabilityPage mode="analytics" />;
}
